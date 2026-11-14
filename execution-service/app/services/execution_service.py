"""
ExecutionManager: orchestrates one execution.

    request ─► runner (strategy per language)
            ─► workspace (unique temp dir, always cleaned up)
            ─► sandbox.compile (optional) ─► sandbox.run
            ─► classification into a stable ExecutionResult

Later phases (test cases, queues, workers) build on ``execute`` without
changing how processes or sandboxes work.
"""

from __future__ import annotations

import logging
import threading
from pathlib import Path

from app.config.settings import Settings
from app.models.execution import (
    ErrorType,
    ExecutionRequest,
    ExecutionResult,
    ExecutionStatus,
    Language,
    LanguageRuntime,
    RuntimesResponse,
)
from app.services.process_manager import ProcessResult
from app.services.runners import RUNNERS, LanguageRunner, SourceError
from app.services.sandbox import ResourceLimits, Sandbox, SandboxResult, SandboxSet
from app.services.workspace import execution_workspace, sweep_stale_workspaces, write_source

logger = logging.getLogger(__name__)


class ExecutionError(Exception):
    """Base for request-level failures surfaced as HTTP errors (not program results)."""

    code = "SYSTEM_ERROR"
    status_code = 500


class InvalidRequestError(ExecutionError):
    code = "INVALID_REQUEST"
    status_code = 400


class PayloadTooLargeError(ExecutionError):
    code = "PAYLOAD_TOO_LARGE"
    status_code = 413


class LanguageUnavailableError(ExecutionError):
    code = "LANGUAGE_UNAVAILABLE"
    status_code = 503


class ExecutionBusyError(ExecutionError):
    code = "EXECUTION_BUSY"
    status_code = 503


