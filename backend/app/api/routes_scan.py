"""Unified document scanning (/api/scan) and real-time text scanning (/api/scan/text) routes."""

from __future__ import annotations

import uuid
from fastapi import APIRouter, File, UploadFile

from app.schemas.history import SafeScanSummary
from app.schemas.scan import (
    FirewallScanRequest,
    FirewallScanResponse,
    MetadataField,
    QRFinding,
    XRayScanResponse,
)
from app.services.detection.engine import get_detection_engine
from app.services.documents.docx_processor import process_docx
from app.services.documents.pdf_processor import process_pdf
from app.services.documents.txt_processor import process_txt
from app.services.metadata.inspector import (
    inspect_docx_metadata_with_status,
    inspect_image_metadata_with_status,
    inspect_pdf_metadata_with_status,
)
from app.services.ocr.ocr_service import extract_text_with_boxes, map_span_to_boxes
from app.services.qr.qr_scanner import scan_qr_codes
from app.services.risk.scorer import calculate_risk
from app.services.storage.sqlite_repo import SafeSummaryRepository, utc_now_iso
from app.utils.file_validation import validate_upload_file
from app.utils.logging_utils import get_logger
from app.utils.temp_storage import ephemeral_workdir, safe_temp_path

router = APIRouter(prefix="/api", tags=["scan"])
logger = get_logger(__name__)


@router.post(
    "/scan/text",
    response_model=FirewallScanResponse,
    summary="Scan raw text for sensitive information (Privacy Firewall)",
)
@router.post(
    "/firewall/scan-text",
    response_model=FirewallScanResponse,
    include_in_schema=False,
)
async def scan_text(payload: FirewallScanRequest) -> FirewallScanResponse:
    """Analyze text locally before sharing and return detected entities, risk score, and sanitized text."""
    engine = get_detection_engine()
    entities = engine.detect(payload.text, source="text")
    risk = calculate_risk(entities)
    sanitized = engine.sanitize_text(payload.text, entities)

    logger.info(
        "Text scan completed (channel=%s, findings=%d, score=%d)",
        payload.context_label,
        len(entities),
        risk.score,
    )
    return FirewallScanResponse(entities=entities, risk=risk, sanitized_text=sanitized)


@router.post(
    "/scan",
    response_model=XRayScanResponse,
    summary="Scan an uploaded document (PDF, DOCX, TXT, Image) locally",
)
@router.post(
    "/xray/scan-file",
    response_model=XRayScanResponse,
    include_in_schema=False,
)
async def scan_document(file: UploadFile = File(...)) -> XRayScanResponse:
    """Validate and scan an uploaded document in an ephemeral workspace, returning findings and risk score."""
    validated = await validate_upload_file(file)
    engine = get_detection_engine()
    scan_id = f"px_{uuid.uuid4().hex[:12]}"

    metadata: list[MetadataField] = []
    metadata_status = "unavailable"
    metadata_status_note = "Plain-text files do not support structured embedded metadata."
    qr_findings: list[QRFinding] = []
    entities = []
    extracted_text = ""
    page_count = 1
    ocr_used = False
    image_dimensions = None

    with ephemeral_workdir() as tmpdir:
        temp_file = safe_temp_path(tmpdir, validated.temp_suffix)
        temp_file.write_bytes(validated.content)
        file_bytes = temp_file.read_bytes()

        if validated.doc_type == "pdf":
            pdf_res = process_pdf(file_bytes, engine)
            extracted_text = pdf_res.extracted_text
            page_count = pdf_res.page_count
            ocr_used = pdf_res.ocr_used
            entities = pdf_res.entities
            qr_findings = pdf_res.qr_findings
            metadata, metadata_status, metadata_status_note = inspect_pdf_metadata_with_status(file_bytes)

        elif validated.doc_type == "docx":
            extracted_text, entities = process_docx(file_bytes, engine)
            metadata, metadata_status, metadata_status_note = inspect_docx_metadata_with_status(file_bytes)

        elif validated.doc_type == "txt":
            extracted_text, entities = process_txt(file_bytes, engine)
            for ent in entities:
                ent.location_label = f"Offset {ent.start}–{ent.end}"

        elif validated.doc_type == "image":
            ocr_res = extract_text_with_boxes(file_bytes)
            extracted_text = ocr_res.text
            ocr_used = bool(ocr_res.available and ocr_res.text.strip())
            if ocr_res.image_width and ocr_res.image_height:
                image_dimensions = [ocr_res.image_width, ocr_res.image_height]
            entities = engine.detect(extracted_text, source="ocr")
            for ent in entities:
                ent.page = 1
                ent.bbox = map_span_to_boxes(ent.start, ent.end, ocr_res.word_boxes)
                ent.location_label = (
                    f"Image px [{int(ent.bbox[0])}, {int(ent.bbox[1])}, {int(ent.bbox[2])}, {int(ent.bbox[3])}]"
                    if ent.bbox
                    else "Image OCR"
                )
            qr_findings = scan_qr_codes(file_bytes, engine, page=1)
            metadata, metadata_status, metadata_status_note = inspect_image_metadata_with_status(file_bytes)

    risk = calculate_risk(entities, metadata=metadata, qr_findings=qr_findings)

    # Scrub any sensitive entities from the filename before persisting summary metadata
    name_hits = engine.detect(validated.safe_display_name, source="text")
    retained_name = (
        engine.sanitize_text(validated.safe_display_name, name_hits)
        if name_hits
        else validated.safe_display_name
    )[:80]

    repo = SafeSummaryRepository()
    await repo.save_summary(
        SafeScanSummary(
            scan_id=scan_id,
            created_at=utc_now_iso(),
            channel="xray",
            file_type=validated.doc_type,
            safe_filename=retained_name,
            risk_score=risk.score,
            risk_level=risk.level,
            total_findings=len(entities),
            category_counts=risk.category_counts,
            ocr_used=ocr_used,
            metadata_risks=sum(1 for m in metadata if m.risk_flag),
            qr_count=len(qr_findings),
            protection_status="scanned",
        )
    )

    logger.info(
        "Document scan %s finished (type=%s, findings=%d, score=%d)",
        scan_id,
        validated.doc_type,
        len(entities),
        risk.score,
    )

    return XRayScanResponse(
        scan_id=scan_id,
        file_type=validated.doc_type,
        file_name=validated.safe_display_name,
        file_size_bytes=len(validated.content),
        page_count=page_count,
        ocr_used=ocr_used,
        extracted_text=extracted_text,
        entities=entities,
        metadata=metadata,
        metadata_status=metadata_status,
        metadata_status_note=metadata_status_note,
        qr_findings=qr_findings,
        image_dimensions=image_dimensions,
        risk=risk,
    )
