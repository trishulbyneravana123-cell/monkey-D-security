"""Live dashboard statistics endpoint (/api/dashboard/stats)."""

from __future__ import annotations

from fastapi import APIRouter

from app.schemas.history import DashboardStatsResponse
from app.services.storage.sqlite_repo import SafeSummaryRepository

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


@router.get(
    "/stats",
    response_model=DashboardStatsResponse,
    summary="Aggregate privacy-safe statistics from local scan history",
)
async def get_dashboard_stats() -> DashboardStatsResponse:
    """Compute live dashboard totals, risk distribution, and recent scans without raw PII."""
    repo = SafeSummaryRepository()
    summaries = await repo.list_summaries(limit=100)

    total_docs = len(summaries)
    total_findings = sum(s.total_findings for s in summaries)
    docs_protected = sum(1 for s in summaries if s.protection_status == "protected")
    avg_risk = round(sum(s.risk_score for s in summaries) / total_docs) if total_docs else 0

    distribution = {"LOW": 0, "MODERATE": 0, "HIGH": 0, "CRITICAL": 0}
    for s in summaries:
        if s.risk_level in distribution:
            distribution[s.risk_level] += 1

    return DashboardStatsResponse(
        total_documents_scanned=total_docs,
        total_sensitive_detected=total_findings,
        documents_protected=docs_protected,
        average_risk_score=avg_risk,
        risk_distribution=distribution,
        recent_scans=summaries[:5],
    )
