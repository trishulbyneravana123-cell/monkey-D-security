"""Safe scan summary history (/api/scan/history) and settings routes."""

from __future__ import annotations

from typing import List

from fastapi import APIRouter, HTTPException

from app.schemas.history import AppSettingsPayload, SafeScanSummary
from app.services.storage.sqlite_repo import SafeSummaryRepository

router = APIRouter(prefix="/api", tags=["history"])


@router.get(
    "/scan/history",
    response_model=List[SafeScanSummary],
    summary="List privacy-safe scan summaries (no raw PII)",
)
@router.get(
    "/history",
    response_model=List[SafeScanSummary],
    include_in_schema=False,
)
async def list_history(limit: int = 30) -> List[SafeScanSummary]:
    """Return privacy-safe scan summaries (counts, safe filenames, and scores only)."""
    repo = SafeSummaryRepository()
    return await repo.list_summaries(limit=max(1, min(limit, 100)))


@router.delete(
    "/scan/history/{scan_id}",
    summary="Delete a scan summary record",
)
@router.delete(
    "/history/{scan_id}",
    include_in_schema=False,
)
async def delete_history_item(scan_id: str) -> dict:
    """Delete a safe summary record by scan_id."""
    repo = SafeSummaryRepository()
    deleted = await repo.delete_summary(scan_id)
    if not deleted:
        raise HTTPException(status_code=404, detail="Scan summary not found.")
    return {"deleted": True, "scan_id": scan_id}


@router.get("/settings", response_model=AppSettingsPayload, summary="Get local security settings")
async def get_settings() -> AppSettingsPayload:
    """Retrieve application preferences."""
    repo = SafeSummaryRepository()
    return await repo.get_settings()


@router.put("/settings", response_model=AppSettingsPayload, summary="Update local security settings")
async def update_settings(payload: AppSettingsPayload) -> AppSettingsPayload:
    """Update non-sensitive application preferences."""
    repo = SafeSummaryRepository()
    return await repo.update_settings(payload)
