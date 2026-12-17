"""Security and functional audit tests for PRIVACYX backend."""

from __future__ import annotations

import glob
import io
import logging
import os
import tempfile
from pathlib import Path

import pymupdf
import pytest
from docx import Document
from fastapi.testclient import TestClient

from app.config import settings
from app.main import app
from app.schemas.redact import RedactionTarget
from app.services.redaction.docx_redactor import redact_docx
from app.services.redaction.pdf_redactor import redact_pdf


@pytest.fixture()
def client():
    with TestClient(app) as test_client:
        yield test_client


def test_file_size_limit_enforced_and_temp_files_cleaned(client):
    before = set(glob.glob(os.path.join(tempfile.gettempdir(), "privacyx_*")))

    # Oversized payload (> max_upload_bytes) -> 413
    oversized = b"A" * (settings.max_upload_bytes + 1024)
    res = client.post(
        "/api/scan",
        files={"file": ("huge.txt", oversized, "text/plain")},
    )
    assert res.status_code == 413

    # Also test valid scan + failed corrupted scan temp cleanup
    client.post(
        "/api/scan",
        files={"file": ("ok.txt", b"Email audit.temp@example.com", "text/plain")},
    )
    client.post(
        "/api/scan",
        files={"file": ("bad.pdf", b"%PDF-1.4\nbroken", "application/pdf")},
    )

    after = set(glob.glob(os.path.join(tempfile.gettempdir(), "privacyx_*")))
    assert after == before


def test_no_sensitive_values_logged_across_endpoints(client, caplog):
    caplog.set_level(logging.DEBUG)
    secret_email = "secret.audit.9912@example.com"
    secret_ssn = "123-45-6789"
    secret_key = "AKIAIOSFODNN7EXAMPLE"
    secret_pwd = "AuditPass!9988"

    payload_text = (
        f"Email: {secret_email} | SSN: {secret_ssn} | "
        f"Key: {secret_key} | password={secret_pwd}"
    )

    client.post("/api/scan/text", json={"text": payload_text})
    client.post(
        "/api/scan",
        files={"file": ("audit.txt", payload_text.encode(), "text/plain")},
    )
    client.post(
        "/api/redact",
        files={"file": ("audit.txt", payload_text.encode(), "text/plain")},
        data={"payload": '{"targets":[{"text_value":"secret.audit.9912@example.com"}]}'},
    )

    combined_logs = "\n".join(rec.getMessage() for rec in caplog.records)
    for sensitive in (secret_email, secret_ssn, secret_key, secret_pwd):
        assert sensitive not in combined_logs


def test_selected_vs_full_redaction_pdf_and_docx():
    # PDF with two distinct sensitive values: test selective redaction keeps unselected value
    pdf = pymupdf.open()
    page = pdf.new_page()
    page.insert_text((72, 72), "Primary: keep.me@example.com", fontsize=12)
    page.insert_text((72, 110), "Secondary: remove.me@example.com", fontsize=12)
    raw_pdf = pdf.tobytes()
    pdf.close()

    selected_pdf = redact_pdf(
        raw_pdf,
        targets=[RedactionTarget(text_value="remove.me@example.com", page=1)],
    )
    with pymupdf.open(stream=selected_pdf, filetype="pdf") as d1:
        t1 = d1[0].get_text("text")
        assert "remove.me@example.com" not in t1
        assert "keep.me@example.com" in t1

    full_pdf = redact_pdf(
        raw_pdf,
        targets=[
            RedactionTarget(text_value="keep.me@example.com", page=1),
            RedactionTarget(text_value="remove.me@example.com", page=1),
        ],
    )
    with pymupdf.open(stream=full_pdf, filetype="pdf") as d2:
        t2 = d2[0].get_text("text")
        assert "keep.me@example.com" not in t2
        assert "remove.me@example.com" not in t2

    # DOCX selective vs full redaction
    doc = Document()
    doc.add_paragraph("Email A: alpha@example.com")
    doc.add_paragraph("Email B: beta@example.com")
    buf = io.BytesIO()
    doc.save(buf)

    sel_docx = redact_docx(
        buf.getvalue(),
        targets=[RedactionTarget(text_value="beta@example.com")],
    )
    out1 = "\n".join(p.text for p in Document(io.BytesIO(sel_docx)).paragraphs)
    assert "beta@example.com" not in out1
    assert "alpha@example.com" in out1


def test_cors_and_path_traversal_and_invalid_requests(client):
    # Allowed origin
    ok_cors = client.options(
        "/api/health",
        headers={
            "Origin": "http://localhost:5173",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert ok_cors.headers.get("access-control-allow-origin") == "http://localhost:5173"

    # Disallowed origin must NOT receive allow-origin
    bad_cors = client.options(
        "/api/health",
        headers={
            "Origin": "https://attacker.example.com",
            "Access-Control-Request-Method": "GET",
        },
    )
    assert bad_cors.headers.get("access-control-allow-origin") is None

    # Path traversal in filename across Windows/POSIX separators & null bytes
    trav = client.post(
        "/api/scan",
        files={"file": ("..\\..\\..\\Windows\\win.ini\x00.txt", b"safe text", "text/plain")},
    )
    assert trav.status_code == 200
    assert "\\" not in trav.json()["file_name"]
    assert ".." not in trav.json()["file_name"]

    # Empty upload rejected (400), invalid JSON in /api/redact rejected (422)
    empty = client.post("/api/scan", files={"file": ("empty.txt", b"", "text/plain")})
    assert empty.status_code == 400

    bad_redact = client.post(
        "/api/redact",
        files={"file": ("a.txt", b"hello", "text/plain")},
        data={"payload": "{not-valid-json"},
    )
    assert bad_redact.status_code == 422

    # Error responses never expose internal filesystem paths
    assert "C:\\Users" not in bad_redact.text
    assert "/Users/" not in bad_redact.text

    # Corrupted files sent to /api/redact return 422 CORRUPTED_FILE (never 500)
    corrupt_pdf = client.post(
        "/api/redact",
        files={"file": ("broken.pdf", b"%PDF-1.4\nbroken", "application/pdf")},
        data={"payload": '{"targets":[{"text_value":"x"}]}'},
    )
    assert corrupt_pdf.status_code == 422
    assert corrupt_pdf.json()["error"]["code"] == "CORRUPTED_FILE"

    corrupt_docx = client.post(
        "/api/redact",
        files={
            "file": (
                "broken.docx",
                b"PK\x03\x04broken_zip",
                "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            )
        },
        data={"payload": '{"targets":[{"text_value":"x"}]}'},
    )
    assert corrupt_docx.status_code == 422
    assert corrupt_docx.json()["error"]["code"] == "CORRUPTED_FILE"

    corrupt_img = client.post(
        "/api/redact",
        files={"file": ("broken.png", b"\x89PNG\r\n\x1a\nbroken", "image/png")},
        data={"payload": '{"targets":[{"text_value":"x"}]}'},
    )
    assert corrupt_img.status_code == 422
    assert corrupt_img.json()["error"]["code"] == "CORRUPTED_FILE"
