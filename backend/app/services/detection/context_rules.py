"""Entity categorization, severity mapping, explanations, contextual validation, false-positive guards, and masking."""

from __future__ import annotations

import ipaddress
import re
from typing import Dict, List, Set, Tuple

from app.schemas.scan import DetectedEntity, DetectionMethod, SeverityLevel

ENTITY_METADATA: Dict[str, Tuple[str, SeverityLevel, str]] = {
    "PRIVATE_KEY": (
        "credentials",
        "CRITICAL",
        "A cryptographic private key grants unauthorized impersonation or decryption access.",
    ),
    "API_KEY": (
        "credentials",
        "CRITICAL",
        "An API key or secret key can grant programmatic access to external services or cloud accounts.",
    ),
    "DB_CONNECTION_STRING": (
        "credentials",
        "CRITICAL",
        "A database connection URI may expose server hosts and embedded authentication credentials.",
    ),
    "ACCESS_TOKEN": (
        "credentials",
        "HIGH",
        "An access or bearer token can allow session hijacking or authenticated API requests.",
    ),
    "JWT_TOKEN": (
        "credentials",
        "HIGH",
        "A JSON Web Token may encode user claims and grant authenticated access.",
    ),
    "PASSWORD_SECRET": (
        "credentials",
        "CRITICAL",
        "A password or credential string directly compromises account security if exposed.",
    ),
    "CREDIT_CARD": (
        "financial",
        "CRITICAL",
        "A payment card number enables unauthorized financial transactions and fraud.",
    ),
    "BANK_ACCOUNT_NUMBER": (
        "financial",
        "HIGH",
        "A bank account number can expose financial accounts to fraud or unauthorized debits.",
    ),
    "US_BANK_NUMBER": (
        "financial",
        "HIGH",
        "A bank account identifier exposes sensitive financial account details.",
    ),
    "IBAN_CODE": (
        "financial",
        "HIGH",
        "An International Bank Account Number identifies a financial account.",
    ),
    "IFSC_CODE": (
        "financial",
        "MEDIUM",
        "An Indian IFSC code identifies a specific bank branch alongside financial records.",
    ),
    "UPI_ID": (
        "financial",
        "MEDIUM",
        "A UPI Virtual Payment Address links directly to a user's bank account for payments.",
    ),
    "US_SSN": (
        "government_id",
        "CRITICAL",
        "A Social Security Number is a high-value government identifier used in identity theft.",
    ),
    "AADHAAR_NUMBER": (
        "government_id",
        "CRITICAL",
        "An Aadhaar-like 12-digit identifier uniquely identifies an individual in India.",
    ),
    "PAN_NUMBER": (
        "government_id",
        "HIGH",
        "A PAN identifier is a permanent tax and KYC identity number.",
    ),
    "US_PASSPORT": (
        "government_id",
        "HIGH",
        "A passport number is a sensitive government travel and identity document.",
    ),
    "US_DRIVER_LICENSE": (
        "government_id",
        "HIGH",
        "A driver's license number can be used for identity verification and spoofing.",
    ),
    "EMAIL_ADDRESS": (
        "contact",
        "MEDIUM",
        "An email address can identify an individual and enable phishing or account targeting.",
    ),
    "PHONE_NUMBER": (
        "contact",
        "MEDIUM",
        "A phone number can identify and reach an individual directly.",
    ),
    "PHYSICAL_ADDRESS": (
        "identity",
        "MEDIUM",
        "A physical street or residential address reveals an individual's location.",
    ),
    "PERSON": (
        "identity",
        "LOW",
        "A personal name can identify an individual when paired with other attributes.",
    ),
    "LOCATION": (
        "identity",
        "LOW",
        "A geographic location may narrow down an individual's identity or whereabouts.",
    ),
    "IP_ADDRESS": (
        "network",
        "MEDIUM",
        "An IP address can reveal network infrastructure, host identity, or approximate location.",
    ),
}

SEVERITY_RANK: Dict[SeverityLevel, int] = {
    "CRITICAL": 4,
    "HIGH": 3,
    "MEDIUM": 2,
    "LOW": 1,
}

