"""Calculates deterministic 0-100 privacy risk scores with explainable factors and recommendations."""

from __future__ import annotations

from collections import defaultdict
from typing import Dict, List, Tuple

from app.schemas.scan import (
    DetectedEntity,
    MetadataField,
    QRFinding,
    RiskAnalysis,
    RiskFactor,
    RiskLevel,
)

SEVERITY_BASE_POINTS: Dict[str, float] = {
    "critical": 34.0,
    "high": 22.0,
    "medium": 15.5,
    "low": 7.0,
}

CATEGORY_IMPACT: Dict[str, float] = {
    "credentials": 1.28,
    "government_id": 1.15,
    "financial": 1.15,
    "contact": 1.00,
    "network": 0.95,
    "identity": 0.85,
    "other": 0.95,
}

CATEGORY_CAP: Dict[str, float] = {
    "credentials": 82.0,
    "government_id": 68.0,
    "financial": 68.0,
    "contact": 36.0,
    "network": 26.0,
    "identity": 22.0,
    "other": 24.0,
}

CATEGORY_HUMAN_LABEL: Dict[str, str] = {
    "credentials": "authentication credentials",
    "financial": "financial information",
    "government_id": "government identity identifiers",
    "contact": "personal contact information",
    "identity": "personal identity attributes",
    "network": "network identifiers",
    "other": "sensitive identifiers",
}


def _risk_level(score: int) -> RiskLevel:
    if score >= 75:
        return "CRITICAL"
    if score >= 50:
        return "HIGH"
    if score >= 25:
        return "MODERATE"
    return "LOW"


