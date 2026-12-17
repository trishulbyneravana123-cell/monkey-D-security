"""Inspect PDF, DOCX, and Image metadata for privacy leaks and distinguish absent vs unavailable."""

from __future__ import annotations

import io
from typing import List, Tuple

import pymupdf
from docx import Document
from PIL import ExifTags, Image

from app.schemas.scan import MetadataField, MetadataStatus

_RISKY_KEYS = {
    "author",
    "creator",
    "producer",
    "last_modified_by",
    "gpsinfo",
    "make",
    "model",
    "software",
    "hostcomputer",
    "artist",
    "copyright",
}


def _evaluate_field(key: str, value: str) -> MetadataField:
    norm = key.strip().lower().replace(" ", "_")
    risk_flag = False
    reason = None

    if "gps" in norm:
        risk_flag = True
        reason = "Exposes physical GPS geolocation coordinates."
    elif norm in _RISKY_KEYS and value.strip():
        risk_flag = True
        reason = "May expose author identity, organization, or originating device/software."

    return MetadataField(key=key, value=value[:240], risk_flag=risk_flag, reason=reason)


def inspect_pdf_metadata_with_status(
    pdf_bytes: bytes,
) -> Tuple[List[MetadataField], MetadataStatus, str]:
    """Extract PDF Info metadata and return (fields, status, note)."""
    fields: List[MetadataField] = []
    try:
        with pymupdf.open(stream=pdf_bytes, filetype="pdf") as doc:
            meta = doc.metadata or {}
            for k, v in meta.items():
                if k in {"format", "encryption"}:
                    continue
                if v:
                    fields.append(_evaluate_field(str(k), str(v)))
    except Exception:
        return [], "unavailable", "PDF metadata could not be read from this file."

    if fields:
        return fields, "present", f"Extracted {len(fields)} PDF metadata field(s)."
    return [], "absent", "No PDF Info metadata fields are present in this document."


def inspect_docx_metadata_with_status(
    docx_bytes: bytes,
) -> Tuple[List[MetadataField], MetadataStatus, str]:
    """Extract DOCX core properties and return (fields, status, note)."""
    fields: List[MetadataField] = []
    try:
        doc = Document(io.BytesIO(docx_bytes))
        props = doc.core_properties
        candidates = {
            "author": props.author,
            "last_modified_by": props.last_modified_by,
            "title": props.title,
            "subject": props.subject,
            "comments": props.comments,
            "created": props.created.isoformat() if props.created else "",
            "modified": props.modified.isoformat() if props.modified else "",
        }
        for k, v in candidates.items():
            if v:
                fields.append(_evaluate_field(k, str(v)))
    except Exception:
        return [], "unavailable", "DOCX core properties could not be parsed."

    if fields:
        return fields, "present", f"Extracted {len(fields)} DOCX core metadata property field(s)."
    return [], "absent", "No DOCX core metadata properties are present in this document."


def inspect_image_metadata_with_status(
    image_bytes: bytes,
) -> Tuple[List[MetadataField], MetadataStatus, str]:
    """Extract EXIF metadata from images (including GPS) and return (fields, status, note)."""
    fields: List[MetadataField] = []
    try:
        with Image.open(io.BytesIO(image_bytes)) as img:
            fmt = (img.format or "").upper()
            exif = img.getexif()
            if not exif:
                return (
                    [],
                    "absent",
                    f"No EXIF metadata is present in this {fmt or 'image'} file.",
                )
            for tag_id, val in exif.items():
                tag_name = ExifTags.TAGS.get(tag_id, f"Tag_{tag_id}")
                if tag_name == "GPSInfo":
                    fields.append(
                        MetadataField(
                            key="GPSInfo",
                            value="[GPS coordinates present]",
                            risk_flag=True,
                            reason="Exposes physical capture location.",
                        )
                    )
                elif val is not None:
                    fields.append(_evaluate_field(str(tag_name), str(val)))
    except Exception:
        return [], "unavailable", "Image EXIF metadata is unavailable or unreadable."

    if fields:
        return fields, "present", f"Extracted {len(fields)} image EXIF metadata field(s)."
    return [], "absent", "No image EXIF metadata fields are present."


def inspect_pdf_metadata(pdf_bytes: bytes) -> List[MetadataField]:
    return inspect_pdf_metadata_with_status(pdf_bytes)[0]


def inspect_docx_metadata(docx_bytes: bytes) -> List[MetadataField]:
    return inspect_docx_metadata_with_status(docx_bytes)[0]


def inspect_image_metadata(image_bytes: bytes) -> List[MetadataField]:
    return inspect_image_metadata_with_status(image_bytes)[0]
