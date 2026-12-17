"""Dedicated metadata inspection endpoint (/api/metadata)."""

from __future__ import annotations

from fastapi import APIRouter, File, UploadFile

from app.schemas.scan import MetadataField, MetadataInspectResponse, MetadataStatus
from app.services.metadata.inspector import (
    inspect_docx_metadata_with_status,
    inspect_image_metadata_with_status,
    inspect_pdf_metadata_with_status,
)
from app.utils.file_validation import validate_upload_file
from app.utils.logging_utils import get_logger
from app.utils.temp_storage import ephemeral_workdir, safe_temp_path

router = APIRouter(prefix="/api", tags=["metadata"])
logger = get_logger(__name__)


@router.post(
    "/metadata",
    response_model=MetadataInspectResponse,
    summary="Inspect embedded metadata for privacy risks (PDF, DOCX, Image, TXT)",
)
async def inspect_metadata_route(file: UploadFile = File(...)) -> MetadataInspectResponse:
    """Extract metadata fields from an uploaded document inside an ephemeral temp directory."""
    validated = await validate_upload_file(file)
    fields: list[MetadataField] = []
    status: MetadataStatus = "unavailable"
    status_note = "Plain-text files do not support structured embedded metadata."

    with ephemeral_workdir() as tmpdir:
        temp_file = safe_temp_path(tmpdir, validated.temp_suffix)
        temp_file.write_bytes(validated.content)
        file_bytes = temp_file.read_bytes()

        if validated.doc_type == "pdf":
            fields, status, status_note = inspect_pdf_metadata_with_status(file_bytes)
        elif validated.doc_type == "docx":
            fields, status, status_note = inspect_docx_metadata_with_status(file_bytes)
        elif validated.doc_type == "image":
            fields, status, status_note = inspect_image_metadata_with_status(file_bytes)

    risky_count = sum(1 for f in fields if f.risk_flag)
    note = (
        "Plain-text files do not carry structured document metadata."
        if validated.doc_type == "txt"
        else "Encryption alone does not strip embedded metadata; use Privacy Shield metadata stripping before encrypting."
    )

    logger.info(
        "Metadata inspection completed (type=%s, status=%s, fields=%d, risky=%d)",
        validated.doc_type,
        status,
        len(fields),
        risky_count,
    )

    return MetadataInspectResponse(
        file_name=validated.safe_display_name,
        file_type=validated.doc_type,
        file_size_bytes=len(validated.content),
        metadata=fields,
        metadata_status=status,
        metadata_status_note=status_note,
        risky_field_count=risky_count,
        note=note,
    )