class ExecutionManager:
    def __init__(
        self,
        settings: Settings,
        sandboxes: Sandbox | SandboxSet,
        runners: dict[Language, LanguageRunner] | None = None,
    ):
        self._settings = settings
        self._sandboxes = sandboxes if isinstance(sandboxes, SandboxSet) else SandboxSet(sandboxes)
        self._runners = runners or RUNNERS
        self._slots = threading.BoundedSemaphore(settings.max_concurrent_executions)

    def startup(self) -> None:
        removed = sweep_stale_workspaces(self._settings.workspace_root)
        if removed:
            logger.warning("workspace.stale_removed", extra={"count": removed})
        for sandbox in self._sandboxes.unique():
            sandbox.startup()
        for lang, runner in self._runners.items():
            sandbox = self._sandboxes.for_language(lang)
            availability = sandbox.availability(runner)
            if not availability.available:
                logger.warning("runtime.unavailable", extra={"language": lang.value, "sandbox": sandbox.kind,
                                                             "reason": availability.reason})

    # ------------------------------------------------------------------ queries

    def runtimes(self) -> RuntimesResponse:
        s = self._settings
        languages = {}
        kinds: set[str] = set()
        for lang, runner in self._runners.items():
            sandbox = self._sandboxes.for_language(lang)
            kinds.add(sandbox.kind)
            a = sandbox.availability(runner)
            languages[lang] = LanguageRuntime(available=a.available, reason=a.reason, sandbox=sandbox.kind,
                                              isolated=sandbox.isolated)
        return RuntimesResponse(
            sandbox=kinds.pop() if len(kinds) == 1 else "mixed",
            isolated=all(rt.isolated for rt in languages.values()),
            languages=languages,
            limits={
                "runTimeoutS": s.run_timeout_s,
                "memoryLimitMb": s.memory_limit_mb,
                "outputLimitBytes": s.output_limit_bytes,
                "maxCodeBytes": s.max_code_bytes,
                "maxStdinBytes": s.max_stdin_bytes,
            },
        )

    # ---------------------------------------------------------------- execution

    def execute(self, request: ExecutionRequest) -> ExecutionResult:
        self._validate(request)
        runner = self._runners[request.language]
        # Routing is fixed by configuration; an unavailable sandbox is an error, never a fallback.
        sandbox = self._sandboxes.for_language(request.language)

        availability = sandbox.availability(runner)
        if not availability.available:
            raise LanguageUnavailableError(availability.reason or "This language is not available.")

        if not self._slots.acquire(timeout=self._settings.queue_wait_s):
            raise ExecutionBusyError("The execution service is busy. Please try again shortly.")
        try:
            return self._execute(request, runner, sandbox)
        finally:
            self._slots.release()

    def _validate(self, request: ExecutionRequest) -> None:
        if not request.code.strip():
            raise InvalidRequestError("Source code is empty.")
        if len(request.code.encode("utf-8")) > self._settings.max_code_bytes:
            raise PayloadTooLargeError(f"Source code exceeds {self._settings.max_code_bytes // 1024} KB.")
        if len(request.stdin.encode("utf-8")) > self._settings.max_stdin_bytes:
            raise PayloadTooLargeError(f"Input exceeds {self._settings.max_stdin_bytes // 1024} KB.")
        if "\x00" in request.code:
            raise InvalidRequestError("Source code contains NUL characters.")

    def _execute(self, request: ExecutionRequest, runner: LanguageRunner, sandbox: Sandbox) -> ExecutionResult:
        s = self._settings
        eid = request.execution_id

        with execution_workspace(s.workspace_root, eid, shared_with_sandbox_user=sandbox.isolated) as ws:
            # 1. Prepare the source file.
            try:
                prepared = runner.prepare(request.code)
            except SourceError as exc:
                return self._result(request, sandbox, ExecutionStatus.COMPILE_ERROR, ErrorType.COMPILATION_ERROR,
                                    stderr=str(exc), message="Compilation failed.")
            write_source(ws, prepared.file_name, request.code)

            # 2. Compile (compiled languages only).
            compile_ctx = sandbox.command_context(ws, s.compile_memory_limit_mb)
            compile_argv = runner.compile_argv(compile_ctx, prepared)
            if compile_argv is not None:
                compiled = sandbox.execute(
                    execution_id=eid, runner=runner, workspace=ws, argv=compile_argv, phase="compile",
                    stdin=b"", limits=self._limits(compile=True),
                )
                failure = self._compile_failure(request, sandbox, compiled, ws)
                if failure is not None:
                    return failure

            # 3. Run.
            run_ctx = sandbox.command_context(ws, s.memory_limit_mb)
            ran = sandbox.execute(
                execution_id=eid, runner=runner, workspace=ws, argv=runner.run_argv(run_ctx, prepared),
                phase="run", stdin=request.stdin.encode("utf-8"), limits=self._limits(compile=False),
            )
            return self._run_result(request, sandbox, runner, ran, ws)

    def _limits(self, *, compile: bool) -> ResourceLimits:
        s = self._settings
        return ResourceLimits(
            timeout_s=s.compile_timeout_s if compile else s.run_timeout_s,
            memory_mb=s.compile_memory_limit_mb if compile else s.memory_limit_mb,
            cpu=s.cpu_limit,
            pids=s.pids_limit,
            output_limit_bytes=s.output_limit_bytes,
            file_size_bytes=s.file_size_limit_bytes,
            workspace_writable=compile,
        )

    # ----------------------------------------------------------- classification

    def _compile_failure(self, request: ExecutionRequest, sandbox: Sandbox, result: SandboxResult, ws: Path) -> ExecutionResult | None:
        p = result.process
        if result.infrastructure_error:
            return self._system_error(request, sandbox)
        if p.timed_out:
            return self._result(request, sandbox, ExecutionStatus.COMPILE_ERROR, ErrorType.COMPILATION_ERROR,
                                message=f"Compilation exceeded the {self._settings.compile_timeout_s:g} second limit.")
        if result.oom_killed or p.memory_limit_exceeded:
            return self._result(request, sandbox, ExecutionStatus.COMPILE_ERROR, ErrorType.COMPILATION_ERROR,
                                message="Compilation exceeded the memory limit.")
        if p.exit_code != 0:
            output = _decode(p.stderr, ws) + _decode(p.stdout, ws)
            return self._result(request, sandbox, ExecutionStatus.COMPILE_ERROR, ErrorType.COMPILATION_ERROR,
                                stderr=output, exit_code=p.exit_code, message="Compilation failed.",
                                truncated=p.output_limit_exceeded)
        return None

    def _run_result(self, request: ExecutionRequest, sandbox: Sandbox, runner: LanguageRunner, result: SandboxResult,
                    ws: Path) -> ExecutionResult:
        p: ProcessResult = result.process
        if result.infrastructure_error:
            return self._system_error(request, sandbox)

        stdout, stderr = _decode(p.stdout, ws), _decode(p.stderr, ws)
        # A process we killed for exceeding a limit has no meaningful exit code of its own.
        killed_by_limit = p.timed_out or p.output_limit_exceeded or p.memory_limit_exceeded or result.oom_killed
        exit_code = None if killed_by_limit else p.exit_code
        common = dict(stdout=stdout, stderr=stderr, exit_code=exit_code, time_ms=p.duration_ms,
                      memory_kb=p.peak_memory_kb, truncated=p.output_limit_exceeded)
        s = self._settings

        if result.oom_killed or p.memory_limit_exceeded or (p.exit_code != 0 and runner.is_memory_error(stderr)):
            return self._result(request, sandbox, ExecutionStatus.MEMORY_LIMIT, ErrorType.MEMORY_LIMIT,
                                message=f"Program exceeded the {s.memory_limit_mb} MB memory limit.", **common)
        if p.output_limit_exceeded:
            return self._result(request, sandbox, ExecutionStatus.OUTPUT_LIMIT, ErrorType.OUTPUT_LIMIT_EXCEEDED,
                                message=f"Program exceeded the {s.output_limit_bytes // 1024} KB output limit and was terminated.",
                                **common)
        if p.timed_out:
            return self._result(request, sandbox, ExecutionStatus.TIMEOUT, ErrorType.TIMEOUT,
                                message=f"Program exceeded the {s.run_timeout_s:g} second limit.", **common)
        if p.exit_code != 0:
            return self._result(request, sandbox, ExecutionStatus.RUNTIME_ERROR, ErrorType.RUNTIME_ERROR,
                                message=f"Process {_describe_exit(p, sandbox)}.", **common)
        return self._result(request, sandbox, ExecutionStatus.SUCCESS, None, message="Process exited with code 0.", **common)

    def _system_error(self, request: ExecutionRequest, sandbox: Sandbox) -> ExecutionResult:
        return self._result(request, sandbox, ExecutionStatus.SYSTEM_ERROR, ErrorType.SYSTEM_ERROR,
                            message="The execution environment failed. Please try again.")

    def _result(self, request: ExecutionRequest, sandbox: Sandbox, status: ExecutionStatus, error_type: ErrorType | None, *,
                stdout: str = "", stderr: str = "", exit_code: int | None = None, time_ms: int | None = None,
                memory_kb: int | None = None, message: str | None = None, truncated: bool = False) -> ExecutionResult:
        result = ExecutionResult(
            execution_id=request.execution_id, status=status, stdout=stdout, stderr=stderr, exit_code=exit_code,
            execution_time_ms=time_ms, memory_usage_kb=memory_kb, error_type=error_type, message=message,
            output_truncated=truncated, sandbox=sandbox.kind,
        )
        # Structured log: identifiers and outcome only — never code or stdin.
        logger.info("execution.completed", extra={
            "executionId": str(request.execution_id), "language": request.language.value, "status": status.value,
            "exitCode": exit_code, "executionTimeMs": time_ms, "sandbox": sandbox.kind,
        })
        return result


