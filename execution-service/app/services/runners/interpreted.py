from __future__ import annotations

from app.models.execution import Language

from .base import CommandContext, LanguageRunner, PreparedSource


class PythonRunner(LanguageRunner):
    language = Language.PYTHON
    image_key = "python"
    run_tools = ("python3",)
    default_file_name = "main.py"

    def run_argv(self, ctx: CommandContext, source: PreparedSource) -> list[str]:
        # -I: isolated mode (ignores PYTHON* env vars and user site-packages)
        # -B: do not write .pyc files
        return ["python3", "-I", "-B", ctx.path(source.file_name)]


class JavaScriptRunner(LanguageRunner):
    language = Language.JAVASCRIPT
    image_key = "node"
    run_tools = ("node",)
    default_file_name = "main.js"

    def run_argv(self, ctx: CommandContext, source: PreparedSource) -> list[str]:
        heap_mb = max(ctx.memory_limit_mb * 3 // 4, 32)
        return ["node", f"--max-old-space-size={heap_mb}", ctx.path(source.file_name)]

    def is_memory_error(self, stderr: str) -> bool:
        return "JavaScript heap out of memory" in stderr
