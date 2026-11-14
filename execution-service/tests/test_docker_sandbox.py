"""
Docker sandbox integration + security tests.

Skipped automatically unless Docker and the ide-exec-* images are available
(build them with execution/docker/build.sh). These are the tests that verify
isolation; the unsafe-local sandbox cannot pass them by design.
"""

from __future__ import annotations

import subprocess

import pytest
from fastapi.testclient import TestClient

from .conftest import run

HELLO = {
    "python": 'print("Hello World")',
    "javascript": 'console.log("Hello World");',
    "c": '#include <stdio.h>\n\nint main() {\n    printf("Hello World\\n");\n    return 0;\n}\n',
    "cpp": '#include <iostream>\n\nint main() {\n    std::cout << "Hello World" << std::endl;\n    return 0;\n}\n',
    "java": 'public class Main {\n    public static void main(String[] args) {\n'
            '        System.out.println("Hello World");\n    }\n}\n',
}


@pytest.mark.parametrize("language", list(HELLO))
def test_hello_world(docker_client: TestClient, language: str) -> None:
    r = run(docker_client, language, HELLO[language])
    assert r["status"] == "success", r
    assert r["stdout"] == "Hello World\n"
    assert r["sandbox"] == "docker"


def test_java_custom_public_class_name(docker_client: TestClient) -> None:
    code = "import java.util.*;\npublic class Solution {\n public static void main(String[] a) {\n" \
           "  Scanner s = new Scanner(System.in); System.out.println(s.nextInt() * 2);\n }\n}\n"
    assert run(docker_client, "java", code, stdin="21\n")["stdout"] == "42\n"


@pytest.mark.parametrize("language,code", [
    ("c", "int main() { return x; }"),
    ("cpp", "int main() { undefined_fn(); }"),
    ("java", "public class Main { public static void main(String[] a) { int x = ; } }"),
])
def test_compile_errors(docker_client: TestClient, language: str, code: str) -> None:
    r = run(docker_client, language, code)
    assert r["status"] == "compile_error"
    assert r["errorType"] == "COMPILATION_ERROR"
    assert r["stderr"]


def test_segfault_is_runtime_error(docker_client: TestClient) -> None:
    r = run(docker_client, "c", "int main(){ int *p = 0; *p = 1; return 0; }")
    assert r["status"] == "runtime_error"
    assert "SIGSEGV" in r["message"]
    assert "timeout:" not in r["stderr"]  # sandbox plumbing is not shown to users


def test_timeout_and_container_removed(docker_client: TestClient) -> None:
    r = run(docker_client, "python", "while True:\n    pass")
    assert r["status"] == "timeout"
    leftover = subprocess.run(["docker", "ps", "-aq", "--filter", "label=ide.execution"],
                              capture_output=True, text=True).stdout.strip()
    assert leftover == ""


def test_output_flood_is_limited(docker_client: TestClient) -> None:
    r = run(docker_client, "python", 'while True:\n    print("spam")')
    assert r["status"] == "output_limit"


def test_memory_bomb_is_contained(docker_client: TestClient) -> None:
    r = run(docker_client, "python", "x = []\nwhile True:\n    x.append(bytearray(10 * 1024 * 1024))")
    assert r["status"] in {"memory_limit", "runtime_error"}


def test_fork_bomb_is_contained(docker_client: TestClient) -> None:
    code = "import os\nwhile True:\n    try:\n        os.fork()\n    except OSError:\n        pass"
    r = run(docker_client, "python", code)
    assert r["status"] in {"timeout", "runtime_error", "output_limit"}


# ----------------------------------------------------------------- isolation


def test_no_network(docker_client: TestClient) -> None:
    code = ("import socket\ntry:\n    socket.create_connection(('1.1.1.1', 80), timeout=2)\n    print('CONNECTED')\n"
            "except OSError:\n    print('BLOCKED')")
    assert run(docker_client, "python", code)["stdout"].strip() == "BLOCKED"


def test_cannot_read_service_source_or_secrets(docker_client: TestClient, monkeypatch) -> None:
    monkeypatch.setenv("EXEC_SUPER_SECRET", "hunter2")
    # Walk the real filesystem (skipping kernel/virtual trees, which are huge and not
    # host files) looking for this service's source. Each answer is flushed so a slow
    # scan can never hide an earlier result.
    code = (
        "import os\n"
        "print(any('hunter2' in v for v in os.environ.values()), flush=True)\n"
        "print(sorted(os.listdir('/workspace')), flush=True)\n"
        "found = False\n"
        "for root, dirs, files in os.walk('/'):\n"
        "    dirs[:] = [d for d in dirs if os.path.join(root, d) not in ('/proc', '/sys', '/dev', '/usr', '/lib', '/lib64')]\n"
        "    if 'execution_service.py' in files or 'app.ts' in files:\n"
        "        found = True\n"
        "        break\n"
        "print(found, flush=True)\n"
    )
    result = run(docker_client, "python", code)
    out = result["stdout"].split("\n")
    assert result["status"] == "success", result
    assert out[0] == "False"  # host environment secret not visible
    assert out[1] == "['main.py']"  # only this execution's file is mounted
    assert out[2] == "False"  # application source is not reachable


def test_filesystem_is_read_only(docker_client: TestClient) -> None:
    code = ("import os\nfor p in ['/workspace/x', '/etc/x', '/usr/x', '/x']:\n"
            "    try:\n        open(p, 'w').write('x'); print('WROTE', p)\n"
            "    except OSError:\n        print('DENIED', p)")
    out = run(docker_client, "python", code)["stdout"]
    assert "WROTE" not in out


def test_runs_as_non_root(docker_client: TestClient) -> None:
    assert run(docker_client, "python", "import os\nprint(os.getuid())")["stdout"].strip() != "0"
