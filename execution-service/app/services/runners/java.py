"""
Java: javac + java.

javac requires a public top-level class to live in a file of the same name,
so the file name and the main class are derived from the source instead of
assuming ``Main``. Supported:

* ``public class Solution { public static void main(...) }``  -> Solution.java, runs Solution
* no public class, ``class Main { ... main ... }``           -> Main.java, runs Main
* a ``package`` declaration                                   -> runs pkg.Name (javac -d handles dirs)
"""

from __future__ import annotations

import re

from app.models.execution import Language

from .base import CommandContext, LanguageRunner, PreparedSource, SourceError

_IDENT = r"[A-Za-z_$][A-Za-z0-9_$]*"
_PUBLIC_CLASS = re.compile(rf"\bpublic\s+(?:(?:final|abstract|sealed|non-sealed|strictfp)\s+)*(?:class|record|enum|interface)\s+({_IDENT})")
_TYPE_DECL = re.compile(rf"\b(?:class|record|enum|interface)\s+({_IDENT})")
_MAIN = re.compile(r"\bstatic\s+(?:final\s+)?void\s+main\s*\(")
_PACKAGE = re.compile(rf"^\s*package\s+({_IDENT}(?:\s*\.\s*{_IDENT})*)\s*;", re.MULTILINE)


def strip_comments_and_literals(source: str) -> str:
    """Blank out comments, string/char literals and text blocks so regexes only see code."""
    out: list[str] = []
    i, n = 0, len(source)
    while i < n:
        c = source[i]
        nxt = source[i + 1] if i + 1 < n else ""
        if c == "/" and nxt == "/":
            end = source.find("\n", i)
            i = n if end == -1 else end
        elif c == "/" and nxt == "*":
            end = source.find("*/", i + 2)
            i = n if end == -1 else end + 2
            out.append(" ")
        elif source.startswith('"""', i):
            end = source.find('"""', i + 3)
            i = n if end == -1 else end + 3
            out.append('""')
        elif c in ('"', "'"):
            j = i + 1
            while j < n and source[j] != c and source[j] != "\n":
                j += 2 if source[j] == "\\" else 1
            i = j + 1
            out.append(c + c)
        else:
            out.append(c)
            i += 1
    return "".join(out)


def detect_java_entry(code: str) -> tuple[str, str]:
    """Return (file_name, fully_qualified_main_class)."""
    cleaned = strip_comments_and_literals(code)

    public = _PUBLIC_CLASS.search(cleaned)
    main = _MAIN.search(cleaned)

    if main is None:
        raise SourceError("No 'public static void main(String[] args)' method was found.")

    enclosing = _enclosing_type(cleaned, main.start())
    if enclosing is None:
        raise SourceError("Could not determine the class containing the main method.")

    file_class = public.group(1) if public else enclosing
    package = _PACKAGE.search(cleaned)
    prefix = re.sub(r"\s+", "", package.group(1)) + "." if package else ""
    return f"{file_class}.java", prefix + enclosing


def _enclosing_type(cleaned: str, position: int) -> str | None:
    """Name of the innermost type whose body contains ``position`` (brace-scope tracking)."""
    decls = {m.end(): m.group(1) for m in _TYPE_DECL.finditer(cleaned, 0, position)}
    decl_ends = sorted(decls)
    stack: list[str | None] = []
    pending: str | None = None
    next_decl = 0
    for i in range(position):
        while next_decl < len(decl_ends) and decl_ends[next_decl] <= i:
            pending = decls[decl_ends[next_decl]]
            next_decl += 1
        ch = cleaned[i]
        if ch == "{":
            stack.append(pending)
            pending = None
        elif ch == "}" and stack:
            stack.pop()
    return next((name for name in reversed(stack) if name), None)


class JavaRunner(LanguageRunner):
    language = Language.JAVA
    image_key = "java"
    compile_tools = ("javac",)
    run_tools = ("java",)
    default_file_name = "Main.java"

    def prepare(self, code: str) -> PreparedSource:
        file_name, main_class = detect_java_entry(code)
        return PreparedSource(file_name=file_name, entry_point=main_class)

    def compile_argv(self, ctx: CommandContext, source: PreparedSource) -> list[str]:
        return [
            "javac", "-J-Xmx512m", "-encoding", "UTF-8", "-nowarn",
            "-d", ctx.workspace,
            ctx.path(source.file_name),
        ]

    def run_argv(self, ctx: CommandContext, source: PreparedSource) -> list[str]:
        assert source.entry_point
        heap_mb = max(ctx.memory_limit_mb * 3 // 4, 32)
        return [
            "java", f"-Xmx{heap_mb}m", "-Xss64m", "-XX:+UseSerialGC", "-XX:-UsePerfData",
            "-Dfile.encoding=UTF-8", "-cp", ctx.workspace,
            source.entry_point,
        ]

    def is_memory_error(self, stderr: str) -> bool:
        return "java.lang.OutOfMemoryError" in stderr
