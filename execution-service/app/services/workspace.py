"""Per-execution temporary workspaces with guaranteed cleanup."""

from __future__ import annotations

import logging
import os
import shutil
import stat
import sys
import time
from collections.abc import Iterator
from contextlib import contextmanager
from pathlib import Path
from uuid import UUID

logger = logging.getLogger(__name__)

_IS_WINDOWS = sys.platform == "win32"
STALE_WORKSPACE_AGE_S = 15 * 60


def ensure_root(root: Path) -> Path:
    root.mkdir(parents=True, exist_ok=True)
    if not _IS_WINDOWS:
        os.chmod(root, 0o700)  # other host users cannot traverse into workspaces
    return root


@contextmanager
def execution_workspace(root: Path, execution_id: UUID, *, shared_with_sandbox_user: bool) -> Iterator[Path]:
    """
    Create ``<root>/<execution_id>/`` and remove it afterwards — on success,
    compile failure, timeout, crash or exception alike.

    ``shared_with_sandbox_user``: the Docker sandbox runs as an unprivileged
    uid that must be able to write build artifacts into the bind mount. Only
    this leaf directory is opened up; the parent root stays 0700.
    """
    ensure_root(root)
    path = root / str(execution_id)  # UUID: no path traversal possible
    path.mkdir(mode=0o700)  # raises if the id is ever reused
    if shared_with_sandbox_user and not _IS_WINDOWS:
        os.chmod(path, 0o777)
    try:
        yield path
    finally:
        remove_tree(path)


def write_source(workspace: Path, file_name: str, code: str) -> Path:
    if "/" in file_name or "\\" in file_name or file_name.startswith("."):
        raise ValueError("invalid source file name")
    target = workspace / file_name
    target.write_text(code, encoding="utf-8", newline="\n")
    if not _IS_WINDOWS:
        os.chmod(target, 0o644)
    return target


def remove_tree(path: Path) -> None:
    """Remove a workspace, retrying briefly (Windows can hold locks for a moment after a kill)."""

    def _on_error(func, p, _exc):  # type: ignore[no-untyped-def]
        try:
            os.chmod(p, stat.S_IWRITE | stat.S_IREAD | stat.S_IEXEC)
            func(p)
        except OSError:
            pass

    for attempt in range(5):
        if not path.exists():
            return
        if sys.version_info >= (3, 12):
            shutil.rmtree(path, onexc=_on_error)
        else:  # pragma: no cover
            shutil.rmtree(path, onerror=_on_error)
        if not path.exists():
            return
        time.sleep(0.1 * (attempt + 1))
    logger.error("workspace.cleanup_failed", extra={"workspace": path.name})


def sweep_stale_workspaces(root: Path, max_age_s: float = STALE_WORKSPACE_AGE_S) -> int:
    """Crash recovery: remove workspaces left behind by a previous process."""
    if not root.exists():
        return 0
    removed = 0
    now = time.time()
    for entry in root.iterdir():
        try:
            if entry.is_dir() and now - entry.stat().st_mtime > max_age_s:
                remove_tree(entry)
                removed += 1
        except OSError:
            continue
    return removed
