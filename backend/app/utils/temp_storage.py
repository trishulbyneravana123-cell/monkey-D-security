"""Ephemeral temporary workspace helper with path-traversal protection and guaranteed cleanup."""

from __future__ import annotations

import shutil
import tempfile
from contextlib import contextmanager
from pathlib import Path
from typing import Iterator

from app.utils.file_validation import generate_safe_temp_filename


@contextmanager
def ephemeral_workdir(prefix: str = "privacyx_") -> Iterator[Path]:
    """Provide a scoped temporary directory that is always removed on exit."""
    tmpdir = Path(tempfile.mkdtemp(prefix=prefix)).resolve()
    try:
        yield tmpdir
    finally:
        shutil.rmtree(tmpdir, ignore_errors=True)


def safe_temp_path(workdir: Path, suffix: str = ".bin") -> Path:
    """Create a guaranteed-safe child path inside workdir using a UUID filename."""
    base = workdir.resolve()
    candidate = (base / generate_safe_temp_filename(suffix)).resolve()
    if candidate.parent != base:
        raise ValueError("Unsafe temporary path resolution detected.")
    return candidate
