"""Optical Character Recognition with word-level bounding boxes."""

from __future__ import annotations

from dataclasses import dataclass
from typing import List, Optional, Tuple

import cv2
import numpy as np
import pytesseract
from PIL import Image

from app.config import settings
from app.utils.error_handlers import PrivacyXError
from app.utils.logging_utils import get_logger

logger = get_logger(__name__)


@dataclass
class OcrWordBox:
    """Single recognized word with text offset and pixel bounding box."""

    text: str
    start: int
    end: int
    bbox: List[float]  # [x0, y0, x1, y1] in image pixel coordinates


@dataclass
class OcrResult:
    """Extracted text and word-level bounding boxes from an image."""

    text: str
    word_boxes: List[OcrWordBox]
    available: bool = True
    error: Optional[str] = None
    image_width: int = 0
    image_height: int = 0


def is_tesseract_available() -> bool:
    """Return True if a usable tesseract binary can be resolved."""
    cmd = settings.resolve_tesseract_cmd()
    if cmd:
        pytesseract.pytesseract.tesseract_cmd = cmd
        return True
    return False


def _preprocess_for_ocr(image_bgr: np.ndarray) -> Tuple[np.ndarray, float]:
    """Convert image to clean grayscale and upscale small images for higher OCR accuracy."""
    gray = cv2.cvtColor(image_bgr, cv2.COLOR_BGR2GRAY)
    h, w = gray.shape[:2]
    scale = 1.0
    if max(h, w) < 1200:
        scale = 2.0
        gray = cv2.resize(gray, (int(w * scale), int(h * scale)), interpolation=cv2.INTER_CUBIC)
    denoised = cv2.medianBlur(gray, 3)
    return denoised, scale


def extract_text_with_boxes(image_bytes: bytes) -> OcrResult:
    """Run Tesseract OCR on raw image bytes and return extracted text + original-pixel boxes."""
    cmd = settings.resolve_tesseract_cmd()
    if not cmd:
        return OcrResult(
            text="",
            word_boxes=[],
            available=False,
            error="Tesseract OCR binary not found on this machine.",
        )

    pytesseract.pytesseract.tesseract_cmd = cmd

    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    image_bgr = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if image_bgr is None:
        raise PrivacyXError(
            422,
            "CORRUPTED_FILE",
            "The uploaded image file is corrupted or cannot be decoded.",
        )

    orig_h, orig_w = image_bgr.shape[:2]
    processed, scale = _preprocess_for_ocr(image_bgr)
    pil_img = Image.fromarray(processed)

    data = pytesseract.image_to_data(pil_img, output_type=pytesseract.Output.DICT)
    parts: List[str] = []
    word_boxes: List[OcrWordBox] = []
    cursor = 0

    n = len(data.get("text", []))
    last_line_key: Optional[Tuple[int, int, int]] = None

    for i in range(n):
        raw_word = (data["text"][i] or "").strip()
        if not raw_word:
            continue

        line_key = (
            int(data["block_num"][i]),
            int(data["par_num"][i]),
            int(data["line_num"][i]),
        )
        if parts:
            sep = "\n" if last_line_key is not None and line_key != last_line_key else " "
            parts.append(sep)
            cursor += len(sep)

        start = cursor
        parts.append(raw_word)
        cursor += len(raw_word)
        end = cursor
        last_line_key = line_key

        x = float(data["left"][i]) / scale
        y = float(data["top"][i]) / scale
        w = float(data["width"][i]) / scale
        h = float(data["height"][i]) / scale
        word_boxes.append(
            OcrWordBox(text=raw_word, start=start, end=end, bbox=[x, y, x + w, y + h])
        )

    return OcrResult(
        text="".join(parts),
        word_boxes=word_boxes,
        available=True,
        image_width=orig_w,
        image_height=orig_h,
    )


def map_span_to_boxes(
    span_start: int,
    span_end: int,
    word_boxes: List[OcrWordBox],
) -> Optional[List[float]]:
    """Compute a merged bounding box [x0, y0, x1, y1] covering all OCR words overlapping [span_start, span_end)."""
    matching = [
        wb.bbox
        for wb in word_boxes
        if not (wb.end <= span_start or wb.start >= span_end)
    ]
    if not matching:
        return None
    x0 = min(b[0] for b in matching)
    y0 = min(b[1] for b in matching)
    x1 = max(b[2] for b in matching)
    y1 = max(b[3] for b in matching)
    return [round(x0, 2), round(y0, 2), round(x1, 2), round(y1, 2)]
