from __future__ import annotations

import shutil
import subprocess
import uuid
from collections.abc import Iterator
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config.settings import Settings
from app.main import create_app
from app.services.execution_service import ExecutionManager
from app.services.process_manager import ProcessManager
from app.services.sandbox import create_sandbox

TOKEN = "test-internal-token"


def make_settings(tmp_path: Path, **overrides) -> Settings:
    base = dict(
        environment="development",
        sandbox="unsafe-local",
        internal_token=TOKEN,
        run_timeout_s=2.0,
        compile_timeout_s=10.0,
        output_limit_bytes=8 * 1024,
        max_code_bytes=16 * 1024,
        max_stdin_bytes=4 * 1024,
        memory_limit_mb=256,
        max_concurrent_executions=4,
        workspace_root=tmp_path / "workspaces",
    )
    base.update(overrides)
    return Settings(**base)


@pytest.fixture
def settings(tmp_path: Path) -> Settings:
    return make_settings(tmp_path)


@pytest.fixture
def client(settings: Settings) -> Iterator[TestClient]:
    app = create_app(settings)
    with TestClient(app) as c:
        c.headers["X-Internal-Token"] = TOKEN
        yield c


def run(client: TestClient, language: str, code: str, stdin: str = "") -> dict:
    response = client.post(
        "/internal/v1/executions",
        json={"executionId": str(uuid.uuid4()), "language": language, "code": code, "stdin": stdin},
    )
    assert response.status_code == 200, response.text
    return response.json()


# ---------------------------------------------------------------- docker


def _docker_ready(settings: Settings) -> bool:
    if shutil.which("docker") is None:
        return False
    try:
        if subprocess.run(["docker", "version"], capture_output=True, timeout=10).returncode != 0:
            return False
        images = [settings.image_python, settings.image_node, settings.image_gcc, settings.image_java]
        return all(
            subprocess.run(["docker", "image", "inspect", i], capture_output=True, timeout=10).returncode == 0
            for i in images
        )
    except (OSError, subprocess.TimeoutExpired):
        return False


@pytest.fixture
def docker_client(tmp_path: Path) -> Iterator[TestClient]:
    settings = make_settings(tmp_path, sandbox="docker", run_timeout_s=3.0)
    if not _docker_ready(settings):
        pytest.skip("Docker and the ide-exec-* images are required (see execution/docker/build.sh)")
    manager = ExecutionManager(settings, create_sandbox(settings, ProcessManager()))
    with TestClient(create_app(settings, manager)) as c:
        c.headers["X-Internal-Token"] = TOKEN
        yield c
