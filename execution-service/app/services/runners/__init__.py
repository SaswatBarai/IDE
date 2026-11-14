from app.models.execution import Language

from .base import CommandContext, LanguageRunner, PreparedSource, SourceError
from .interpreted import JavaScriptRunner, PythonRunner
from .java import JavaRunner
from .native import CppRunner, CRunner

RUNNERS: dict[Language, LanguageRunner] = {
    r.language: r for r in (CRunner(), CppRunner(), JavaRunner(), PythonRunner(), JavaScriptRunner())
}

__all__ = ["RUNNERS", "CommandContext", "LanguageRunner", "PreparedSource", "SourceError"]
