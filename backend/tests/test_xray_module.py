"""Integration tests for Digital Privacy X-Ray (PDF, DOCX, TXT, PNG/JPG, OCR, Metadata, QR, Corrupted files)."""

from __future__ import annotations

import io
import pymupdf
import pytest
from docx import Document
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.main import app
from app.services.detection.engine import get_detection_engine
from app.services.qr.qr_scanner import _build_finding


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_xray_multipage_native_and_scanned_pdf(client):
    # 1. Multi-page native PDF with metadata
    doc = pymupdf.open()
    p1 = doc.new_page()
    p1.insert_text((72, 72), "Page one contact: alice.xray@example.com", fontsize=12)
    p2 = doc.new_page()
    p2.insert_text((72, 72), "Page two SSN: 123-45-6789", fontsize=12)
    doc.set_metadata({"author": "Fictional Author", "creator": "TestSuite"})
    native_bytes = doc.tobytes()
    doc.close()

    res = client.post(
        "/api/scan",
        files={"file": ("multipage.pdf", native_bytes, "application/pdf")},
    )
    assert res.status_code == 200
    data = res.json()
    assert data["file_type"] == "pdf"
    assert data["page_count"] == 2
    assert data["metadata_status"] == "present"
    assert any(m["risk_flag"] for m in data["metadata"])
    pages = {e["page"] for e in data["entities"]}
    assert {1, 2}.issubset(pages)
    assert all(e["location_label"] for e in data["entities"])

    # 2. Scanned image-only PDF (no native text stream -> triggers OCR fallback)
    img = Image.new("RGB", (780, 140), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((24, 50), "Email: scanned.pdf@example.com", fill=(0, 0, 0))
    img_buf = io.BytesIO()
    img.save(img_buf, format="PNG")

    scanned_doc = pymupdf.open()
    sp = scanned_doc.new_page(width=780, height=140)
    sp.insert_image(sp.rect, stream=img_buf.getvalue())
    scanned_doc.set_metadata({})
    scanned_bytes = scanned_doc.tobytes()
    scanned_doc.close()

    res_ocr = client.post(
        "/api/scan",
        files={"file": ("scanned.pdf", scanned_bytes, "application/pdf")},
    )
    assert res_ocr.status_code == 200
    ocr_data = res_ocr.json()
    assert ocr_data["ocr_used"] is True
    assert ocr_data["metadata_status"] == "absent"


def test_xray_docx_paragraphs_and_tables_locations(client):
    doc = Document()
    doc.add_paragraph("Employee email: bob.table@example.com")
    table = doc.add_table(rows=1, cols=2)
    table.cell(0, 0).text = "SSN"
    table.cell(0, 1).text = "123-45-6789"
    buf = io.BytesIO()
    doc.save(buf)

    res = client.post(
        "/api/scan",
        files={
            "file": (
                "hr_record.docx",
                buf.getvalue(),
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert res.status_code == 200
    body = res.json()
    assert body["file_type"] == "docx"
    locations = [e["location_label"] for e in body["entities"] if e["location_label"]]
    assert any("Paragraph" in loc for loc in locations)
    assert any("Table 1" in loc for loc in locations)


def test_xray_jpeg_exif_and_txt_unavailable_metadata(client):
    # JPEG with EXIF Artist metadata
    img = Image.new("RGB", (680, 140), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((24, 50), "Contact: jpg.user@example.com", fill=(0, 0, 0))
    exif = Image.Exif()
    exif[0x013B] = "Fictional Photographer"  # Artist tag
    jpg_buf = io.BytesIO()
    img.save(jpg_buf, format="JPEG", exif=exif)

    res_jpg = client.post(
        "/api/scan",
        files={"file": ("photo.jpg", jpg_buf.getvalue(), "image/jpeg")},
    )
    assert res_jpg.status_code == 200
    jpg_data = res_jpg.json()
    assert jpg_data["file_type"] == "image"
    assert jpg_data["image_dimensions"] == [680, 140]
    assert jpg_data["metadata_status"] == "present"
    assert any(m["key"] == "Artist" and m["risk_flag"] for m in jpg_data["metadata"])

    # TXT distinguishes unavailable metadata from absent metadata
    res_txt = client.post(
        "/api/scan",
        files={"file": ("notes.txt", b"Plain text email: txt.user@example.com", "text/plain")},
    )
    assert res_txt.status_code == 200
    txt_data = res_txt.json()
    assert txt_data["metadata_status"] == "unavailable"


def test_qr_passive_sensitivity_check():
    engine = get_detection_engine()
    finding = _build_finding(
        index=0,
        payload="https://portal.example.com/auth?token=tok_live_123456&email=qr@example.com",
        bbox=[10.0, 10.0, 110.0, 110.0],
        page=1,
        detection_engine=engine,
    )
    assert finding.contains_sensitive is True
    assert "EMAIL_ADDRESS" in finding.detected_types
    assert "SENSITIVE_QUERY_PARAM" in finding.detected_types


def test_corrupted_files_handled_safely_without_500(client):
    corrupt_pdf = client.post(
        "/api/scan",
        files={"file": ("broken.pdf", b"%PDF-1.4\n%%corrupted-truncated", "application/pdf")},
    )
    assert corrupt_pdf.status_code == 422
    assert corrupt_pdf.json()["error"]["code"] == "CORRUPTED_FILE"

    corrupt_docx = client.post(
        "/api/scan",
        files={
            "file": (
                "broken.docx",
                b"PK\x03\x04corrupted_zip_stream",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
    )
    assert corrupt_docx.status_code == 422
    assert corrupt_docx.json()["error"]["code"] == "CORRUPTED_FILE"

    corrupt_img = client.post(
        "/api/scan",
        files={"file": ("broken.jpg", b"\xff\xd8\xff\xe0not_valid_jpeg", "image/jpeg")},
    )
    assert corrupt_img.status_code == 422
    assert corrupt_img.json()["error"]["code"] == "CORRUPTED_FILE"
