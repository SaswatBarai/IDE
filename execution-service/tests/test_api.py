"""
End-to-end API tests through the real FastAPI app, ExecutionManager and
ProcessManager, using the development (unsafe-local) sandbox with the
languages available on this host (Python, JavaScript).
"""

from __future__ import annotations

import shutil
import uuid
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.models.execution import Language
from app.services.execution_service import ExecutionManager
from app.services.process_manager import ProcessManager
from app.services.runners import RUNNERS, CommandContext, PreparedSource
from app.services.runners.interpreted import PythonRunner
from app.services.sandbox import create_sandbox

from .conftest import TOKEN, make_settings, run

needs_node = pytest.mark.skipif(shutil.which("node") is None, reason="node not installed")


def test_python_hello_world(client: TestClient) -> None:
    r = run(client, "python", 'print("Hello World")')
    assert r["status"] == "success"
    assert r["stdout"] == "Hello World\n"
    assert r["exitCode"] == 0
    assert r["errorType"] is None
    assert isinstance(r["executionTimeMs"], int)


@needs_node
def test_javascript_hello_world(client: TestClient) -> None:
    r = run(client, "javascript", 'console.log("Hello World");')
    assert r["status"] == "success"
    assert r["stdout"] == "Hello World\n"


def test_stdin(client: TestClient) -> None:
    r = run(client, "python", 'name = input()\nprint("Hello", name)', stdin="Pratikshya\n")
    assert r["stdout"] == "Hello Pratikshya\n"


@needs_node
def test_javascript_stdin(client: TestClient) -> None:
    code = "const d = require('fs').readFileSync(0, 'utf8').trim(); console.log('Hello ' + d);"
    assert run(client, "javascript", code, stdin="Ada")["stdout"] == "Hello Ada\n"


def test_runtime_error(client: TestClient) -> None:
    r = run(client, "python", "raise ValueError('boom')")
    assert r["status"] == "runtime_error"
    assert r["errorType"] == "RUNTIME_ERROR"
    assert r["exitCode"] == 1
    assert "ValueError: boom" in r["stderr"]


def test_runtime_error_hides_host_paths(client: TestClient, settings) -> None:
    r = run(client, "python", "raise ValueError('boom')")
    assert str(settings.workspace_root) not in r["stderr"]
    assert "/workspace/main.py" in r["stderr"]


def test_infinite_loop_times_out(client: TestClient) -> None:
    r = run(client, "python", "while True:\n    pass")
    assert r["status"] == "timeout"
    assert r["errorType"] == "TIMEOUT"
    assert "2 second" in r["message"]


def test_infinite_output_is_limited(client: TestClient) -> None:
    r = run(client, "python", 'while True:\n    print("spam")')
    assert r["status"] == "output_limit"
    assert r["errorType"] == "OUTPUT_LIMIT_EXCEEDED"
    assert r["outputTruncated"] is True
    assert len(r["stdout"].encode()) <= 8 * 1024


def test_memory_limit(tmp_path: Path) -> None:
    settings = make_settings(tmp_path, memory_limit_mb=64, run_timeout_s=5)
    with TestClient(create_app(settings)) as c:
        c.headers["X-Internal-Token"] = TOKEN
        r = run(c, "python", "x = b'\\x01' * (300 * 1024 * 1024)\nimport time\ntime.sleep(3)")
    assert r["status"] == "memory_limit"
    assert r["errorType"] == "MEMORY_LIMIT"


def test_empty_code_rejected(client: TestClient) -> None:
    for code in ["", "   \n\t"]:
        response = client.post("/internal/v1/executions",
                               json={"executionId": str(uuid.uuid4()), "language": "python", "code": code})
        assert response.status_code == 400
        assert response.json()["error"]["code"] == "INVALID_REQUEST"


def test_unsupported_language_rejected(client: TestClient) -> None:
    response = client.post("/internal/v1/executions",
                           json={"executionId": str(uuid.uuid4()), "language": "ruby", "code": "puts 1"})
    assert response.status_code == 400
    body = response.json()
    assert body["error"]["code"] == "INVALID_REQUEST"
    assert "puts" not in body["error"]["message"]  # submitted values are never echoed


