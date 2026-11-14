from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass
from pathlib import Path
from typing import Literal
from uuid import UUID

from app.services.process_manager import ProcessResult
from app.services.runners import CommandContext, LanguageRunner

Phase = Literal["compile", "run"]


@dataclass(frozen=True)
class ResourceLimits:
    timeout_s: float
    memory_mb: int
    cpu: float
    pids: int
    output_limit_bytes: int
    file_size_bytes: int
    # Compile needs to write build artifacts; the run phase gets a read-only workspace.
    workspace_writable: bool


@dataclass(frozen=True)
class Availability:
    available: bool
    # Safe to show to users; never contains paths or infrastructure details.
    reason: str | None = None


@dataclass
class SandboxResult:
    process: ProcessResult
    oom_killed: bool = False
    # The sandbox itself failed (e.g. container runtime error) — not the user's program.
    infrastructure_error: bool = False


class Sandbox(ABC):
    kind: str
    isolated: bool

    @abstractmethod
    def command_context(self, workspace: Path, memory_limit_mb: int) -> CommandContext: ...

    @abstractmethod
    def availability(self, runner: LanguageRunner) -> Availability: ...

    @abstractmethod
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
    ) -> SandboxResult: ...

    def startup(self) -> None:
        """Hook for crash recovery (e.g. removing orphaned containers)."""
