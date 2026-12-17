"""Privacy Shield genuine redaction endpoints (/api/redact)."""

from __future__ import annotations

import json
from pathlib import Path

from fastapi import APIRouter, File, Form, HTTPException, Response, UploadFile

from app.schemas.redact import RedactionRequestPayload
from app.services.redaction.docx_redactor import redact_docx
from app.services.redaction.img_redactor import redact_image
from app.services.redaction.pdf_redactor import redact_pdf
from app.services.redaction.txt_redactor import redact_txt
from app.services.storage.sqlite_repo import SafeSummaryRepository
from app.utils.file_validation import validate_upload_file
from app.utils.logging_utils import get_logger
from app.utils.temp_storage import ephemeral_workdir, safe_temp_path

router = APIRouter(prefix="/api", tags=["redaction"])
logger = get_logger(__name__)


@router.post(
    "/redact",
    summary="Irreversibly redact selected sensitive entities from an uploaded document",
)
@router.post(
    "/shield/redact",
    include_in_schema=False,
)
async def redact_document(
    file: UploadFile = File(...),
    payload: str = Form(...),
) -> Response:
    """Apply true irreversible redaction in an ephemeral workspace and stream the protected document."""
    validated = await validate_upload_file(file)

    try:
        parsed_payload = RedactionRequestPayload.model_validate(json.loads(payload))
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Invalid redaction payload: {exc}") from exc

    stem = Path(validated.safe_display_name).stem or "document"
    suffix = Path(validated.safe_display_name).suffix

    with ephemeral_workdir() as tmpdir:
        temp_file = safe_temp_path(tmpdir, validated.temp_suffix)
        temp_file.write_bytes(validated.content)
        file_bytes = temp_file.read_bytes()

        if validated.doc_type == "pdf":
            protected_bytes = redact_pdf(
                file_bytes,
                targets=parsed_payload.targets,
                replacement_label=parsed_payload.replacement_label,
                strip_metadata=parsed_payload.strip_metadata,
                redact_qr_codes=parsed_payload.redact_qr_codes,
            )
            media_type = "application/pdf"
            out_name = f"{stem}_protected.pdf"
        elif validated.doc_type == "docx":
            protected_bytes = redact_docx(
                file_bytes,
                targets=parsed_payload.targets,
                replacement_label=parsed_payload.replacement_label,
                strip_metadata=parsed_payload.strip_metadata,
            )
            media_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            out_name = f"{stem}_protected.docx"
        elif validated.doc_type == "txt":
            protected_bytes = redact_txt(
                file_bytes,
                targets=parsed_payload.targets,
                replacement_label=parsed_payload.replacement_label,
            )
            media_type = "text/plain; charset=utf-8"
            out_name = f"{stem}_protected{suffix or '.txt'}"
        else:
            protected_bytes, media_type = redact_image(
                file_bytes,
                targets=parsed_payload.targets,
                strip_metadata=parsed_payload.strip_metadata,
                redact_qr_codes=parsed_payload.redact_qr_codes,
            )
            out_ext = ".png" if media_type == "image/png" else (suffix or ".png")
            out_name = f"{stem}_protected{out_ext}"

    if parsed_payload.scan_id:
        repo = SafeSummaryRepository()
        await repo.mark_protected(parsed_payload.scan_id)

    logger.info(
        "Shield redaction generated protected %s (%d target(s), metadata_stripped=%s)",
        validated.doc_type,
        len(parsed_payload.targets),
        parsed_payload.strip_metadata,
    )

    return Response(
        content=protected_bytes,
        media_type=media_type,
        headers={
            "Content-Disposition": f'attachment; filename="{out_name}"',
            "X-PrivacyX-Protected": "true",
            "X-PrivacyX-Output-Name": out_name,
        },
    )
