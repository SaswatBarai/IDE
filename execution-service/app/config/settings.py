"""Execution service configuration (environment variables prefixed with ``EXEC_``)."""

from __future__ import annotations

import tempfile
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

SandboxKind = Literal["docker", "unsafe-local"]
_LANGUAGE_IDS = frozenset({"c", "cpp", "java", "python", "javascript"})


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="EXEC_", env_file=".env", extra="ignore")

    environment: Literal["development", "production"] = "development"

    # --- Sandbox -----------------------------------------------------------
    # "docker" is the only isolated sandbox. "unsafe-local" runs programs as
    # host processes WITHOUT filesystem/network isolation and is refused
    # outside development.
    sandbox: SandboxKind = "docker"
    # Comma-separated languages that always run in Docker, whatever EXEC_SANDBOX
    # says (e.g. "c,cpp,java"). Ignored when EXEC_SANDBOX=docker (everything
    # already runs in Docker).
    docker_languages: str = ""
    docker_binary: str = "docker"
    docker_user: str = "10001:10001"
    image_python: str = "ide-exec-python:1"
    image_node: str = "ide-exec-node:1"
    image_gcc: str = "ide-exec-gcc:1"
    image_java: str = "ide-exec-java:1"

    # --- Internal auth (Express -> FastAPI) ---------------------------------
    internal_token: SecretStr | None = None

    # --- Limits --------------------------------------------------------------
    run_timeout_s: float = Field(default=5.0, gt=0, le=60)
    compile_timeout_s: float = Field(default=20.0, gt=0, le=120)
    memory_limit_mb: int = Field(default=256, ge=32, le=4096)
    compile_memory_limit_mb: int = Field(default=1024, ge=128, le=8192)
    cpu_limit: float = Field(default=1.0, gt=0, le=8)
    pids_limit: int = Field(default=128, ge=16, le=4096)
    output_limit_bytes: int = Field(default=64 * 1024, ge=1024, le=16 * 1024 * 1024)
    file_size_limit_bytes: int = Field(default=16 * 1024 * 1024, ge=1024)
    max_code_bytes: int = Field(default=64 * 1024, ge=1024)
    max_stdin_bytes: int = Field(default=64 * 1024, ge=0)

    # --- Concurrency ---------------------------------------------------------
    max_concurrent_executions: int = Field(default=4, ge=1, le=256)
    queue_wait_s: float = Field(default=10.0, ge=0)

    # --- Filesystem ----------------------------------------------------------
    workspace_root: Path = Path(tempfile.gettempdir()) / "ide-executions"

    @model_validator(mode="after")
    def _check_safety(self) -> "Settings":
        if self.sandbox == "unsafe-local" and self.environment != "development":
            raise ValueError("EXEC_SANDBOX=unsafe-local is only permitted when EXEC_ENVIRONMENT=development")
        if self.environment == "production" and not self.internal_token:
            raise ValueError("EXEC_INTERNAL_TOKEN is required in production")
        unknown = self.docker_language_ids - _LANGUAGE_IDS
        if unknown:
            raise ValueError(f"EXEC_DOCKER_LANGUAGES contains unknown languages: {', '.join(sorted(unknown))}")
        return self

    @property
    def docker_language_ids(self) -> frozenset[str]:
        return frozenset(p.strip().lower() for p in self.docker_languages.split(",") if p.strip())

    @property
    def is_isolated(self) -> bool:
        """True only if every language runs in Docker."""
        return self.sandbox == "docker" or self.docker_language_ids >= _LANGUAGE_IDS


@lru_cache
def get_settings() -> Settings:
    return Settings()
