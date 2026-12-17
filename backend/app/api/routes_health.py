"""Health and readiness routes."""

from __future__ import annotations

from fastapi import APIRouter

from app.config import settings
from app.services.detection.engine import get_detection_engine
from app.services.ocr.ocr_service import is_tesseract_available

router = APIRouter(prefix="/api", tags=["health"])


@router.get("/health")
async def health_check() -> dict:
    """Return service and engine readiness status."""
    engine = get_detection_engine()
    return {
        "status": "ok",
        "app": settings.app_name,
        "version": settings.app_version,
        "spacy_loaded": engine.spacy_loaded,
        "spacy_model": engine.spacy_model_name,
        "tesseract_available": is_tesseract_available(),
        "local_only": True,
    }
