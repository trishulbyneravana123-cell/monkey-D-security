"""True plain-text span redaction."""

from __future__ import annotations

from typing import List, Tuple
from app.schemas.redact import RedactionTarget
from app.services.documents.txt_processor import decode_text_bytes


def redact_txt(
    raw_bytes: bytes,
    targets: List[RedactionTarget],
    replacement_label: str = "[REDACTED]",
) -> bytes:
    """Irreversibly replace selected spans or occurrences in plain-text bytes."""
    text = decode_text_bytes(raw_bytes)
    spans: List[Tuple[int, int]] = []

    for target in targets:
        if (
            target.start is not None
            and target.end is not None
            and 0 <= target.start < target.end <= len(text)
            and text[target.start : target.end] == target.text_value
        ):
            spans.append((target.start, target.end))
        elif target.text_value:
            start = 0
            while True:
                idx = text.find(target.text_value, start)
                if idx == -1:
                    break
                spans.append((idx, idx + len(target.text_value)))
                start = idx + len(target.text_value)

    if not spans:
        return text.encode("utf-8")

    # Merge overlapping spans and replace in reverse order
    spans.sort()
    merged: List[Tuple[int, int]] = []
    for s, e in spans:
        if merged and s <= merged[-1][1]:
            merged[-1] = (merged[-1][0], max(merged[-1][1], e))
        else:
            merged.append((s, e))

    output = text
    for s, e in reversed(merged):
        output = output[:s] + replacement_label + output[e:]

    return output.encode("utf-8")
