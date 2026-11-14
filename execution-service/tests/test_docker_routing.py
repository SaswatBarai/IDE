"""
Per-language sandbox routing (EXEC_DOCKER_LANGUAGES) and DockerSandbox
orchestration, verified against a fake `docker` CLI (tests/fakes/fake_docker.py).

These run without Docker. They check our orchestration logic, not isolation —
isolation is covered by tests/test_docker_sandbox.py on a real Docker host.
"""

from __future__ import annotations

import json
import sys
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config.settings import Settings
from app.main import create_app
from app.services.execution_service import ExecutionManager
from app.services.process_manager import ProcessManager
from app.services.sandbox import create_sandboxes

from .conftest import TOKEN, make_settings, run

FAKE = Path(__file__).parent / "fakes" / "fake_docker.py"

C_HELLO = '#include <stdio.h>\nint main() { printf("Hello World\\n"); return 0; }\n'
CPP_HELLO = '#include <iostream>\nint main() { std::cout << "Hello World" << std::endl; }\n'
JAVA_HELLO = 'public class Solution { public static void main(String[] a) { System.out.println("hi"); } }\n'


def _fake_docker_binary(tmp_path: Path) -> str:
    if sys.platform == "win32":
        wrapper = tmp_path / "docker.cmd"
        wrapper.write_text(f'@"{sys.executable}" "{FAKE}" %*\n')
    else:
        wrapper = tmp_path / "docker"
        wrapper.write_text(f'#!/bin/sh\nexec "{sys.executable}" "{FAKE}" "$@"\n')
        wrapper.chmod(0o755)
    return str(wrapper)


def _client(settings: Settings) -> Iterator[TestClient]:
    manager = ExecutionManager(settings, create_sandboxes(settings, ProcessManager()))
    with TestClient(create_app(settings, manager)) as c:
        c.headers["X-Internal-Token"] = TOKEN
        yield c


@pytest.fixture
def state_dir(tmp_path: Path, monkeypatch) -> Path:
    state = tmp_path / "docker-state"
    state.mkdir()
    # DOCKER_CONFIG is one of the few variables passed to the docker CLI; the fake stores its log there.
    monkeypatch.setenv("DOCKER_CONFIG", str(state))
    return state


@pytest.fixture
def routed_client(tmp_path: Path, state_dir: Path) -> Iterator[TestClient]:
    settings = make_settings(tmp_path, docker_languages="c,cpp,java", docker_binary=_fake_docker_binary(tmp_path))
    yield from _client(settings)


def _calls(state_dir: Path) -> list[dict]:
    path = state_dir / "calls.jsonl"
    return [json.loads(line) for line in path.read_text().splitlines()] if path.exists() else []


def _runs(state_dir: Path) -> list[dict]:
    return [c for c in _calls(state_dir) if c["cmd"] == "run" and "command" in c]


# ------------------------------------------------------------------ settings


def test_unknown_docker_language_is_rejected(tmp_path: Path) -> None:
    with pytest.raises(ValueError, match="unknown languages"):
        make_settings(tmp_path, docker_languages="c,rust")


def test_isolation_flag_reflects_routing(tmp_path: Path) -> None:
    assert make_settings(tmp_path, docker_languages="c,cpp,java").is_isolated is False
    assert make_settings(tmp_path, docker_languages="c,cpp,java,python,javascript").is_isolated is True


# ------------------------------------------------------------------- routing


def test_compiled_languages_are_unavailable_without_docker_no_fallback(tmp_path: Path, state_dir: Path) -> None:
    settings = make_settings(tmp_path, docker_languages="c,cpp,java", docker_binary="no-such-docker-binary")
    for c in _client(settings):
        for lang in ("c", "cpp", "java"):
            response = c.post("/internal/v1/executions",
                              json={"executionId": str(uuid.uuid4()), "language": lang, "code": "x"})
            assert response.status_code == 503, lang
            assert response.json()["error"]["code"] == "LANGUAGE_UNAVAILABLE"
            assert "docker" not in response.json()["error"]["message"].lower()  # no infrastructure detail
        # Languages routed to the default sandbox keep working.
        assert run(c, "python", 'print("still local")')["stdout"] == "still local\n"


def test_runtimes_report_sandbox_per_language(routed_client: TestClient) -> None:
    body = routed_client.get("/internal/v1/runtimes").json()
    assert body["sandbox"] == "mixed"
    assert body["isolated"] is False
    for lang in ("c", "cpp", "java"):
        assert body["languages"][lang] == {"available": True, "reason": None, "sandbox": "docker", "isolated": True}
    assert body["languages"]["python"]["sandbox"] == "unsafe-local"
    assert body["languages"]["python"]["isolated"] is False


