"""True raster image redaction by overwriting pixel data and stripping EXIF metadata."""

from __future__ import annotations

import io
from typing import List

import cv2
import numpy as np
from PIL import Image

from app.schemas.redact import RedactionTarget
from app.services.detection.engine import get_detection_engine
from app.services.ocr.ocr_service import extract_text_with_boxes, map_span_to_boxes
from app.services.qr.qr_scanner import scan_qr_codes
from app.utils.error_handlers import PrivacyXError


def redact_image(
    image_bytes: bytes,
    targets: List[RedactionTarget],
    strip_metadata: bool = True,
    redact_qr_codes: bool = False,
) -> tuple[bytes, str]:
    """Overwrite targeted bounding-box pixels with opaque black and optionally strip EXIF."""
    try:
        with Image.open(io.BytesIO(image_bytes)) as pil_orig:
            orig_format = (pil_orig.format or "PNG").upper()
            orig_exif = pil_orig.info.get("exif")
    except Exception as exc:
        raise PrivacyXError(
            422,
            "CORRUPTED_FILE",
            "The uploaded image file is corrupted or unreadable.",
        ) from exc

    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise PrivacyXError(
            422,
            "CORRUPTED_FILE",
            "The uploaded image file is corrupted or cannot be decoded.",
        )

    h, w = img.shape[:2]

    def _blackout(bbox: List[float], pad: int = 3) -> None:
        x0 = max(0, int(np.floor(bbox[0])) - pad)
        y0 = max(0, int(np.floor(bbox[1])) - pad)
        x1 = min(w, int(np.ceil(bbox[2])) + pad)
        y1 = min(h, int(np.ceil(bbox[3])) + pad)
        if x1 > x0 and y1 > y0:
            cv2.rectangle(img, (x0, y0), (x1, y1), (0, 0, 0), thickness=-1)

    ocr_cache = None
    for target in targets:
        if target.bbox and len(target.bbox) == 4:
            _blackout(target.bbox, pad=3)
        elif target.text_value.strip():
            # Fallback OCR lookup if a caller invokes /api/redact without supplying bbox
            if ocr_cache is None:
                ocr_cache = extract_text_with_boxes(image_bytes)
            needle = target.text_value.strip()
            search_from = 0
            while ocr_cache.text:
                idx = ocr_cache.text.find(needle, search_from)
                if idx == -1:
                    break
                box = map_span_to_boxes(idx, idx + len(needle), ocr_cache.word_boxes)
                if box:
                    _blackout(box, pad=3)
                search_from = idx + len(needle)

    if redact_qr_codes:
        engine = get_detection_engine()
        for q in scan_qr_codes(image_bytes, engine):
            if q.bbox and len(q.bbox) == 4:
                _blackout(q.bbox, pad=5)

    rgb = cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    out_img = Image.fromarray(rgb)
    out_buf = io.BytesIO()

    save_format = orig_format if orig_format in {"PNG", "JPEG", "WEBP", "BMP", "TIFF"} else "PNG"
    save_kwargs = {}
    if not strip_metadata and orig_exif and save_format in {"JPEG", "WEBP", "TIFF"}:
        save_kwargs["exif"] = orig_exif

    out_img.save(out_buf, format=save_format, **save_kwargs)
    mime_map = {
        "PNG": "image/png",
        "JPEG": "image/jpeg",
        "WEBP": "image/webp",
        "BMP": "image/bmp",
        "TIFF": "image/tiff",
    }
    return out_buf.getvalue(), mime_map.get(save_format, "image/png")