CONTEXT_KEYWORDS: Dict[str, List[str]] = {
    "US_SSN": ["ssn", "social security", "tin", "taxpayer"],
    "CREDIT_CARD": ["card", "visa", "mastercard", "amex", "cvv", "exp", "billing"],
    "AADHAAR_NUMBER": ["aadhaar", "aadhar", "uidai", "kyc", "uid", "vid"],
    "PAN_NUMBER": ["pan", "permanent account", "income tax", "kyc"],
    "IFSC_CODE": ["ifsc", "bank", "branch", "neft", "rtgs", "imps", "account"],
    "UPI_ID": ["upi", "vpa", "gpay", "phonepe", "paytm", "bhim", "pay"],
    "BANK_ACCOUNT_NUMBER": ["account", "a/c", "acct", "bank", "savings", "checking", "ifsc", "beneficiary"],
    "US_BANK_NUMBER": ["account", "a/c", "acct", "bank", "routing"],
    "PHONE_NUMBER": ["phone", "mobile", "mob", "tel", "contact", "call", "whatsapp", "+91"],
    "EMAIL_ADDRESS": ["email", "e-mail", "mail", "contact"],
    "PASSWORD_SECRET": ["password", "passwd", "pwd", "passcode", "pin", "login", "secret"],
    "API_KEY": ["api", "key", "secret", "credential", "env", "client_secret"],
    "ACCESS_TOKEN": ["token", "bearer", "oauth", "authorization", "jwt", "session"],
    "PHYSICAL_ADDRESS": ["address", "residence", "street", "pin", "pincode", "zip"],
}

NON_PII_NUMERIC_CONTEXT: Set[str] = {
    "order",
    "invoice",
    "inv",
    "tracking",
    "ticket",
    "sku",
    "serial",
    "timestamp",
    "epoch",
    "build",
    "version",
    "port",
    "receipt",
    "txn",
    "transaction",
    "reference",
    "ref",
    "zip",
    "postal",
}

PERSON_STOPWORDS: Set[str] = {
    "aadhaar",
    "aadhar",
    "pan",
    "ifsc",
    "upi",
    "api",
    "jwt",
    "bearer",
    "privacyx",
    "http",
    "https",
    "json",
    "xml",
    "pdf",
    "docx",
    "admin",
    "support",
    "invoice",
    "order",
    "password",
    "secret",
    "token",
    "redacted",
    "kyc",
    "record",
    "account",
    "bank",
    "office",
    "server",
    "release",
    "config",
    "timeout",
    "ticket",
}

