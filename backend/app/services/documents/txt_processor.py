"""Plain-text document extraction."""

from __future__ import annotations

import chardet
from typing import List

from app.schemas.scan import DetectedEntity
from app.services.detection.engine import PrivacyDetectionEngine


def decode_text_bytes(raw_bytes: bytes) -> str:
    """Decode plain-text bytes safely using UTF-8 with chardet fallback."""
    try:
        return raw_bytes.decode("utf-8")
    except UnicodeDecodeError:
        guess = chardet.detect(raw_bytes)
        encoding = guess.get("encoding") or "latin-1"
        return raw_bytes.decode(encoding, errors="replace")


def process_txt(
    raw_bytes: bytes,
    detection_engine: PrivacyDetectionEngine,
) -> tuple[str, List[DetectedEntity]]:
    """Decode text file and run sensitive-entity detection."""
    text = decode_text_bytes(raw_bytes)
    entities = detection_engine.detect(text, source="text")
    return text, entities
