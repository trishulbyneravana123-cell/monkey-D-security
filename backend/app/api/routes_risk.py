"""Dedicated risk scoring endpoint (/api/risk/analyze)."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException

from app.schemas.scan import RiskAnalysis, RiskAnalyzeRequest
from app.services.detection.engine import get_detection_engine
from app.services.risk.scorer import calculate_risk
from app.utils.logging_utils import get_logger

router = APIRouter(prefix="/api/risk", tags=["risk"])
logger = get_logger(__name__)


@router.post(
    "/analyze",
    response_model=RiskAnalysis,
    summary="Calculate 0-100 privacy risk score from text or extracted findings",
)
async def analyze_risk(payload: RiskAnalyzeRequest) -> RiskAnalysis:
    """Compute an explainable privacy risk score from raw text or pre-detected entities/metadata/QR."""
    entities = list(payload.entities)
    if payload.text is not None:
        if not payload.text.strip() and not entities and not payload.metadata and not payload.qr_findings:
            return calculate_risk([])
        engine = get_detection_engine()
        entities = engine.detect(payload.text, source="text")
    elif not entities and not payload.metadata and not payload.qr_findings:
        raise HTTPException(
            status_code=400,
            detail="Provide either 'text' or detected 'entities'/'metadata'/'qr_findings' to analyze risk.",
        )

    result = calculate_risk(
        entities=entities,
        metadata=payload.metadata,
        qr_findings=payload.qr_findings,
    )
    logger.info("Risk analysis calculated (score=%d, level=%s)", result.score, result.level)
    return result
