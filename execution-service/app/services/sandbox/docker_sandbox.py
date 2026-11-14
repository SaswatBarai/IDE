"""
Docker sandbox — the isolated execution backend.

Each phase (compile, run) is a fresh, short-lived container:

    --network none                 no network at all
    --read-only + tmpfs /tmp       immutable root filesystem, small scratch space
    bind mount of ONE workspace    only this execution's directory; read-only for the run phase
    --user 10001:10001             never root
    --cap-drop ALL                 no Linux capabilities
    --security-opt no-new-privileges
    --memory / --memory-swap       hard memory cap, no swap
    --cpus, --pids-limit           CPU share, fork-bomb protection
    --ulimit fsize/nofile/core     file size, open files, no core dumps
    --log-driver none              program output is never persisted by Docker
    --init                         PID 1 reaps zombies and forwards signals
    no host environment            only HOME=/tmp is set

The command inside the container is prefixed with ``timeout -s KILL`` for an
accurate in-container limit; the host additionally enforces an outer deadline
and ``docker kill``s the container, so nothing survives a timeout.
"""

from __future__ import annotations

import logging
import shutil
import subprocess
import threading
import time
from pathlib import Path
from uuid import UUID

from app.config.settings import Settings
from app.services.process_manager import ProcessLimits, ProcessManager, minimal_env
from app.services.runners import CommandContext, LanguageRunner

from .base import Availability, Phase, ResourceLimits, Sandbox, SandboxResult

logger = logging.getLogger(__name__)

CONTAINER_WORKSPACE = "/workspace"
LABEL = "ide.execution"
_STARTUP_GRACE_S = 5.0
_AVAILABILITY_TTL_S = 30.0
_DOCKER_CLI_TIMEOUT_S = 15.0
_TIMEOUT_CORE_NOTE = b"timeout: the monitored command dumped core\n"


