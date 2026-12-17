"""Schemas for Firewall text scanning and X-Ray document scanning."""

from __future__ import annotations

from typing import Dict, List, Literal, Optional
from pydantic import BaseModel, Field


SeverityLevel = Literal["CRITICAL", "HIGH", "MEDIUM", "LOW"]
RiskLevel = Literal["LOW", "MODERATE", "HIGH", "CRITICAL"]
SourceChannel = Literal["text", "ocr", "qr", "metadata"]
DetectionMethod = Literal["pattern", "contextual", "nlp_ner"]


class FirewallScanRequest(BaseModel):
    """Input text sent to the AI Privacy Firewall."""

    text: str = Field(..., max_length=250_000)
    context_label: Optional[str] = Field(default="web-composer", max_length=64)


class DetectedEntity(BaseModel):
    """A single detected sensitive entity with optional location metadata."""

    id: str
    entity_type: str
    category: str
    severity: SeverityLevel
    confidence: float = Field(..., ge=0.0, le=1.0)
    start: int = Field(..., ge=0)
    end: int = Field(..., ge=0)
    masked_preview: str
    detected_value: str
    text_value: str
    explanation: str = ""
    detection_method: DetectionMethod = "pattern"
    source: SourceChannel = "text"
    page: Optional[int] = None
    bbox: Optional[List[float]] = None
    location_label: Optional[str] = None
    context_reason: Optional[str] = None


class RiskFactor(BaseModel):
    """Explanation item describing why the risk score was assigned."""

    title: str
    impact: int
    description: str


class RiskAnalysis(BaseModel):
    """0-100 privacy risk evaluation."""

    score: int = Field(..., ge=0, le=100)
    level: RiskLevel
    summary: str
    factors: List[RiskFactor] = Field(default_factory=list)
    recommendations: List[str] = Field(default_factory=list)
    category_counts: Dict[str, int] = Field(default_factory=dict)


class MetadataField(BaseModel):
    """Document metadata entry with privacy risk flag."""

    key: str
    value: str
    risk_flag: bool = False
    reason: Optional[str] = None


class QRFinding(BaseModel):
    """Decoded QR code summary and sensitivity check."""

    index: int
    payload: str
    contains_sensitive: bool = False
    detected_types: List[str] = Field(default_factory=list)
    page: Optional[int] = None
    bbox: Optional[List[float]] = None


class FirewallScanResponse(BaseModel):
    """Response from /api/firewall/scan-text."""

    entities: List[DetectedEntity]
    risk: RiskAnalysis
    sanitized_text: str


MetadataStatus = Literal["present", "absent", "unavailable"]


class XRayScanResponse(BaseModel):
    """Response from /api/scan."""

    scan_id: str
    file_type: Literal["pdf", "docx", "txt", "image"]
    file_name: str
    file_size_bytes: int
    page_count: int
    ocr_used: bool
    extracted_text: str
    entities: List[DetectedEntity]
    metadata: List[MetadataField]
    metadata_status: MetadataStatus = "absent"
    metadata_status_note: str = ""
    qr_findings: List[QRFinding]
    image_dimensions: Optional[List[int]] = None
    risk: RiskAnalysis


class MetadataInspectResponse(BaseModel):
    """Response from /api/metadata."""

    file_name: str
    file_type: Literal["pdf", "docx", "txt", "image"]
    file_size_bytes: int
    metadata: List[MetadataField]
    metadata_status: MetadataStatus = "absent"
    metadata_status_note: str = ""
    risky_field_count: int
    note: str


class RiskAnalyzeRequest(BaseModel):
    """Analyze risk either from raw text or pre-extracted entities/metadata/QR findings."""

    text: Optional[str] = Field(default=None, max_length=250_000)
    entities: List[DetectedEntity] = Field(default_factory=list)
    metadata: List[MetadataField] = Field(default_factory=list)
    qr_findings: List[QRFinding] = Field(default_factory=list)