# -------------------------------------------------------------- orchestration


@pytest.mark.parametrize(("language", "code", "compiler", "source"), [
    ("c", C_HELLO, "gcc", "/workspace/main.c"),
    ("cpp", CPP_HELLO, "g++", "/workspace/main.cpp"),
])
def test_native_compile_then_run_in_separate_containers(routed_client: TestClient, state_dir: Path,
                                                        language: str, code: str, compiler: str, source: str) -> None:
    r = run(routed_client, language, code, stdin="Ada")
    assert r["status"] == "success", r
    assert r["sandbox"] == "docker"
    assert r["stdout"] == "native ran: Ada\n"  # stdin reached the run container

    compile_run, program_run = _runs(state_dir)
    assert compile_run["image"] == program_run["image"] == "ide-exec-gcc:1"
    assert compile_run["name"].endswith("-compile") and program_run["name"].endswith("-run")
    assert compile_run["readonly"] is False  # compiler may write the binary
    assert program_run["readonly"] is True  # the program may not modify its workspace
    assert compile_run["command"][4] == compiler and compile_run["command"][-1 if compiler == "g++" else -2] == source
    assert program_run["command"][4:] == ["/workspace/main"]
    removed = {c["args"][-1] for c in _calls(state_dir) if c["cmd"] == "rm"}
    assert {compile_run["name"], program_run["name"]} <= removed


def test_java_uses_public_class_name_and_runs_classpath(routed_client: TestClient, state_dir: Path) -> None:
    r = run(routed_client, "java", JAVA_HELLO)
    assert r["status"] == "success", r
    assert r["stdout"] == "java ran Solution\n"
    compile_run, program_run = _runs(state_dir)
    assert compile_run["image"] == "ide-exec-java:1"
    assert compile_run["command"][-1] == "/workspace/Solution.java"
    assert program_run["command"][-3:] == ["-cp", "/workspace", "Solution"]
    assert not any("JAVA_TOOL_OPTIONS" in part for part in program_run["command"])


@pytest.mark.parametrize("language", ["c", "cpp", "java"])
def test_compile_errors_stop_before_run(routed_client: TestClient, state_dir: Path, language: str) -> None:
    code = {"c": C_HELLO, "cpp": CPP_HELLO, "java": JAVA_HELLO}[language] + "// FAKE_COMPILE_ERROR\n"
    r = run(routed_client, language, code)
    assert r["status"] == "compile_error"
    assert r["errorType"] == "COMPILATION_ERROR"
    assert "fake compile error" in r["stderr"]
    assert len(_runs(state_dir)) == 1  # no run container was started


def test_timeout_via_in_container_kill(routed_client: TestClient, state_dir: Path) -> None:
    # The fake "binary" loops forever; the in-container `timeout -s KILL` reports 137.
    r = run(routed_client, "c", C_HELLO + "// FAKE_LOOP\n")
    assert r["status"] == "timeout"
    assert r["errorType"] == "TIMEOUT"
    assert r["exitCode"] is None
    program_run = _runs(state_dir)[-1]
    assert program_run["command"][:4] == ["timeout", "-s", "KILL", "2"]
    assert program_run["name"] in {c["args"][-1] for c in _calls(state_dir) if c["cmd"] == "rm"}


def test_segfault_style_exit_is_named(routed_client: TestClient) -> None:
    from app.services.execution_service import _describe_exit
    from app.services.process_manager import ProcessResult

    class _Docker:
        kind = "docker"

    assert "SIGSEGV" in _describe_exit(ProcessResult(exit_code=139, stdout=b"", stderr=b"", duration_ms=1), _Docker())
    assert "SIGFPE" in _describe_exit(ProcessResult(exit_code=136, stdout=b"", stderr=b"", duration_ms=1), _Docker())
    assert _describe_exit(ProcessResult(exit_code=3, stdout=b"", stderr=b"", duration_ms=1), _Docker()) == "exited with code 3"


def test_oom_killed_container_reports_memory_limit(routed_client: TestClient, state_dir: Path) -> None:
    r = run(routed_client, "cpp", CPP_HELLO + "// FAKE_OOM\n")
    assert r["status"] == "memory_limit"
    assert r["errorType"] == "MEMORY_LIMIT"
    assert r["exitCode"] is None


def test_workspaces_removed_after_docker_runs(routed_client: TestClient, tmp_path: Path) -> None:
    run(routed_client, "c", C_HELLO)
    run(routed_client, "java", JAVA_HELLO + "// FAKE_COMPILE_ERROR\n")
    assert list((tmp_path / "workspaces").iterdir()) == []
