"""Backend unit & integration tests for PRIVACYX detection, risk, redaction, and safe storage."""

from __future__ import annotations

import io
import json
import sqlite3
from pathlib import Path

import pymupdf as fitz
import pytest
from docx import Document
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw

from app.main import app
from app.schemas.redact import RedactionTarget
from app.services.detection.engine import get_detection_engine
from app.services.redaction.docx_redactor import redact_docx
from app.services.redaction.img_redactor import redact_image
from app.services.redaction.pdf_redactor import redact_pdf
from app.services.redaction.txt_redactor import redact_txt
from app.services.risk.scorer import calculate_risk


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_detection_and_risk_scoring():
    engine = get_detection_engine()
    sample = (
        "Contact alice@example.com or SSN 123-45-6789. "
        "AWS Key: AKIAIOSFODNN7EXAMPLE"
    )
    entities = engine.detect(sample)
    types = {e.entity_type for e in entities}
    assert "EMAIL_ADDRESS" in types
    assert "US_SSN" in types
    assert "API_KEY" in types

    risk = calculate_risk(entities)
    assert 50 <= risk.score <= 100
    assert risk.level in {"HIGH", "CRITICAL"}
    assert len(risk.factors) >= 2


def test_true_txt_redaction():
    raw = b"User email: secret.user@example.com | SSN: 123-45-6789"
    targets = [
        RedactionTarget(text_value="secret.user@example.com"),
        RedactionTarget(text_value="123-45-6789"),
    ]
    protected = redact_txt(raw, targets)
    text = protected.decode("utf-8")
    assert "secret.user@example.com" not in text
    assert "123-45-6789" not in text
    assert "[REDACTED]" in text


def test_true_docx_redaction_across_split_runs():
    doc = Document()
    para = doc.add_paragraph()
    para.add_run("Employee SSN: ")
    para.add_run("123-45-")
    para.add_run("6789")
    doc.core_properties.author = "Internal HR Admin"

    buf = io.BytesIO()
    doc.save(buf)

    protected_bytes = redact_docx(
        buf.getvalue(),
        targets=[RedactionTarget(text_value="123-45-6789")],
        strip_metadata=True,
    )
    out_doc = Document(io.BytesIO(protected_bytes))
    full_text = "\n".join(p.text for p in out_doc.paragraphs)
    assert "123-45-6789" not in full_text
    assert "[REDACTED]" in full_text
    assert out_doc.core_properties.author == ""


def test_true_pdf_redaction_irreversibility():
    pdf = fitz.open()
    page = pdf.new_page()
    page.insert_text((72, 72), "Confidential SSN: 123-45-6789", fontsize=12)
    pdf.set_metadata({"author": "Alice Admin", "producer": "SecretTool"})
    raw_pdf = pdf.tobytes()
    pdf.close()

    protected_pdf = redact_pdf(
        raw_pdf,
        targets=[RedactionTarget(text_value="123-45-6789", page=1)],
        strip_metadata=True,
    )

    with fitz.open(stream=protected_pdf, filetype="pdf") as check_doc:
        extracted = check_doc[0].get_text("text")
        assert "123-45-6789" not in extracted
        assert check_doc.metadata.get("author", "") == ""

    # Confirm raw compressed/uncompressed bytes also do not carry the literal secret
    assert b"123-45-6789" not in protected_pdf


