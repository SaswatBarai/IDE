"""Wire models for the internal execution API (Express -> FastAPI). JSON uses camelCase."""

from __future__ import annotations

from enum import StrEnum
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel


class _CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True)


class Language(StrEnum):
    C = "c"
    CPP = "cpp"
    JAVA = "java"
    PYTHON = "python"
    JAVASCRIPT = "javascript"


class ExecutionStatus(StrEnum):
    SUCCESS = "success"
    COMPILE_ERROR = "compile_error"
    RUNTIME_ERROR = "runtime_error"
    TIMEOUT = "timeout"
    MEMORY_LIMIT = "memory_limit"
    OUTPUT_LIMIT = "output_limit"
    SYSTEM_ERROR = "system_error"


class ErrorType(StrEnum):
    COMPILATION_ERROR = "COMPILATION_ERROR"
    RUNTIME_ERROR = "RUNTIME_ERROR"
    TIMEOUT = "TIMEOUT"
    MEMORY_LIMIT = "MEMORY_LIMIT"
    OUTPUT_LIMIT_EXCEEDED = "OUTPUT_LIMIT_EXCEEDED"
    INVALID_REQUEST = "INVALID_REQUEST"
    SYSTEM_ERROR = "SYSTEM_ERROR"


class ExecutionRequest(_CamelModel):
    """
    One execution of one source file.

    Extension point: later phases add optional fields (time/memory overrides
    within server maximums, test cases, session/submission ids) without
    changing the existing ones.
    """

    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")

    execution_id: UUID
    language: Language
    code: str = Field(min_length=1)
    stdin: str = ""


class ExecutionResult(_CamelModel):
    execution_id: UUID
    status: ExecutionStatus
    stdout: str = ""
    stderr: str = ""
    exit_code: int | None = None
    execution_time_ms: int | None = None
    memory_usage_kb: int | None = None
    error_type: ErrorType | None = None
    # User-safe, human readable summary. Never contains host paths or internals.
    message: str | None = None
    output_truncated: bool = False
    sandbox: str


class LanguageRuntime(_CamelModel):
    available: bool
    reason: str | None = None
    # Which sandbox executes this language, and whether that sandbox isolates it.
    sandbox: str
    isolated: bool


class RuntimesResponse(_CamelModel):
    sandbox: str
    isolated: bool
    languages: dict[Language, LanguageRuntime]
    limits: dict[str, float | int]


class ErrorBody(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    error: ErrorBody