_VERHOEFF_D = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
    [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
    [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
    [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
    [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
    [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
    [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
    [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
    [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
]
_VERHOEFF_P = [
    [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
    [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
    [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
    [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
    [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
    [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
    [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
    [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
]


def passes_verhoeff(digits: str) -> bool:
    """Validate Aadhaar Verhoeff checksum on 12-digit string."""
    if not re.fullmatch(r"\d{12}", digits):
        return False
    c = 0
    for i, item in enumerate(reversed(digits)):
        c = _VERHOEFF_D[c][_VERHOEFF_P[i % 8][int(item)]]
    return c == 0


def get_entity_meta(entity_type: str) -> Tuple[str, SeverityLevel, str]:
    """Return (category, severity, explanation) for a detected entity type."""
    return ENTITY_METADATA.get(
        entity_type,
        (
            "other",
            "MEDIUM",
            "Detected text matches a potentially sensitive identifier pattern.",
        ),
    )


def mask_value(entity_type: str, value: str) -> str:
    """Return a privacy-preserving masked preview for logs/UI summaries."""
    clean = value.strip()
    if len(clean) <= 4:
        return "*" * len(clean)

    if entity_type in {"EMAIL_ADDRESS", "UPI_ID"} and "@" in clean:
        local, domain = clean.split("@", 1)
        head = local[0] if local else "*"
        return f"{head}***@{domain}"

    if entity_type in {
        "CREDIT_CARD",
        "US_SSN",
        "AADHAAR_NUMBER",
        "BANK_ACCOUNT_NUMBER",
        "US_BANK_NUMBER",
        "PHONE_NUMBER",
        "PAN_NUMBER",
        "IFSC_CODE",
    }:
        tail = clean[-4:]
        return f"{'*' * max(4, len(clean) - 4)}{tail}"

    if entity_type in {
        "API_KEY",
        "ACCESS_TOKEN",
        "JWT_TOKEN",
        "PRIVATE_KEY",
        "DB_CONNECTION_STRING",
        "PASSWORD_SECRET",
    }:
        return f"{clean[:4]}••••••••{clean[-2:]}" if len(clean) > 8 else "••••••••"

    return f"{clean[:2]}{'*' * max(2, len(clean) - 3)}{clean[-1]}"


def is_likely_false_positive(
    text: str,
    entity_type: str,
    snippet: str,
    start: int,
    end: int,
) -> bool:
    """Filter out common false positives before scoring and overlap resolution."""
    clean = snippet.strip()
    window_start = max(0, start - 45)
    window_end = min(len(text), end + 30)
    prefix_window = text[window_start:start].lower()
    full_window = text[window_start:window_end].lower()

    if "[redacted" in clean.lower():
        return True

    if entity_type == "PERSON":
        tokens = re.findall(r"[A-Za-z]+", clean.lower())
        if not tokens or any(t in PERSON_STOPWORDS for t in tokens):
            return True
        if len(clean) < 3 or any(ch.isdigit() for ch in clean) or re.search(r"[<>|=:/\\]", clean):
            return True

    if entity_type == "IP_ADDRESS":
        # Ignore version tags (v1.2.3.4), dates, or invalid IPv4 octets
        if start > 0 and text[start - 1].lower() == "v":
            return True
        try:
            ip_obj = ipaddress.ip_address(clean)
            if ip_obj.is_unspecified:
                return True
        except ValueError:
            return True

    if entity_type == "PASSWORD_SECRET":
        # Extract value portion after = or :
        parts = re.split(r"[:=]", clean, maxsplit=1)
        if len(parts) == 2:
            val = parts[1].strip().strip("'\"")
            # Ignore numeric config values (e.g., password_min_length = 12), booleans, placeholders
            if val.lower() in {"true", "false", "null", "none", "required", "optional", "env"}:
                return True
            if re.fullmatch(r"\d{1,3}", val):
                return True

    if entity_type == "AADHAAR_NUMBER":
        digits = re.sub(r"\D", "", clean)
        if len(set(digits)) == 1:  # e.g., 2222 2222 2222
            return True
        has_aadhaar_ctx = any(k in full_window for k in CONTEXT_KEYWORDS["AADHAAR_NUMBER"])
        has_non_pii_ctx = any(
            re.search(rf"\b{re.escape(k)}\b", prefix_window) for k in NON_PII_NUMERIC_CONTEXT
        )
        if has_non_pii_ctx and not has_aadhaar_ctx:
            return True
        # Compact 12-digit numbers require either explicit Aadhaar context or Verhoeff checksum
        if " " not in clean and "-" not in clean and not has_aadhaar_ctx and not passes_verhoeff(digits):
            return True

    if entity_type == "PHONE_NUMBER":
        digits = re.sub(r"\D", "", clean)
        has_phone_ctx = any(k in full_window for k in CONTEXT_KEYWORDS["PHONE_NUMBER"])
        has_non_pii_ctx = any(
            re.search(rf"\b{re.escape(k)}\b", prefix_window) for k in NON_PII_NUMERIC_CONTEXT
        )
        if has_non_pii_ctx and not has_phone_ctx:
            return True
        # Bare 10-digit numbers without +91 / formatting / phone context are risky false positives
        if re.fullmatch(r"\d{10}", clean) and not has_phone_ctx:
            return True
        if len(digits) < 10:
            return True

    if entity_type in {"BANK_ACCOUNT_NUMBER", "US_BANK_NUMBER"}:
        has_bank_ctx = any(k in full_window for k in CONTEXT_KEYWORDS["BANK_ACCOUNT_NUMBER"])
        if not has_bank_ctx:
            return True

    if entity_type == "UPI_ID":
        # Avoid flagging normal emails with TLDs (like @gmail.com) as UPI IDs
        domain = clean.split("@", 1)[-1]
        if "." in domain:
            return True

    return False


def apply_context_rules(
    text: str,
    entity_type: str,
    snippet: str,
    start: int,
    end: int,
    base_score: float,
) -> Tuple[float, str | None, DetectionMethod]:
    """Validate context around match, distinguish pattern vs contextual vs NER, and compute score."""
    if entity_type in {"PERSON", "LOCATION"}:
        return base_score, "Named Entity Recognition (spaCy)", "nlp_ner"

    keywords = CONTEXT_KEYWORDS.get(entity_type, [])
    window_start = max(0, start - 65)
    window_end = min(len(text), end + 65)
    window = text[window_start:window_end].lower()

    matched = [kw for kw in keywords if kw in window]
    extra_notes: List[str] = []
    boosted = base_score

    if entity_type == "AADHAAR_NUMBER":
        digits = re.sub(r"\D", "", snippet)
        if passes_verhoeff(digits):
            boosted = min(0.99, boosted + 0.15)
            extra_notes.append("Verhoeff checksum valid")

    if matched:
        boosted = min(0.99, boosted + 0.14)
        extra_notes.append(f"Context match: {', '.join(matched[:2])}")
        return boosted, "; ".join(extra_notes), "contextual"

    if extra_notes:
        return boosted, "; ".join(extra_notes), "pattern"

    return boosted, None, "pattern"


def resolve_overlaps(entities: List[DetectedEntity]) -> List[DetectedEntity]:
    """Remove overlapping detections, prioritizing higher severity, confidence, and span length."""
    ordered = sorted(
        entities,
        key=lambda e: (
            -SEVERITY_RANK.get(e.severity, 0),
            -e.confidence,
            -(e.end - e.start),
            e.start,
        ),
    )
    accepted: List[DetectedEntity] = []
    for candidate in ordered:
        overlaps = any(
            not (candidate.end <= existing.start or candidate.start >= existing.end)
            for existing in accepted
        )
        if not overlaps:
            accepted.append(candidate)

    accepted.sort(key=lambda e: e.start)
    for idx, ent in enumerate(accepted):
        ent.id = f"ent_{idx}"
    return accepted