def test_unknown_fields_rejected(client: TestClient) -> None:
    response = client.post("/internal/v1/executions", json={
        "executionId": str(uuid.uuid4()), "language": "python", "code": "print(1)", "shell": "ls"})
    assert response.status_code == 400


def test_very_large_source_rejected(client: TestClient) -> None:
    response = client.post("/internal/v1/executions", json={
        "executionId": str(uuid.uuid4()), "language": "python", "code": "#" * (17 * 1024)})
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "PAYLOAD_TOO_LARGE"


def test_large_stdin_rejected(client: TestClient) -> None:
    response = client.post("/internal/v1/executions", json={
        "executionId": str(uuid.uuid4()), "language": "python", "code": "print(1)", "stdin": "x" * 5000})
    assert response.status_code == 413


def test_unavailable_language_is_503_not_host_fallback(client: TestClient) -> None:
    runtimes = client.get("/internal/v1/runtimes").json()
    missing = [lang for lang, info in runtimes["languages"].items() if not info["available"]]
    if not missing:
        pytest.skip("every toolchain is installed on this host")
    response = client.post("/internal/v1/executions",
                           json={"executionId": str(uuid.uuid4()), "language": missing[0], "code": "x"})
    assert response.status_code == 503
    assert response.json()["error"]["code"] == "LANGUAGE_UNAVAILABLE"


def test_requires_internal_token(settings) -> None:
    with TestClient(create_app(settings)) as c:
        body = {"executionId": str(uuid.uuid4()), "language": "python", "code": "print(1)"}
        assert c.post("/internal/v1/executions", json=body).status_code == 401
        assert c.post("/internal/v1/executions", json=body,
                      headers={"X-Internal-Token": "wrong"}).status_code == 401


def test_workspace_is_cleaned_up_after_every_outcome(client: TestClient, settings) -> None:
    for code in ['print("ok")', "raise SystemExit(4)", "while True: pass", 'while True: print("x")']:
        run(client, "python", code)
    root: Path = settings.workspace_root
    assert root.exists()
    assert list(root.iterdir()) == []


def test_program_cannot_see_service_environment(client: TestClient, monkeypatch) -> None:
    monkeypatch.setenv("EXEC_INTERNAL_TOKEN_COPY", "top-secret")
    r = run(client, "python", "import os\nprint(sorted(k for k in os.environ if 'TOKEN' in k or 'SECRET' in k))")
    assert r["stdout"].strip() == "[]"


def test_multiple_concurrent_executions(client: TestClient) -> None:
    def one(i: int) -> dict:
        return run(client, "python", f"print({i} * 2)")

    with ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(one, range(12)))
    assert [r["stdout"].strip() for r in results] == [str(i * 2) for i in range(12)]
    assert len({r["executionId"] for r in results}) == 12


def test_runtimes_reports_sandbox_honestly(client: TestClient) -> None:
    body = client.get("/internal/v1/runtimes").json()
    assert body["sandbox"] == "unsafe-local"
    assert body["isolated"] is False
    assert body["languages"]["python"]["available"] is True


# -------------------------------------------------------------- compile path


class _PyCompileRunner(PythonRunner):
    """Uses `python -m py_compile` as a 'compiler' so the compile phase is testable without gcc/javac."""

    def compile_argv(self, ctx: CommandContext, source: PreparedSource) -> list[str]:
        return ["python3", "-I", "-m", "py_compile", ctx.path(source.file_name)]


@pytest.fixture
def compile_client(tmp_path: Path):
    settings = make_settings(tmp_path)
    runners = dict(RUNNERS)
    runners[Language.PYTHON] = _PyCompileRunner()
    manager = ExecutionManager(settings, create_sandbox(settings, ProcessManager()), runners)
    with TestClient(create_app(settings, manager)) as c:
        c.headers["X-Internal-Token"] = TOKEN
        yield c


def test_compilation_error_is_reported_separately(compile_client: TestClient) -> None:
    r = run(compile_client, "python", "def broken(:\n    pass")
    assert r["status"] == "compile_error"
    assert r["errorType"] == "COMPILATION_ERROR"
    assert "SyntaxError" in r["stderr"]
    assert r["stdout"] == ""


def test_compiled_program_runs_after_successful_compile(compile_client: TestClient) -> None:
    r = run(compile_client, "python", 'print("compiled ok")')
    assert r["status"] == "success"
    assert r["stdout"] == "compiled ok\n"
