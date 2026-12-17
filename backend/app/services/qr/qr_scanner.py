"""Detect and decode QR codes in images and rendered PDF pages."""

from __future__ import annotations

from typing import List, Optional
import cv2
import numpy as np

from app.schemas.scan import QRFinding
from app.services.detection.engine import PrivacyDetectionEngine


def scan_qr_codes(
    image_bytes: bytes,
    detection_engine: PrivacyDetectionEngine,
    page: Optional[int] = None,
) -> List[QRFinding]:
    """Detect QR codes via OpenCV and scan their payloads for sensitive information."""
    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        return []

    detector = cv2.QRCodeDetector()
    findings: List[QRFinding] = []

    try:
        retval, decoded_info, points, _ = detector.detectAndDecodeMulti(img)
    except Exception:
        retval, decoded_info, points = False, [], None

    if retval and decoded_info:
        for idx, payload in enumerate(decoded_info):
            if not payload:
                continue
            bbox = _points_to_bbox(points[idx]) if points is not None and idx < len(points) else None
            findings.append(_build_finding(idx, payload, bbox, page, detection_engine))
    else:
        payload, pts, _ = detector.detectAndDecode(img)
        if payload:
            bbox = _points_to_bbox(pts[0]) if pts is not None and len(pts) > 0 else None
            findings.append(_build_finding(0, payload, bbox, page, detection_engine))

    return findings


def _points_to_bbox(pts: np.ndarray) -> Optional[List[float]]:
    if pts is None or len(pts) == 0:
        return None
    xs = [float(p[0]) for p in pts]
    ys = [float(p[1]) for p in pts]
    return [round(min(xs), 2), round(min(ys), 2), round(max(xs), 2), round(max(ys), 2)]


def _build_finding(
    index: int,
    payload: str,
    bbox: Optional[List[float]],
    page: Optional[int],
    detection_engine: PrivacyDetectionEngine,
) -> QRFinding:
    entities = detection_engine.detect(payload, source="qr")
    lower = payload.lower()
    sensitive_url_markers = ("token=", "key=", "secret=", "password=", "auth=", "session=")
    url_sensitive = any(marker in lower for marker in sensitive_url_markers)

    detected_types = sorted({e.entity_type for e in entities})
    if url_sensitive and "SENSITIVE_QUERY_PARAM" not in detected_types:
        detected_types.append("SENSITIVE_QUERY_PARAM")

    return QRFinding(
        index=index,
        payload=payload,
        contains_sensitive=bool(entities or url_sensitive),
        detected_types=detected_types,
        page=page,
        bbox=bbox,
    )
