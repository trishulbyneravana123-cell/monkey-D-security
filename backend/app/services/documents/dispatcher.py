"""Magic-byte and extension-aware document type detection."""

from __future__ import annotations

from pathlib import Path
from typing import Literal

SupportedDocType = Literal["pdf", "docx", "txt", "image"]


def detect_file_type(filename: str, content: bytes) -> SupportedDocType:
    """Identify supported document types using magic bytes first, then extension."""
    ext = Path(filename or "").suffix.lower()

    if content.startswith(b"%PDF-"):
        return "pdf"

    # PNG, JPEG, WEBP, BMP, TIFF, GIF
    if (
        content.startswith(b"\x89PNG\r\n\x1a\n")
        or content.startswith(b"\xff\xd8\xff")
        or (content.startswith(b"RIFF") and b"WEBP" in content[:16])
        or content.startswith(b"BM")
        or content.startswith((b"II*\x00", b"MM\x00*"))
    ):
        return "image"

    # DOCX is a ZIP container containing word/document.xml
    if content.startswith(b"PK\x03\x04") and (ext == ".docx" or b"word/document.xml" in content[:8192]):
        return "docx"

    if ext == ".pdf":
        return "pdf"
    if ext == ".docx":
        return "docx"
    if ext in {".png", ".jpg", ".jpeg", ".webp", ".bmp", ".tiff", ".tif"}:
        return "image"
    if ext in {".txt", ".md", ".csv", ".log", ".json", ".env"}:
        return "txt"

    # Fallback heuristic for plain UTF-8/ASCII text uploads
    sample = content[:4096]
    if b"\x00" not in sample:
        return "txt"

    raise ValueError(f"Unsupported file format: {filename or 'unknown'}")