def calculate_risk(
    entities: List[DetectedEntity],
    metadata: List[MetadataField] | None = None,
    qr_findings: List[QRFinding] | None = None,
) -> RiskAnalysis:
    """Compute a deterministic 0-100 privacy risk score without counting duplicates multiple times."""
    metadata = metadata or []
    qr_findings = qr_findings or []

    # Deduplicate by (entity_type, normalized_value), keeping highest confidence deterministically.
    unique_map: Dict[Tuple[str, str], DetectedEntity] = {}
    for ent in entities:
        raw_val = (ent.detected_value or ent.text_value).strip().lower()
        key = (ent.entity_type, raw_val)
        existing = unique_map.get(key)
        if existing is None or ent.confidence > existing.confidence:
            unique_map[key] = ent

    unique_entities = sorted(
        unique_map.values(),
        key=lambda e: (
            -SEVERITY_BASE_POINTS.get(e.severity.lower(), 10.0),
            e.category,
            e.entity_type,
            (e.detected_value or e.text_value).strip().lower(),
        ),
    )

    category_counts: Dict[str, int] = defaultdict(int)
    category_points: Dict[str, float] = defaultdict(float)

    for ent in unique_entities:
        category_counts[ent.category] += 1
        occ_idx = category_counts[ent.category]

        base = SEVERITY_BASE_POINTS.get(ent.severity.lower(), 10.0)
        impact_mult = CATEGORY_IMPACT.get(ent.category, 1.0)
        conf_factor = 0.45 + 0.55 * ent.confidence
        diminishing = 1.0 if occ_idx == 1 else (0.72 if occ_idx == 2 else (0.50 if occ_idx == 3 else 0.30))

        category_points[ent.category] += base * impact_mult * conf_factor * diminishing

    capped_entity_score = sum(
        min(pts, CATEGORY_CAP.get(cat, 30.0)) for cat, pts in category_points.items()
    )

    factors: List[RiskFactor] = []
    for cat, pts in sorted(category_points.items(), key=lambda kv: (-kv[1], kv[0])):
        capped = round(min(pts, CATEGORY_CAP.get(cat, 30.0)))
        if capped > 0:
            human_cat = CATEGORY_HUMAN_LABEL.get(cat, cat.replace("_", " "))
            count = category_counts[cat]
            factors.append(
                RiskFactor(
                    title=f"{cat.replace('_', ' ').title()} exposure ({count} unique finding{'s' if count != 1 else ''})",
                    impact=capped,
                    description=f"Detected {count} unique {human_cat} item(s) weighted by severity, confidence, and exposure impact.",
                )
            )

    compound_bonus = 0
    categories_present = set(category_counts.keys())
    if len(categories_present) >= 3:
        compound_bonus += 10
        factors.append(
            RiskFactor(
                title="Multi-category sensitive data combination",
                impact=10,
                description="Three or more distinct sensitive information categories appear together, amplifying correlation risk.",
            )
        )
    elif len(categories_present) == 2:
        compound_bonus += 6
        factors.append(
            RiskFactor(
                title="Combined sensitive category exposure",
                impact=6,
                description="Two distinct categories of sensitive information co-occur in the same document.",
            )
        )

    if "credentials" in categories_present and (
        categories_present & {"government_id", "financial", "contact"}
    ):
        compound_bonus += 8
        factors.append(
            RiskFactor(
                title="Credentials + personal/financial overlap",
                impact=8,
                description="Authentication credentials alongside personal or financial identifiers create severe exploitation risk.",
            )
        )
    elif "government_id" in categories_present and "financial" in categories_present:
        compound_bonus += 6
        factors.append(
            RiskFactor(
                title="Government ID + financial overlap",
                impact=6,
                description="Government identifiers co-occur with financial identifiers, elevating identity-theft risk.",
            )
        )

    risky_meta = [m for m in metadata if m.risk_flag]
    meta_bonus = min(12, len(risky_meta) * 4)
    if meta_bonus > 0:
        factors.append(
            RiskFactor(
                title=f"Metadata privacy leak ({len(risky_meta)} field{'s' if len(risky_meta) != 1 else ''})",
                impact=meta_bonus,
                description="Document metadata exposes identifying attributes (e.g., author, device, or GPS coordinates).",
            )
        )

    sensitive_qr = [q for q in qr_findings if q.contains_sensitive]
    qr_bonus = min(15, len(sensitive_qr) * 8)
    if qr_bonus > 0:
        factors.append(
            RiskFactor(
                title=f"Sensitive QR code payload ({len(sensitive_qr)})",
                impact=qr_bonus,
                description="Embedded QR code contains sensitive identifiers, tokens, or private query parameters.",
            )
        )

    raw_score = round(capped_entity_score + compound_bonus + meta_bonus + qr_bonus)
    final_score = max(0, min(100, raw_score))
    level = _risk_level(final_score)

    # Build primary natural-language explanation aligned with risk level & dominant category
    top_cat = (
        max(category_points.items(), key=lambda kv: kv[1])[0]
        if category_points
        else None
    )
    if final_score == 0:
        summary = "Low risk (0/100): No sensitive entities, risky metadata, or sensitive QR payloads were detected."
    else:
        level_title = level.capitalize()
        if "credentials" in categories_present and level in {"HIGH", "CRITICAL"}:
            reason_phrase = f"{level_title} risk because authentication credentials were detected"
        elif top_cat:
            reason_phrase = f"{level_title} risk because {CATEGORY_HUMAN_LABEL.get(top_cat, 'sensitive information')} was detected"
        elif risky_meta:
            reason_phrase = f"{level_title} risk because privacy-exposing document metadata was detected"
        else:
            reason_phrase = f"{level_title} risk because sensitive QR payloads were detected"

        dup_note = (
            f" ({len(entities) - len(unique_entities)} duplicate occurrence(s) deduplicated)"
            if len(entities) > len(unique_entities)
            else ""
        )
        summary = (
            f"{reason_phrase} ({final_score}/100 across {len(unique_entities)} unique finding(s){dup_note})."
        )

    recommendations: List[str] = []
    if unique_entities:
        recommendations.append(
            "Use Privacy Shield to permanently redact detected sensitive entities before sharing this document."
        )
    if "credentials" in categories_present:
        recommendations.append(
            "Rotate or revoke any exposed API keys, passwords, access tokens, or private keys immediately."
        )
    if risky_meta:
        recommendations.append(
            "Enable metadata stripping in Privacy Shield; note that encrypting a file alone does not remove embedded metadata."
        )
    if sensitive_qr:
        recommendations.append(
            "Enable QR code redaction to permanently black out sensitive QR regions in the exported file."
        )
    if final_score >= 25:
        recommendations.append(
            "After redaction, protect the exported document in Secure Vault using AES-256-GCM + recipient RSA-OAEP encryption."
        )
    if not recommendations:
        recommendations.append(
            "Low exposure detected. You can still encrypt this file in Secure Vault for confidential sharing."
        )

    return RiskAnalysis(
        score=final_score,
        level=level,
        summary=summary,
        factors=factors,
        recommendations=recommendations,
        category_counts=dict(category_counts),
    )