class DockerSandbox(Sandbox):
    kind = "docker"
    isolated = True

    def __init__(self, settings: Settings, process_manager: ProcessManager) -> None:
        self._settings = settings
        self._pm = process_manager
        # Absolute path once, so the sandbox never depends on a PATH lookup per call
        # (Docker Desktop installs the CLI outside the default Windows PATH on some setups).
        self._docker_path = shutil.which(settings.docker_binary) or settings.docker_binary
        self._images = {
            "python": settings.image_python,
            "node": settings.image_node,
            "gcc": settings.image_gcc,
            "java": settings.image_java,
        }
        self._availability_cache: dict[str, tuple[float, Availability]] = {}
        self._lock = threading.Lock()

    # ------------------------------------------------------------------ helpers

    def _docker(self, *args: str, timeout: float = _DOCKER_CLI_TIMEOUT_S) -> subprocess.CompletedProcess[bytes]:
        return subprocess.run(  # noqa: S603 - fixed argv, no shell
            [self._docker_path, *args],
            capture_output=True,
            timeout=timeout,
            env=minimal_env(_docker_client_env()),
            check=False,
        )

    def command_context(self, workspace: Path, memory_limit_mb: int) -> CommandContext:
        return CommandContext(workspace=CONTAINER_WORKSPACE, memory_limit_mb=memory_limit_mb)

    def startup(self) -> None:
        """Remove containers orphaned by a previous crash of this service."""
        try:
            listed = self._docker("ps", "-aq", "--filter", f"label={LABEL}")
            ids = listed.stdout.decode().split()
            if ids:
                self._docker("rm", "-f", *ids)
                logger.warning("sandbox.orphans_removed", extra={"count": len(ids)})
        except (OSError, subprocess.TimeoutExpired):
            logger.warning("sandbox.docker_unreachable_at_startup")

    def availability(self, runner: LanguageRunner) -> Availability:
        image = self._images[runner.image_key]
        now = time.monotonic()
        with self._lock:
            cached = self._availability_cache.get(image)
            if cached and now - cached[0] < _AVAILABILITY_TTL_S:
                return cached[1]
        result = self._check_image(image)
        with self._lock:
            self._availability_cache[image] = (now, result)
        return result

    def _check_image(self, image: str) -> Availability:
        # Users get a generic reason; operators get the specific cause in the log.
        unavailable = Availability(False, "The isolated sandbox for this language is not available.")
        try:
            server = self._docker("version", "--format", "{{.Server.Version}}")
            if server.returncode != 0:
                logger.error("sandbox.docker_daemon_unreachable",
                             extra={"detail": "docker CLI found but the daemon did not respond (is Docker running?)"})
                return unavailable
            inspected = self._docker("image", "inspect", "--format", "{{.Id}}", image)
            if inspected.returncode != 0:
                logger.error("sandbox.image_missing",
                             extra={"image": image, "detail": "build it with execution/docker/build.sh"})
                return unavailable
            return Availability(True)
        except FileNotFoundError:
            logger.error("sandbox.docker_not_installed", extra={"detail": f"'{self._settings.docker_binary}' not found"})
            return unavailable
        except subprocess.TimeoutExpired:
            logger.error("sandbox.docker_timeout")
            return unavailable

    # ---------------------------------------------------------------- execution

    def execute(
        self,
        *,
        execution_id: UUID,
        runner: LanguageRunner,
        workspace: Path,
        argv: list[str],
        phase: Phase,
        stdin: bytes,
        limits: ResourceLimits,
    ) -> SandboxResult:
        name = f"ide-exec-{execution_id}-{phase}"
        docker_argv = self.build_run_argv(
            name=name,
            execution_id=execution_id,
            image=self._images[runner.image_key],
            workspace=workspace,
            argv=argv,
            limits=limits,
        )

        def kill_container() -> None:
            # Killing the docker CLI does not stop the container; kill it explicitly.
            self._docker("kill", name, timeout=10)

        try:
            process = self._pm.run(
                docker_argv,
                cwd=workspace,
                env=minimal_env(_docker_client_env()),
                stdin=stdin,
                limits=ProcessLimits(
                    timeout_s=limits.timeout_s + _STARTUP_GRACE_S,
                    output_limit_bytes=limits.output_limit_bytes,
                ),
                on_kill=kill_container,
            )
            oom_killed = self._inspect_oom(name)
        finally:
            self._remove(name)

        # 125: docker itself failed; 126/127: command could not be started in the image.
        infrastructure_error = process.start_error is not None or process.exit_code in (125, 126, 127)
        if infrastructure_error:
            logger.error(
                "sandbox.container_failed",
                extra={"executionId": str(execution_id), "phase": phase, "exitCode": process.exit_code,
                       "detail": process.stderr[-500:].decode("utf-8", "replace")},
            )
        # coreutils `timeout` reports crashes of the program it wraps on stderr; that line
        # is sandbox plumbing, not program output (the signal is reported in `message`).
        process.stderr = process.stderr.replace(_TIMEOUT_CORE_NOTE, b"")
        # The in-container `timeout -s KILL` exits with 137 when it fires.
        if process.exit_code == 137 and not oom_killed and process.duration_ms >= limits.timeout_s * 1000:
            process.timed_out = True
        return SandboxResult(process=process, oom_killed=oom_killed, infrastructure_error=infrastructure_error)

    def build_run_argv(
        self,
        *,
        name: str,
        execution_id: UUID,
        image: str,
        workspace: Path,
        argv: list[str],
        limits: ResourceLimits,
    ) -> list[str]:
        s = self._settings
        mount = f"type=bind,source={workspace},target={CONTAINER_WORKSPACE}"
        if not limits.workspace_writable:
            mount += ",readonly"
        timeout_s = f"{limits.timeout_s:g}"
        return [
            self._docker_path, "run",
            "--name", name,
            "--label", f"{LABEL}={execution_id}",
            "--pull", "never",
            "--interactive",
            "--init",
            "--network", "none",
            "--ipc", "none",
            "--read-only",
            "--tmpfs", "/tmp:rw,nosuid,nodev,size=64m",
            "--mount", mount,
            "--workdir", CONTAINER_WORKSPACE,
            "--user", s.docker_user,
            "--cap-drop", "ALL",
            "--security-opt", "no-new-privileges",
            "--pids-limit", str(limits.pids),
            "--memory", f"{limits.memory_mb}m",
            "--memory-swap", f"{limits.memory_mb}m",
            "--cpus", f"{limits.cpu:g}",
            "--ulimit", f"fsize={limits.file_size_bytes}:{limits.file_size_bytes}",
            "--ulimit", "nofile=256:256",
            "--ulimit", "core=0",
            "--log-driver", "none",
            "--hostname", "sandbox",
            "--env", "HOME=/tmp",
            image,
            "timeout", "-s", "KILL", timeout_s,
            *argv,
        ]

    def _inspect_oom(self, name: str) -> bool:
        try:
            out = self._docker("inspect", "--format", "{{.State.OOMKilled}}", name)
            return out.returncode == 0 and out.stdout.strip() == b"true"
        except (OSError, subprocess.TimeoutExpired):
            return False

    def _remove(self, name: str) -> None:
        try:
            self._docker("rm", "-f", name)
        except (OSError, subprocess.TimeoutExpired):
            logger.error("sandbox.container_remove_failed", extra={"container": name})


def _docker_client_env() -> dict[str, str]:
    """The docker CLI needs PATH/DOCKER_HOST-style settings, never the service's secrets."""
    import os

    keep = ("PATH", "DOCKER_HOST", "DOCKER_CONTEXT", "DOCKER_CONFIG", "DOCKER_CERT_PATH", "DOCKER_TLS_VERIFY",
            "HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "PROGRAMDATA", "PROGRAMFILES")
    return {k: v for k, v in os.environ.items() if k in keep}
