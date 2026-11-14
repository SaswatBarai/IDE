"""
Reusable, sandbox-agnostic process execution.

Responsibilities: spawn (argv list, never a shell), feed stdin, capture
stdout/stderr up to a byte budget, enforce a wall-clock deadline, optionally
watch memory, and always kill the whole process tree on exit paths.

Threads + subprocess.Popen are used instead of asyncio subprocesses because
they behave identically on Windows and POSIX regardless of the event loop the
ASGI server picked.
"""

from __future__ import annotations

import logging
import os
import subprocess
import sys
import threading
import time
from collections.abc import Callable, Mapping, Sequence
from dataclasses import dataclass, field
from pathlib import Path

import psutil

logger = logging.getLogger(__name__)

_IS_WINDOWS = sys.platform == "win32"
_POLL_INTERVAL_S = 0.02
_READ_CHUNK = 8192


@dataclass(frozen=True)
class ProcessLimits:
    timeout_s: float
    output_limit_bytes: int
    # Host-side RSS watchdog (sum over the process tree). Used by the local
    # sandbox; the Docker sandbox relies on the container memory cgroup instead.
    memory_limit_bytes: int | None = None


@dataclass
class ProcessResult:
    exit_code: int | None
    stdout: bytes
    stderr: bytes
    duration_ms: int
    timed_out: bool = False
    output_limit_exceeded: bool = False
    memory_limit_exceeded: bool = False
    peak_memory_kb: int | None = None
    start_error: str | None = None
    extra: dict[str, object] = field(default_factory=dict)

    @property
    def signal(self) -> int | None:
        """POSIX: the terminating signal, if the process was killed by one."""
        return -self.exit_code if self.exit_code is not None and self.exit_code < 0 else None


class _OutputBudget:
    """Shared byte budget across stdout+stderr. Stops accepting data once exhausted."""

    def __init__(self, limit: int, on_exceeded: Callable[[], None]) -> None:
        self._limit = limit
        self._used = 0
        self._lock = threading.Lock()
        self._on_exceeded = on_exceeded
        self.exceeded = False

    def take(self, chunk: bytes) -> bytes:
        with self._lock:
            remaining = self._limit - self._used
            if len(chunk) <= remaining:
                self._used += len(chunk)
                return chunk
            self._used = self._limit
            first_exceed = not self.exceeded
            self.exceeded = True
        if first_exceed:
            self._on_exceeded()
        return chunk[: max(remaining, 0)]


def kill_process_tree(pid: int) -> None:
    """Kill a process and all of its descendants. Never raises."""
    try:
        root = psutil.Process(pid)
    except psutil.NoSuchProcess:
        return
    try:
        children = root.children(recursive=True)
    except psutil.Error:
        children = []
    for proc in [root, *children]:
        try:
            proc.kill()
        except psutil.Error:
            pass
    psutil.wait_procs([root, *children], timeout=3)


