"""True PDF redaction using PyMuPDF content-stream & pixel removal."""

from __future__ import annotations

from typing import List
import pymupdf as fitz

from app.schemas.redact import RedactionTarget
from app.services.detection.engine import get_detection_engine
from app.services.qr.qr_scanner import scan_qr_codes
from app.utils.error_handlers import PrivacyXError


def redact_pdf(
    pdf_bytes: bytes,
    targets: List[RedactionTarget],
    replacement_label: str = "[REDACTED]",
    strip_metadata: bool = True,
    redact_qr_codes: bool = False,
) -> bytes:
    """Permanently remove targeted text/image pixels from a PDF and purge unused objects."""
    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
    except Exception as exc:
        raise PrivacyXError(
            422,
            "CORRUPTED_FILE",
            "The uploaded PDF file is corrupted or cannot be opened for redaction.",
        ) from exc

    with doc:
        page_count = len(doc)

        for target in targets:
            page_indices = (
                [target.page - 1]
                if target.page is not None and 1 <= target.page <= page_count
                else list(range(page_count))
            )
            for p_idx in page_indices:
                page = doc[p_idx]
                added = False
                if target.bbox and len(target.bbox) == 4 and target.page == p_idx + 1:
                    rect = fitz.Rect(target.bbox) + (-1, -1, 1, 1)
                    page.add_redact_annot(rect, fill=(0, 0, 0))
                    added = True

                # Always search native text layer too unless this was pure OCR without text layer
                if target.text_value.strip():
                    for rect in page.search_for(target.text_value):
                        page.add_redact_annot(rect, fill=(0, 0, 0))
                        added = True

                if not added and target.bbox and len(target.bbox) == 4:
                    page.add_redact_annot(fitz.Rect(target.bbox), fill=(0, 0, 0))

        if redact_qr_codes:
            engine = get_detection_engine()
            dpi = 180
            scale_to_pdf = 72.0 / dpi
            for p_idx in range(page_count):
                page = doc[p_idx]
                pix = page.get_pixmap(dpi=dpi)
                qr_hits = scan_qr_codes(pix.tobytes("png"), engine, page=p_idx + 1)
                for q in qr_hits:
                    if q.bbox and len(q.bbox) == 4:
                        rect = fitz.Rect([c * scale_to_pdf for c in q.bbox]) + (-3, -3, 3, 3)
                        page.add_redact_annot(rect, fill=(0, 0, 0))

        for p_idx in range(page_count):
            doc[p_idx].apply_redactions(images=fitz.PDF_REDACT_IMAGE_PIXELS)

        if strip_metadata:
            doc.set_metadata({})
            try:
                doc.del_xml_metadata()
            except Exception:
                pass

        return doc.tobytes(garbage=4, deflate=True, clean=True)
