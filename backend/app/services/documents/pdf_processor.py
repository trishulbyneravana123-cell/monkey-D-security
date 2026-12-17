"""PDF text, bounding-box, OCR fallback, and QR extraction using PyMuPDF."""

from __future__ import annotations

from dataclasses import dataclass
from typing import List

import pymupdf

from app.schemas.scan import DetectedEntity, QRFinding
from app.services.detection.engine import PrivacyDetectionEngine
from app.services.ocr.ocr_service import extract_text_with_boxes, map_span_to_boxes
from app.services.qr.qr_scanner import scan_qr_codes
from app.utils.error_handlers import PrivacyXError


@dataclass
class PdfExtractionResult:
    extracted_text: str
    page_count: int
    ocr_used: bool
    entities: List[DetectedEntity]
    qr_findings: List[QRFinding]


def _find_word_bbox_for_span(
    page: pymupdf.Page,
    page_text: str,
    local_start: int,
    local_end: int,
) -> List[float] | None:
    """Locate the PDF point bounding box for a substring on a page."""
    snippet = page_text[local_start:local_end].strip()
    if not snippet:
        return None
    rects = page.search_for(snippet)
    if not rects:
        first_line = snippet.splitlines()[0].strip()
        if first_line:
            rects = page.search_for(first_line)
    if not rects:
        return None
    x0 = min(r.x0 for r in rects)
    y0 = min(r.y0 for r in rects)
    x1 = max(r.x1 for r in rects)
    y1 = max(r.y1 for r in rects)
    return [round(x0, 2), round(y0, 2), round(x1, 2), round(y1, 2)]


def process_pdf(
    pdf_bytes: bytes,
    detection_engine: PrivacyDetectionEngine,
) -> PdfExtractionResult:
    """Extract text, run OCR on scanned pages, scan QR codes, and detect sensitive entities."""
    all_text_parts: List[str] = []
    all_entities: List[DetectedEntity] = []
    all_qr: List[QRFinding] = []
    ocr_used = False
    global_offset = 0

    try:
        doc = pymupdf.open(stream=pdf_bytes, filetype="pdf")
    except Exception as exc:
        raise PrivacyXError(
            422,
            "CORRUPTED_FILE",
            "The uploaded PDF file is corrupted, encrypted, or unreadable.",
        ) from exc

    with doc:
        page_count = len(doc)
        if page_count == 0:
            raise PrivacyXError(422, "CORRUPTED_FILE", "The uploaded PDF contains zero pages.")

        for page_index in range(page_count):
            page = doc[page_index]
            page_num = page_index + 1
            page_text = page.get_text("text") or ""

            has_images = len(page.get_images(full=False)) > 0
            needs_ocr = len(page_text.strip()) < 25

            rendered_png: bytes | None = None
            dpi = 180
            scale_to_pdf = 72.0 / dpi
            if needs_ocr or has_images:
                pix = page.get_pixmap(dpi=dpi)
                rendered_png = pix.tobytes("png")

            if rendered_png:
                qr_hits = scan_qr_codes(rendered_png, detection_engine, page=page_num)
                for q in qr_hits:
                    if q.bbox:
                        q.bbox = [round(coord * scale_to_pdf, 2) for coord in q.bbox]
                all_qr.extend(qr_hits)

            page_source = "text"
            ocr_word_boxes = []
            if needs_ocr and rendered_png:
                ocr_res = extract_text_with_boxes(rendered_png)
                if ocr_res.text.strip():
                    page_text = ocr_res.text
                    ocr_word_boxes = ocr_res.word_boxes
                    ocr_used = True
                    page_source = "ocr"

            sep = f"\n\n--- Page {page_num} ---\n" if all_text_parts else ""
            all_text_parts.append(sep + page_text)
            page_global_start = global_offset + len(sep)
            global_offset += len(sep) + len(page_text)

            page_entities = detection_engine.detect(page_text, source=page_source)
            for ent in page_entities:
                local_start, local_end = ent.start, ent.end
                ent.start = page_global_start + local_start
                ent.end = page_global_start + local_end
                ent.page = page_num
                ent.location_label = (
                    f"Page {page_num} (OCR)" if page_source == "ocr" else f"Page {page_num}"
                )
                if page_source == "ocr" and ocr_word_boxes:
                    px_box = map_span_to_boxes(local_start, local_end, ocr_word_boxes)
                    if px_box:
                        ent.bbox = [round(coord * scale_to_pdf, 2) for coord in px_box]
                else:
                    ent.bbox = _find_word_bbox_for_span(page, page_text, local_start, local_end)
                all_entities.append(ent)

    for idx, ent in enumerate(all_entities):
        ent.id = f"ent_{idx}"

    return PdfExtractionResult(
        extracted_text="".join(all_text_parts),
        page_count=page_count,
        ocr_used=ocr_used,
        entities=all_entities,
        qr_findings=all_qr,
    )
