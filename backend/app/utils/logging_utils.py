"""Privacy-safe logging helpers.

Never log raw document text, detected PII values, or cryptographic keys.
"""

from __future__ import annotations

import logging
import re

_REDACT_PATTERNS = [
    re.compile(r"-----BEGIN [A-Z0-9 ]+-----.*?-----END [A-Z0-9 ]+-----", re.DOTALL),
    re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"),
    re.compile(r"\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{12,}\b"),
    re.compile(r"\bAKIA[0-9A-Z]{16}\b"),
    re.compile(r"\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9._-]{8,}\.[A-Za-z0-9._-]{8,}\b"),
    re.compile(r"\b[A-Z]{5}[0-9]{4}[A-Z]\b"),
    re.compile(r"\b[2-9][0-9]{3}[\s-][0-9]{4}[\s-][0-9]{4}\b"),
    re.compile(r"(?i)\b(?:password|passwd|pwd|secret|token)\s*[:=]\s*[^\s,;]+"),
]


def sanitize_log_text(message: str) -> str:
    """Scrub accidental secrets or PII patterns from diagnostic strings."""
    cleaned = message
    for pattern in _REDACT_PATTERNS:
        cleaned = pattern.sub("[REDACTED]", cleaned)
    return cleaned


class PrivacySafeFilter(logging.Filter):
    """Logging filter that ensures sensitive patterns are masked before emission."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = sanitize_log_text(record.msg)
        return True


def get_logger(name: str) -> logging.Logger:
    """Create or retrieve a configured privacy-safe logger."""
    logger = logging.getLogger(name)
    if not logger.handlers:
        handler = logging.StreamHandler()
        formatter = logging.Formatter(
            "%(asctime)s [%(levelname)s] %(name)s: %(message)s"
        )
        handler.setFormatter(formatter)
        handler.addFilter(PrivacySafeFilter())
        logger.addHandler(handler)
        logger.setLevel(logging.INFO)
    return logger
