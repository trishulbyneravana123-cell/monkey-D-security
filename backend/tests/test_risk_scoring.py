"""Unit tests for PRIVACYX dynamic privacy risk scoring engine."""

from __future__ import annotations

from app.schemas.scan import DetectedEntity
from app.services.risk.scorer import calculate_risk


def _make_entity(
    idx: int,
    entity_type: str,
    category: str,
    severity: str,
    value: str,
    confidence: float = 0.95,
) -> DetectedEntity:
    return DetectedEntity(
        id=f"ent_{idx}",
        entity_type=entity_type,
        category=category,
        severity=severity,
        confidence=confidence,
        start=idx * 20,
        end=idx * 20 + len(value),
        masked_preview="***",
        detected_value=value,
        text_value=value,
    )


def test_low_risk_examples():
    empty = calculate_risk([])
    assert empty.score == 0
    assert empty.level == "LOW"

    single_email = calculate_risk([
        _make_entity(0, "EMAIL_ADDRESS", "contact", "MEDIUM", "alice@example.com", 0.98)
    ])
    assert 0 <= single_email.score <= 24
    assert single_email.level == "LOW"


def test_moderate_risk_personal_contact_example():
    entities = [
        _make_entity(0, "EMAIL_ADDRESS", "contact", "MEDIUM", "alice@example.com", 0.96),
        _make_entity(1, "PHONE_NUMBER", "contact", "MEDIUM", "+91 9876543210", 0.94),
    ]
    res = calculate_risk(entities)
    assert 25 <= res.score <= 49
    assert res.level == "MODERATE"
    assert "personal contact information" in res.summary.lower()
    assert len(res.recommendations) >= 1


def test_high_risk_financial_example():
    entities = [
        _make_entity(0, "CREDIT_CARD", "financial", "CRITICAL", "4111111111111111", 0.96),
        _make_entity(1, "BANK_ACCOUNT_NUMBER", "financial", "HIGH", "12345678901234", 0.92),
    ]
    res = calculate_risk(entities)
    assert 50 <= res.score <= 74
    assert res.level == "HIGH"
    assert "financial information" in res.summary.lower()
    assert res.category_counts == {"financial": 2}


def test_critical_risk_authentication_credentials_example():
    entities = [
        _make_entity(0, "API_KEY", "credentials", "CRITICAL", "AKIAIOSFODNN7EXAMPLE", 0.98),
        _make_entity(1, "PASSWORD_SECRET", "credentials", "CRITICAL", "password=SecretPass!99", 0.95),
        _make_entity(2, "ACCESS_TOKEN", "credentials", "HIGH", "Bearer tok_1234567890abcdef", 0.92),
    ]
    res = calculate_risk(entities)
    assert 75 <= res.score <= 100
    assert res.level == "CRITICAL"
    assert "authentication credentials" in res.summary.lower()


def test_duplicate_detections_not_counted_multiple_times():
    single = calculate_risk([
        _make_entity(0, "EMAIL_ADDRESS", "contact", "MEDIUM", "repeat@example.com", 0.95),
    ])
    repeated = calculate_risk([
        _make_entity(i, "EMAIL_ADDRESS", "contact", "MEDIUM", "repeat@example.com", 0.95)
        for i in range(10)
    ])
    assert repeated.score == single.score
    assert repeated.level == single.level
    assert repeated.category_counts == {"contact": 1}


def test_deterministic_scoring_regardless_of_order():
    items = [
        _make_entity(0, "EMAIL_ADDRESS", "contact", "MEDIUM", "a@example.com", 0.90),
        _make_entity(1, "PAN_NUMBER", "government_id", "HIGH", "ABCPE1234F", 0.92),
        _make_entity(2, "IFSC_CODE", "financial", "MEDIUM", "HDFC0001234", 0.88),
    ]
    r1 = calculate_risk(items)
    r2 = calculate_risk(list(reversed(items)))
    assert r1.score == r2.score
    assert r1.level == r2.level
    assert r1.category_counts == r2.category_counts
    assert r1.factors == r2.factors
