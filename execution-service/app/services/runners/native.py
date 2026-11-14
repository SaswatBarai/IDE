from __future__ import annotations

from app.models.execution import Language

from .base import CommandContext, LanguageRunner, PreparedSource

_BINARY = "main"


class CRunner(LanguageRunner):
    language = Language.C
    image_key = "gcc"
    compile_tools = ("gcc",)
    default_file_name = "main.c"

    def compile_argv(self, ctx: CommandContext, source: PreparedSource) -> list[str]:
        return [
            "gcc", "-std=c17", "-O2", "-pipe", "-fdiagnostics-color=never",
            "-o", ctx.path(_BINARY + ctx.executable_suffix),
            ctx.path(source.file_name),
            "-lm",
        ]

    def run_argv(self, ctx: CommandContext, source: PreparedSource) -> list[str]:
        return [ctx.path(_BINARY + ctx.executable_suffix)]


class CppRunner(LanguageRunner):
    language = Language.CPP
    image_key = "gcc"
    compile_tools = ("g++",)
    default_file_name = "main.cpp"

    def compile_argv(self, ctx: CommandContext, source: PreparedSource) -> list[str]:
        return [
            "g++", "-std=c++17", "-O2", "-pipe", "-fdiagnostics-color=never",
            "-o", ctx.path(_BINARY + ctx.executable_suffix),
            ctx.path(source.file_name),
        ]

    def run_argv(self, ctx: CommandContext, source: PreparedSource) -> list[str]:
        return [ctx.path(_BINARY + ctx.executable_suffix)]