_SIGNAL_NAMES = {4: "SIGILL (illegal instruction)", 6: "SIGABRT (abort)", 7: "SIGBUS (bus error)",
                 8: "SIGFPE (arithmetic error, e.g. division by zero)", 9: "SIGKILL",
                 11: "SIGSEGV (segmentation fault)", 15: "SIGTERM"}


def _describe_exit(p: ProcessResult, sandbox: Sandbox) -> str:
    # Local POSIX: negative return code. Container: the shell convention 128 + signal.
    signal = p.signal
    if signal is None and sandbox.kind == "docker" and p.exit_code is not None and 128 < p.exit_code < 160:
        signal = p.exit_code - 128
    if signal is not None:
        return f"was terminated by signal {_SIGNAL_NAMES.get(signal, signal)}"
    return f"exited with code {p.exit_code}"


def _decode(data: bytes, workspace: Path) -> str:
    """Decode program output and hide host workspace paths (relevant for the local sandbox)."""
    text = data.decode("utf-8", errors="replace").replace("\r\n", "\n")
    raw = str(workspace)
    for form in (raw.replace("\\", "\\\\"), raw, raw.replace("\\", "/")):
        text = text.replace(form + "\\\\", "/workspace/").replace(form + "\\", "/workspace/")
        text = text.replace(form, "/workspace")
    return text
