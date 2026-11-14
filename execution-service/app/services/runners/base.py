"""
Language runner strategy.

A runner is pure configuration: which file to write, which argv compiles it,
which argv runs it. Runners never spawn processes themselves — the sandbox
does — so process handling exists exactly once (ProcessManager).

Commands are argv lists built from constants plus sanitized names. User input
(code, stdin) never becomes part of a command line.
"""

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass

from app.models.execution import Language


class SourceError(Exception):
    """The source cannot be prepared (reported to the user as a compile error)."""


@dataclass(frozen=True)
class PreparedSource:
    file_name: str
    # Language-specific data derived from the source (e.g. Java main class).
    entry_point: str | None = None


@dataclass(frozen=True)
class CommandContext:
    """How the sandbox exposes the workspace to commands."""

    workspace: str  # "/workspace" inside a container; a host path for the local sandbox
    path_sep: str = "/"
    executable_suffix: str = ""
    memory_limit_mb: int = 256

    def path(self, name: str) -> str:
        return f"{self.workspace.rstrip('/\\')}{self.path_sep}{name}"


class LanguageRunner(ABC):
    language: Language
    # Key into the sandbox's image table (docker) — several languages share one image.
    image_key: str
    # Executables the runner needs; used by the local sandbox for availability checks.
    compile_tools: tuple[str, ...] = ()
    run_tools: tuple[str, ...] = ()

    def prepare(self, code: str) -> PreparedSource:
        return PreparedSource(file_name=self.default_file_name)

    @property
    @abstractmethod
    def default_file_name(self) -> str: ...

    def compile_argv(self, ctx: CommandContext, source: PreparedSource) -> list[str] | None:
        """Return None for interpreted languages."""
        return None

    @abstractmethod
    def run_argv(self, ctx: CommandContext, source: PreparedSource) -> list[str]: ...

    def is_memory_error(self, stderr: str) -> bool:
        """Language-level out-of-memory detection (e.g. a JVM heap limit)."""
        return False
