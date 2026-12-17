"""DOCX text extraction across paragraphs, tables, headers, and footers with location tracking."""

from __future__ import annotations

import io
from typing import List, Tuple
from docx import Document

from app.schemas.scan import DetectedEntity
from app.services.detection.engine import PrivacyDetectionEngine
from app.utils.error_handlers import PrivacyXError


def extract_docx_segments(docx_bytes: bytes) -> Tuple[str, List[Tuple[int, int, str]]]:
    """Collect text segments from headers, footers, paragraphs, and tables with character offsets."""
    try:
        doc = Document(io.BytesIO(docx_bytes))
    except Exception as exc:
        raise PrivacyXError(
            422,
            "CORRUPTED_FILE",
            "The uploaded DOCX file is corrupted or cannot be parsed.",
        ) from exc

    segments: List[Tuple[str, str]] = []

    for s_idx, section in enumerate(doc.sections, start=1):
        for h_idx, hdr_para in enumerate(section.header.paragraphs, start=1):
            if hdr_para.text.strip():
                segments.append((hdr_para.text, f"Section {s_idx} Header (line {h_idx})"))
        for f_idx, ftr_para in enumerate(section.footer.paragraphs, start=1):
            if ftr_para.text.strip():
                segments.append((ftr_para.text, f"Section {s_idx} Footer (line {f_idx})"))

    for p_idx, para in enumerate(doc.paragraphs, start=1):
        if para.text.strip():
            segments.append((para.text, f"Paragraph {p_idx}"))

    for t_idx, table in enumerate(doc.tables, start=1):
        for r_idx, row in enumerate(table.rows, start=1):
            for c_idx, cell in enumerate(row.cells, start=1):
                cell_text = cell.text.strip()
                if cell_text:
                    segments.append((cell_text, f"Table {t_idx}, Row {r_idx}, Col {c_idx}"))

    parts: List[str] = []
    span_locations: List[Tuple[int, int, str]] = []
    cursor = 0
    for text_val, loc_label in segments:
        if parts:
            parts.append("\n")
            cursor += 1
        start = cursor
        parts.append(text_val)
        cursor += len(text_val)
        span_locations.append((start, cursor, loc_label))

    return "".join(parts), span_locations


def extract_docx_text(docx_bytes: bytes) -> str:
    """Collect readable text from paragraphs, tables, headers, and footers."""
    text, _ = extract_docx_segments(docx_bytes)
    return text


def _lookup_location(start: int, end: int, span_locations: List[Tuple[int, int, str]]) -> str | None:
    for s_start, s_end, label in span_locations:
        if not (end <= s_start or start >= s_end):
            return label
    return None


def process_docx(
    docx_bytes: bytes,
    detection_engine: PrivacyDetectionEngine,
) -> tuple[str, List[DetectedEntity]]:
    """Extract text from DOCX and detect sensitive entities with structural location labels."""
    text, span_locations = extract_docx_segments(docx_bytes)
    entities = detection_engine.detect(text, source="text")
    for ent in entities:
        ent.location_label = _lookup_location(ent.start, ent.end, span_locations)
    return text, entities
