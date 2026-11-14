"""
A stand-in for the `docker` CLI, used to test DockerSandbox orchestration on
machines without Docker. It records every invocation and emulates the few
subcommands the sandbox uses.

It provides NO isolation and does not prove the real images work — the real
Docker tests (tests/test_docker_sandbox.py) do that. What it verifies is our
side: argv construction, compile→run phases, mount modes, exit-code handling
(137 timeout/OOM), and that containers are always removed.

`run` emulation: strips `timeout -s KILL N` (enforcing N itself, exiting 137
like coreutils timeout), maps /workspace to the bind-mount source, and fakes
the toolchains:
    gcc/g++  -> "compiles" by writing a Python stand-in binary (or fails if the
                source contains FAKE_COMPILE_ERROR)
    javac    -> writes <Class>.class (or fails on FAKE_COMPILE_ERROR)
    java     -> runs if <Class>.class exists
    python3  -> the host interpreter
Sources containing FAKE_OOM make the "container" die with 137 and report OOMKilled.
"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

STATE = Path(os.environ.get("DOCKER_CONFIG", "."))
VALUE_FLAGS = {
    "--name", "--label", "--pull", "--network", "--ipc", "--tmpfs", "--mount", "--workdir", "--user",
    "--cap-drop", "--security-opt", "--pids-limit", "--memory", "--memory-swap", "--cpus", "--ulimit",
    "--log-driver", "--hostname", "--env",
}


def record(entry: dict) -> None:
    with open(STATE / "calls.jsonl", "a", encoding="utf-8") as f:
        f.write(json.dumps(entry) + "\n")


def oom_names() -> set[str]:
    path = STATE / "oom.txt"
    return set(path.read_text().split()) if path.exists() else set()


def main(argv: list[str]) -> int:
    cmd, rest = argv[0], argv[1:]
    record({"cmd": cmd, "args": rest})
    if cmd == "version":
        print("fake-27.0")
        return 0
    if cmd == "image":
        return 0
    if cmd == "ps":
        return 0
    if cmd == "inspect":
        print("true" if rest[-1] in oom_names() else "false")
        return 0
    if cmd in ("kill", "rm"):
        return 0
    if cmd == "run":
        return run(rest)
    return 1


def run(args: list[str]) -> int:
    opts: dict[str, list[str]] = {}
    flags: list[str] = []
    i = 0
    while args[i].startswith("--"):
        if args[i] in VALUE_FLAGS:
            opts.setdefault(args[i], []).append(args[i + 1])
            i += 2
        else:
            flags.append(args[i])
            i += 1
    image, command = args[i], args[i + 1:]
    name = opts["--name"][0]
    mount = dict(kv.split("=", 1) for kv in opts["--mount"][0].split(",") if "=" in kv)
    readonly = "readonly" in opts["--mount"][0].split(",")
    record({"cmd": "run", "name": name, "image": image, "readonly": readonly, "flags": flags, "command": command})

    assert command[:3] == ["timeout", "-s", "KILL"], command
    limit = float(command[3])
    command = command[4:]
    ws = Path(mount["source"])
    host = [str(ws / c[len("/workspace/"):]) if c.startswith("/workspace/") else (str(ws) if c == "/workspace" else c)
            for c in command]
    stdin = sys.stdin.buffer.read()

    tool = command[0]
    sources = "".join(p.read_text(errors="ignore") for p in ws.glob("*") if p.suffix in {".c", ".cpp", ".java", ".py"})
    if "FAKE_OOM" in sources and readonly:  # run phase only
        with open(STATE / "oom.txt", "a") as f:
            f.write(name + "\n")
        return 137

    if tool in ("gcc", "g++", "javac"):
        if readonly:
            print("read-only file system", file=sys.stderr)
            return 1
        if "FAKE_COMPILE_ERROR" in sources:
            print(f"{Path(host[-1]).name}:1:1: error: fake compile error", file=sys.stderr)
            return 1
        if tool == "javac":
            src = Path(host[-1])
            (ws / (src.stem + ".class")).write_text("fake class")
        else:
            out = Path(host[host.index("-o") + 1])
            if "FAKE_LOOP" in sources:
                out.write_text("while True:\n    pass\n")
            else:
                out.write_text("import sys\nprint('native ran:', sys.stdin.read().strip())\n")
        return 0

    if tool == "java":
        main_class = command[-1]
        if not (ws / (main_class.split(".")[-1] + ".class")).exists():
            print(f"Error: Could not find or load main class {main_class}", file=sys.stderr)
            return 1
        print(f"java ran {main_class}")
        return 0

    if tool == "python3":
        host[0] = sys.executable
    elif command[0].startswith("/workspace/"):
        host = [sys.executable, host[0]]  # the stand-in "native binary"

    try:
        done = subprocess.run(host, input=stdin, capture_output=True, timeout=limit, cwd=ws)
    except subprocess.TimeoutExpired:
        return 137  # what `timeout -s KILL` reports
    sys.stdout.buffer.write(done.stdout)
    sys.stderr.buffer.write(done.stderr)
    return done.returncode


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
