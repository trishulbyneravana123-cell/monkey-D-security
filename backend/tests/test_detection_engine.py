"""Unit tests for PRIVACYX sensitive information detection engine using fictional sample data."""

from __future__ import annotations

import logging
from presidio_analyzer import Pattern, PatternRecognizer

from app.services.detection.engine import PrivacyDetectionEngine, get_detection_engine
from app.utils.logging_utils import PrivacySafeFilter, sanitize_log_text


def test_valid_email_structure_and_positions():
    engine = get_detection_engine()
    text = "Reach out to me at example@gmail.com today."
    findings = engine.detect(text)
    emails = [f for f in findings if f.entity_type == "EMAIL_ADDRESS"]

    assert len(emails) == 1
    e = emails[0]
    assert e.detected_value == "example@gmail.com"
    assert text[e.start : e.end] == "example@gmail.com"
    assert 0.5 <= e.confidence <= 1.0
    assert e.severity == "MEDIUM"
    assert "email address" in e.explanation.lower()


def test_indian_and_general_phone_numbers():
    engine = get_detection_engine()
    text = "Call Priya at +91 9876543210 or reach office phone 9876501234."
    findings = engine.detect(text)
    phones = [f for f in findings if f.entity_type == "PHONE_NUMBER"]

    assert len(phones) >= 2
    values = " | ".join(p.detected_value for p in phones)
    assert "9876543210" in values
    assert "9876501234" in values


def test_indian_identifiers_pan_aadhaar_ifsc_upi():
    engine = get_detection_engine()
    text = (
        "KYC Record -> PAN: ABCDE1234F | Aadhaar: 2345 6789 0123 | "
        "IFSC: HDFC0001234 | Bank Account No: 12345678901234 | "
        "UPI: rahul.verma@okicici"
    )
    findings = engine.detect(text)
    by_type = {f.entity_type: f for f in findings}

    assert "PAN_NUMBER" in by_type
    assert by_type["PAN_NUMBER"].detected_value == "ABCDE1234F"

    assert "AADHAAR_NUMBER" in by_type
    assert by_type["AADHAAR_NUMBER"].detected_value == "2345 6789 0123"
    assert by_type["AADHAAR_NUMBER"].detection_method == "contextual"

    assert "IFSC_CODE" in by_type
    assert by_type["IFSC_CODE"].detected_value == "HDFC0001234"

    assert "BANK_ACCOUNT_NUMBER" in by_type
    assert "12345678901234" in by_type["BANK_ACCOUNT_NUMBER"].detected_value

    assert "UPI_ID" in by_type
    assert by_type["UPI_ID"].detected_value == "rahul.verma@okicici"


def test_security_credentials_api_key_token_and_password():
    engine = get_detection_engine()
    text = (
        "aws_key=AKIAIOSFODNN7EXAMPLE "
        "password=FictionalPass!2026 "
        "Authorization: Bearer tok_test_1234567890abcdef1234"
    )
    findings = engine.detect(text)
    types = {f.entity_type for f in findings}

    assert "API_KEY" in types
    assert "PASSWORD_SECRET" in types
    assert "ACCESS_TOKEN" in types


def test_physical_address_and_ip_address():
    engine = get_detection_engine()
    text = "Office: 742 Evergreen Terrace, Springfield - 560001. Server IP: 192.168.10.42."
    findings = engine.detect(text)
    types = {f.entity_type for f in findings}
    assert "IP_ADDRESS" in types
    assert "PHYSICAL_ADDRESS" in types or "LOCATION" in types


def test_normal_text_without_sensitive_information():
    engine = get_detection_engine()
    text = "The quarterly engineering review is scheduled for next Tuesday morning in conference room B."
    findings = engine.detect(text)
    assert findings == []


def test_false_positive_suppression():
    engine = get_detection_engine()
    text = (
        "Release v1.2.3.4 deployed. "
        "Order #234567890123 and Ticket #9876543210 completed. "
        "Config: password = true; timeout = 30. "
        "Email contact: support@gmail.com"
    )
    findings = engine.detect(text)
    types = [f.entity_type for f in findings]

    assert "IP_ADDRESS" not in types
    assert "AADHAAR_NUMBER" not in types
    assert "PHONE_NUMBER" not in types
    assert "PASSWORD_SECRET" not in types
    # Normal email must be EMAIL_ADDRESS only, never duplicated as UPI_ID
    assert types.count("EMAIL_ADDRESS") == 1
    assert "UPI_ID" not in types


def test_no_overlapping_findings_and_custom_recognizer():
    engine = PrivacyDetectionEngine()
    engine.register_custom_recognizer(
        PatternRecognizer(
            supported_entity="EMPLOYEE_BADGE",
            name="EmployeeBadgeRecognizer",
            patterns=[Pattern(name="badge", regex=r"\bEMP-\d{6}\b", score=0.90)],
        )
    )

    text = "Badge EMP-445566 belongs to email alice.smith@example.com."
    findings = engine.detect(text)
    # Verify non-overlapping sorted spans
    for prev, curr in zip(findings, findings[1:]):
        assert prev.end <= curr.start


def test_logs_never_expose_sensitive_values():
    raw = "User alice@example.com PAN ABCDE1234F password=MySecretValue99"
    cleaned = sanitize_log_text(raw)
    assert "alice@example.com" not in cleaned
    assert "ABCDE1234F" not in cleaned
    assert "MySecretValue99" not in cleaned

    record = logging.LogRecord(
        name="privacyx.test",
        level=logging.INFO,
        pathname=__file__,
        lineno=1,
        msg=raw,
        args=(),
        exc_info=None,
    )
    PrivacySafeFilter().filter(record)
    assert "alice@example.com" not in record.msg
    assert "ABCDE1234F" not in record.msg
