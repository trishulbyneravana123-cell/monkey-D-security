"""Schemas for Privacy Shield redaction requests."""

from __future__ import annotations

from typing import List, Optional
from pydantic import BaseModel, Field


class RedactionTarget(BaseModel):
    """Instruction describing one sensitive item to redact irreversibly."""

    id: Optional[str] = None
    text_value: str = Field(..., min_length=1)
    entity_type: Optional[str] = None
    start: Optional[int] = None
    end: Optional[int] = None
    page: Optional[int] = None
    bbox: Optional[List[float]] = None
    source: str = "text"


class RedactionRequestPayload(BaseModel):
    """JSON payload parsed alongside the uploaded document during redaction."""

    scan_id: Optional[str] = None
    targets: List[RedactionTarget] = Field(default_factory=list)
    replacement_label: str = Field(default="[REDACTED]", max_length=32)
    strip_metadata: bool = True
    redact_qr_codes: bool = False
