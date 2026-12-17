"""Schemas for safe scan summaries and settings."""

from __future__ import annotations

from typing import Dict, List
from pydantic import BaseModel


class SafeScanSummary(BaseModel):
    """Privacy-safe summary persisted to SQLite (never contains raw text or PII)."""

    scan_id: str
    created_at: str
    channel: str
    file_type: str
    safe_filename: str = "Protected Document"
    risk_score: int
    risk_level: str
    total_findings: int
    category_counts: Dict[str, int]
    ocr_used: bool
    metadata_risks: int
    qr_count: int
    protection_status: str = "scanned"


class AppSettingsPayload(BaseModel):
    """User-configurable non-sensitive application preferences."""

    default_rsa_bits: int = 2048
    strip_metadata_by_default: bool = True
    firewall_realtime_enabled: bool = True


class DashboardStatsResponse(BaseModel):
    """Aggregated non-sensitive statistics computed dynamically from SQLite summaries."""

    total_documents_scanned: int
    total_sensitive_detected: int
    documents_protected: int
    average_risk_score: int
    risk_distribution: Dict[str, int]
    recent_scans: List[SafeScanSummary]
