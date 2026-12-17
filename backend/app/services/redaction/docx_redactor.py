"""True DOCX redaction across split XML runs, tables, headers, and footers."""

from __future__ import annotations

import io
from typing import List
from docx import Document

from app.schemas.redact import RedactionTarget
from app.utils.error_handlers import PrivacyXError


def _replace_in_paragraph(paragraph, needle: str, replacement: str) -> None:
    if not needle or needle == replacement:
        return
    runs = paragraph.runs
    if not runs:
        return

    search_from = 0
    while True:
        full_text = "".join(r.text for r in runs)
        idx = full_text.find(needle, search_from)
        if idx == -1:
            break

        m_start = idx
        m_end = idx + len(needle)
        pos = 0
        placed_replacement = False

        for r in runs:
            r_len = len(r.text)
            r_start = pos
            r_end = pos + r_len
            pos = r_end

            if r_end <= m_start or r_start >= m_end:
                continue

            local_start = max(m_start, r_start) - r_start
            local_end = min(m_end, r_end) - r_start

            prefix = r.text[:local_start]
            suffix = r.text[local_end:]
            if not placed_replacement:
                r.text = prefix + replacement + suffix
                placed_replacement = True
            else:
                r.text = prefix + suffix

        search_from = m_start + len(replacement)


def _iter_all_paragraphs(doc: Document):
    for p in doc.paragraphs:
        yield p
    for table in doc.tables:
        for row in table.rows:
            for cell in row.cells:
                for p in cell.paragraphs:
                    yield p
    for section in doc.sections:
        for p in section.header.paragraphs:
            yield p
        for p in section.footer.paragraphs:
            yield p


def redact_docx(
    docx_bytes: bytes,
    targets: List[RedactionTarget],
    replacement_label: str = "[REDACTED]",
    strip_metadata: bool = True,
) -> bytes:
    """Replace targeted sensitive values directly in DOCX XML runs and optionally strip metadata."""
    try:
        doc = Document(io.BytesIO(docx_bytes))
    except Exception as exc:
        raise PrivacyXError(
            422,
            "CORRUPTED_FILE",
            "The uploaded DOCX file is corrupted or cannot be opened for redaction.",
        ) from exc
    ordered_targets = sorted(targets, key=lambda t: len(t.text_value), reverse=True)

    for para in _iter_all_paragraphs(doc):
        for target in ordered_targets:
            _replace_in_paragraph(para, target.text_value, replacement_label)

    if strip_metadata:
        props = doc.core_properties
        for attr in (
            "author",
            "last_modified_by",
            "title",
            "subject",
            "keywords",
            "comments",
            "category",
        ):
            try:
                setattr(props, attr, "")
            except Exception:
                pass

    out = io.BytesIO()
    doc.save(out)
    return out.getvalue()