class ProcessManager:
    def run(
        self,
        argv: Sequence[str],
        *,
        cwd: Path,
        env: Mapping[str, str],
        stdin: bytes,
        limits: ProcessLimits,
        on_kill: Callable[[], None] | None = None,
        preexec_fn: Callable[[], None] | None = None,
    ) -> ProcessResult:
        if not argv:
            raise ValueError("argv must not be empty")

        kill_requested = threading.Event()
        budget = _OutputBudget(limits.output_limit_bytes, kill_requested.set)
        stdout_chunks: list[bytes] = []
        stderr_chunks: list[bytes] = []

        popen_kwargs: dict[str, object] = {}
        if _IS_WINDOWS:
            popen_kwargs["creationflags"] = subprocess.CREATE_NEW_PROCESS_GROUP | subprocess.CREATE_NO_WINDOW
        else:
            popen_kwargs["start_new_session"] = True
            if preexec_fn is not None:
                popen_kwargs["preexec_fn"] = preexec_fn

        started = time.monotonic()
        try:
            proc = subprocess.Popen(  # noqa: S603 - argv list, shell=False
                list(argv),
                cwd=str(cwd),
                env=dict(env),
                stdin=subprocess.PIPE,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                shell=False,
                close_fds=True,
                **popen_kwargs,  # type: ignore[arg-type]
            )
        except OSError as exc:
            logger.warning("process.spawn_failed", extra={"error": type(exc).__name__})
            return ProcessResult(exit_code=None, stdout=b"", stderr=b"", duration_ms=0, start_error=type(exc).__name__)

        def pump_stdin() -> None:
            try:
                if stdin:
                    proc.stdin.write(stdin)  # type: ignore[union-attr]
            except (BrokenPipeError, OSError, ValueError):
                pass  # program exited or closed stdin early
            finally:
                try:
                    proc.stdin.close()  # type: ignore[union-attr]
                except OSError:
                    pass

        def pump_output(stream, sink: list[bytes]) -> None:
            try:
                while True:
                    chunk = stream.read1(_READ_CHUNK) if hasattr(stream, "read1") else stream.read(_READ_CHUNK)
                    if not chunk:
                        break
                    accepted = budget.take(chunk)
                    if accepted:
                        sink.append(accepted)
                    # Keep draining after the budget is exhausted so the child
                    # never blocks on a full pipe before it is killed.
            except (OSError, ValueError):
                pass

        threads = [
            threading.Thread(target=pump_stdin, daemon=True),
            threading.Thread(target=pump_output, args=(proc.stdout, stdout_chunks), daemon=True),
            threading.Thread(target=pump_output, args=(proc.stderr, stderr_chunks), daemon=True),
        ]
        for t in threads:
            t.start()

        deadline = started + limits.timeout_s
        timed_out = False
        memory_exceeded = False
        peak_rss = 0
        ps_proc: psutil.Process | None = None
        if limits.memory_limit_bytes is not None:
            try:
                ps_proc = psutil.Process(proc.pid)
            except psutil.Error:
                ps_proc = None

        try:
            while proc.poll() is None:
                if kill_requested.is_set():
                    break
                if time.monotonic() >= deadline:
                    timed_out = True
                    break
                if ps_proc is not None and limits.memory_limit_bytes is not None:
                    rss = _tree_rss(ps_proc)
                    peak_rss = max(peak_rss, rss)
                    if rss > limits.memory_limit_bytes:
                        memory_exceeded = True
                        break
                time.sleep(_POLL_INTERVAL_S)
        finally:
            # Every exit path (normal, timeout, output/memory limit, exception)
            # ends with the whole tree dead.
            if proc.poll() is None:
                if on_kill is not None:
                    try:
                        on_kill()
                    except Exception:  # noqa: BLE001 - kill hooks must never mask the result
                        logger.exception("process.on_kill_failed")
                kill_process_tree(proc.pid)
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                kill_process_tree(proc.pid)
            for t in threads:
                t.join(timeout=2)

        duration_ms = int((time.monotonic() - started) * 1000)
        return ProcessResult(
            exit_code=proc.returncode,
            stdout=b"".join(stdout_chunks),
            stderr=b"".join(stderr_chunks),
            duration_ms=duration_ms,
            timed_out=timed_out,
            output_limit_exceeded=budget.exceeded,
            memory_limit_exceeded=memory_exceeded,
            peak_memory_kb=(peak_rss // 1024) if ps_proc is not None else None,
        )


def _tree_rss(proc: psutil.Process) -> int:
    total = 0
    try:
        procs = [proc, *proc.children(recursive=True)]
    except psutil.Error:
        return 0
    for p in procs:
        try:
            total += p.memory_info().rss
        except psutil.Error:
            pass
    return total


def minimal_env(extra: Mapping[str, str] | None = None) -> dict[str, str]:
    """
    Build an environment from scratch — the host environment (and therefore any
    secrets in it) is never inherited by user programs.
    """
    env: dict[str, str] = {"LANG": "C.UTF-8", "LC_ALL": "C.UTF-8", "PYTHONIOENCODING": "utf-8"}
    if _IS_WINDOWS:
        # Required by the Windows loader / CRT; not secrets.
        system_root = os.environ.get("SYSTEMROOT", r"C:\Windows")
        env["SYSTEMROOT"] = system_root
        env["WINDIR"] = system_root
    if extra:
        env.update(extra)
    return env