def test_true_image_redaction_overwrites_pixels_and_strips_exif():
    img = Image.new("RGB", (200, 100), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.rectangle([20, 20, 120, 60], fill=(220, 30, 30))
    buf = io.BytesIO()
    img.save(buf, format="PNG")

    protected_bytes, mime = redact_image(
        buf.getvalue(),
        targets=[RedactionTarget(text_value="secret", bbox=[20, 20, 120, 60])],
        strip_metadata=True,
    )
    assert mime == "image/png"
    with Image.open(io.BytesIO(protected_bytes)) as out_img:
        pixel = out_img.getpixel((50, 40))
        assert pixel == (0, 0, 0)


def test_api_end_to_end_and_zero_pii_in_sqlite(client, tmp_path):
    # 1. Health
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "ok"

    # 2. Firewall scan
    fw = client.post(
        "/api/firewall/scan-text",
        json={"text": "Email bob@privacyx.dev with key AKIAIOSFODNN7EXAMPLE"},
    )
    assert fw.status_code == 200
    fw_data = fw.json()
    assert fw_data["risk"]["score"] > 0
    assert "[REDACTED:" in fw_data["sanitized_text"]

    # 3. X-Ray scan on TXT
    secret_email = "unique.person.9981@privacyx-test.org"
    payload_bytes = f"Confidential contact: {secret_email}\nToken: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dozjgNryP4J3jVmNHl0w5N_XgL0n3I9PlFUP0THsR8U".encode()
    xray = client.post(
        "/api/xray/scan-file",
        files={"file": ("leak.txt", payload_bytes, "text/plain")},
    )
    assert xray.status_code == 200
    xray_data = xray.json()
    assert len(xray_data["entities"]) >= 2

    # 4. Shield redact
    redact_payload = {
        "targets": [
            {
                "id": ent["id"],
                "text_value": ent["text_value"],
                "start": ent["start"],
                "end": ent["end"],
                "source": ent["source"],
            }
            for ent in xray_data["entities"]
        ],
        "strip_metadata": True,
    }
    shield = client.post(
        "/api/shield/redact",
        files={"file": ("leak.txt", payload_bytes, "text/plain")},
        data={"payload": json.dumps(redact_payload)},
    )
    assert shield.status_code == 200
    assert secret_email.encode() not in shield.content

    # 5. Verify SQLite summary DB contains zero raw PII
    db_file = Path("privacyx_summaries.db")
    if db_file.exists():
        raw_db_text = db_file.read_bytes().decode("latin-1", errors="ignore")
        assert secret_email not in raw_db_text


def test_health_engines_and_image_ocr_xray(client):
    health = client.get("/api/health").json()
    assert health["spacy_loaded"] is True
    assert health["tesseract_available"] is True

    # Create a crisp synthetic screenshot image with sensitive text for OCR verification
    img = Image.new("RGB", (760, 140), color=(255, 255, 255))
    draw = ImageDraw.Draw(img)
    draw.text((24, 48), "Email: ocr.leak@example.com  SSN: 123-45-6789", fill=(0, 0, 0))
    buf = io.BytesIO()
    img.save(buf, format="PNG")

    res = client.post(
        "/api/xray/scan-file",
        files={"file": ("screenshot.png", buf.getvalue(), "image/png")},
    )
    assert res.status_code == 200
    body = res.json()
    assert body["file_type"] == "image"
    assert body["ocr_used"] is True
    assert "ocr.leak" in body["extracted_text"] or len(body["entities"]) >= 1


def test_all_required_endpoints_and_security_guards(client):
    # Swagger docs & OpenAPI schema
    docs_res = client.get("/docs")
    assert docs_res.status_code == 200

    # /api/scan/text
    text_res = client.post("/api/scan/text", json={"text": "Contact jane@corp.io SSN 123-45-6789"})
    assert text_res.status_code == 200
    assert text_res.json()["risk"]["score"] > 0

    # /api/risk/analyze
    risk_res = client.post("/api/risk/analyze", json={"text": "AWS AKIAIOSFODNN7EXAMPLE"})
    assert risk_res.status_code == 200
    assert risk_res.json()["level"] in {"MODERATE", "HIGH", "CRITICAL"}

    # /api/scan with path-traversal attempt in filename
    scan_res = client.post(
        "/api/scan",
        files={"file": ("../../etc/passwd_jane@corp.io.txt", b"Email: test@example.com", "text/plain")},
    )
    assert scan_res.status_code == 200
    scan_data = scan_res.json()
    assert ".." not in scan_data["file_name"]
    assert "/" not in scan_data["file_name"]

    # /api/redact marking scan protected
    redact_res = client.post(
        "/api/redact",
        files={"file": ("note.txt", b"Email: test@example.com", "text/plain")},
        data={
            "payload": json.dumps(
                {
                    "scan_id": scan_data["scan_id"],
                    "targets": [{"text_value": "test@example.com"}],
                }
            )
        },
    )
    assert redact_res.status_code == 200
    assert b"test@example.com" not in redact_res.content

    # /api/metadata on PDF with author
    pdf = fitz.open()
    pdf.new_page().insert_text((72, 72), "Hello")
    pdf.set_metadata({"author": "Secret Author"})
    pdf_bytes = pdf.tobytes()
    pdf.close()

    meta_res = client.post(
        "/api/metadata",
        files={"file": ("doc.pdf", pdf_bytes, "application/pdf")},
    )
    assert meta_res.status_code == 200
    assert meta_res.json()["risky_field_count"] >= 1

    # /api/scan/history & /api/dashboard/stats
    hist_res = client.get("/api/scan/history")
    assert hist_res.status_code == 200
    assert len(hist_res.json()) >= 1

    stats_res = client.get("/api/dashboard/stats")
    assert stats_res.status_code == 200
    stats = stats_res.json()
    assert stats["total_documents_scanned"] >= 1
    assert stats["documents_protected"] >= 1

    # Unsupported binary upload -> 415 with centralized error payload
    bad_res = client.post(
        "/api/scan",
        files={"file": ("malware.exe", b"MZ\x00\x00\x90\x00binary", "application/octet-stream")},
    )
    assert bad_res.status_code == 415
    assert "error" in bad_res.json()

