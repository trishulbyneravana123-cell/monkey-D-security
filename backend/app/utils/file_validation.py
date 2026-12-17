"""Strict file upload validation, magic-byte inspection, and path-traversal protection."""

from __future__ import annotations

import re
import uuid
from dataclasses import dataclass
from pathlib import Path

from fastapi import HTTPException, UploadFile

from app.config import settings
from app.services.documents.dispatcher import SupportedDocType, detect_file_type

_SAFE_NAME_RE = re.compile(r"[^A-Za-z0-9._ -]+")
_ALLOWED_TEMP_SUFFIXES = {
    "pdf": ".pdf",
    "docx": ".docx",
    "txt": ".txt",
    "image": ".bin",
}


@dataclass(frozen=True)
class ValidatedUpload:
    """Validated upload bytes and sanitized metadata."""

    content: bytes
    doc_type: SupportedDocType
    safe_display_name: str
    temp_suffix: str


def sanitize_display_filename(raw_filename: str | None) -> str:
    """Strip any directory traversal segments and unsafe characters from a filename."""
    if not raw_filename:
        return "document"
    # Normalize Windows/POSIX separators before taking basename to prevent traversal
    normalized = raw_filename.replace("\\", "/").split("/")[-1]
    normalized = normalized.replace("\x00", "").strip()
    cleaned = _SAFE_NAME_RE.sub("_", normalized).strip(". ")
    if not cleaned or cleaned in {".", ".."}:
        return "document"
    return cleaned[:120]


def generate_safe_temp_filename(suffix: str = ".bin") -> str:
    """Generate a collision-free UUID temporary filename independent of user input."""
    clean_suffix = suffix if re.fullmatch(r"\.[A-Za-z0-9]{1,8}", suffix or "") else ".bin"
    return f"px_{uuid.uuid4().hex}{clean_suffix}"


async def validate_upload_file(file: UploadFile) -> ValidatedUpload:
    """Validate uploaded file size, magic bytes, and filename safety."""
    safe_name = sanitize_display_filename(file.filename)
    content = await file.read(settings.max_upload_bytes + 1)

    if not content:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(content) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=413,
            detail=f"File exceeds maximum allowed size of {settings.max_upload_mb} MB.",
        )

    try:
        doc_type = detect_file_type(safe_name, content)
    except ValueError as exc:
        raise HTTPException(
            status_code=415,
            detail=f"Unsupported file type. Supported formats: PDF, DOCX, TXT, PNG, JPG, WEBP. ({exc})",
        ) from exc

    ext = Path(safe_name).suffix.lower()
    temp_suffix = ext if re.fullmatch(r"\.[a-z0-9]{1,6}", ext) else _ALLOWED_TEMP_SUFFIXES[doc_type]

    return ValidatedUpload(
        content=content,
        doc_type=doc_type,
        safe_display_name=safe_name,
        temp_suffix=temp_suffix,
    )
