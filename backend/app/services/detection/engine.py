"""Unified detection engine combining Microsoft Presidio, spaCy, custom regex, and contextual rules."""

from __future__ import annotations

import logging
from typing import List, Optional, Set
from presidio_analyzer import AnalyzerEngine, PatternRecognizer
from presidio_analyzer.nlp_engine import NlpEngineProvider

from app.config import settings
from app.schemas.scan import DetectedEntity, SourceChannel
from app.services.detection.context_rules import (
    apply_context_rules,
    get_entity_meta,
    is_likely_false_positive,
    mask_value,
    resolve_overlaps,
)
from app.services.detection.recognizers import build_custom_recognizers
from app.utils.logging_utils import PrivacySafeFilter, get_logger

# Prevent Presidio's LemmaContextAwareEnhancer from logging raw context tokens at DEBUG level
_presidio_logger = logging.getLogger("presidio-analyzer")
_presidio_logger.setLevel(logging.WARNING)
_presidio_logger.addFilter(PrivacySafeFilter())

logger = get_logger(__name__)

TARGET_ENTITIES: List[str] = [
    # Security Information
    "PRIVATE_KEY",
    "API_KEY",
    "ACCESS_TOKEN",
    "DB_CONNECTION_STRING",
    "PASSWORD_SECRET",
    # Financial Information
    "CREDIT_CARD",
    "BANK_ACCOUNT_NUMBER",
    "US_BANK_NUMBER",
    "IBAN_CODE",
    # Indian Identifiers
    "AADHAAR_NUMBER",
    "PAN_NUMBER",
    "IFSC_CODE",
    "UPI_ID",
    # Government & Personal Information
    "US_SSN",
    "US_PASSPORT",
    "US_DRIVER_LICENSE",
    "EMAIL_ADDRESS",
    "PHONE_NUMBER",
    "PHYSICAL_ADDRESS",
    "IP_ADDRESS",
    "PERSON",
    "LOCATION",
]

MIN_SCORE_BY_ENTITY = {
    "PERSON": 0.65,
    "LOCATION": 0.72,
    "AADHAAR_NUMBER": 0.65,
    "PAN_NUMBER": 0.70,
    "IFSC_CODE": 0.72,
    "UPI_ID": 0.54,
    "PHONE_NUMBER": 0.54,
    "BANK_ACCOUNT_NUMBER": 0.50,
    "US_BANK_NUMBER": 0.50,
}


class PrivacyDetectionEngine:
    """Reusable, local-only wrapper around Presidio AnalyzerEngine + custom rules."""

    def __init__(self) -> None:
        self.spacy_loaded = False
        self.spacy_model_name = settings.spacy_model
        self.analyzer = self._build_analyzer()

    def _build_analyzer(self) -> AnalyzerEngine:
        custom_recognizers = build_custom_recognizers()
        try:
            nlp_config = {
                "nlp_engine_name": "spacy",
                "models": [{"lang_code": "en", "model_name": self.spacy_model_name}],
            }
            provider = NlpEngineProvider(nlp_configuration=nlp_config)
            nlp_engine = provider.create_engine()
            analyzer = AnalyzerEngine(nlp_engine=nlp_engine, supported_languages=["en"])
            self.spacy_loaded = True
            logger.info("Initialized Presidio AnalyzerEngine with spaCy model %s", self.spacy_model_name)
        except Exception as exc:
            logger.warning(
                "Falling back to default Presidio NLP configuration (%s): %s",
                self.spacy_model_name,
                type(exc).__name__,
            )
            analyzer = AnalyzerEngine(supported_languages=["en"])

        for recognizer in custom_recognizers:
            analyzer.registry.add_recognizer(recognizer)
        return analyzer

    def register_custom_recognizer(self, recognizer: PatternRecognizer) -> None:
        """Allow modules or plugins to add custom pattern recognizers at runtime."""
        self.analyzer.registry.add_recognizer(recognizer)

    def detect(
        self,
        text: str,
        source: SourceChannel = "text",
        score_threshold: float = 0.40,
        allowed_entities: Optional[Set[str]] = None,
    ) -> List[DetectedEntity]:
        """Run detection across text and return resolved, non-overlapping entities."""
        if not text or not text.strip():
            return []

        entities_to_check = (
            [e for e in TARGET_ENTITIES if e in allowed_entities]
            if allowed_entities
            else TARGET_ENTITIES
        )

        results = self.analyzer.analyze(
            text=text,
            language="en",
            entities=entities_to_check,
            score_threshold=score_threshold,
        )

        raw_entities: List[DetectedEntity] = []
        for idx, res in enumerate(results):
            snippet = text[res.start : res.end]
            if not snippet.strip():
                continue

            if is_likely_false_positive(text, res.entity_type, snippet, res.start, res.end):
                continue

            boosted_score, reason, method = apply_context_rules(
                text=text,
                entity_type=res.entity_type,
                snippet=snippet,
                start=res.start,
                end=res.end,
                base_score=float(res.score),
            )

            min_required = MIN_SCORE_BY_ENTITY.get(res.entity_type, score_threshold)
            if boosted_score < min_required:
                continue

            category, severity, base_explanation = get_entity_meta(res.entity_type)
            method_note = (
                "Detected via contextual validation rule."
                if method == "contextual"
                else (
                    "Detected via spaCy NLP entity model."
                    if method == "nlp_ner"
                    else "Detected via pattern matching."
                )
            )
            explanation = f"{base_explanation} ({method_note})"

            raw_entities.append(
                DetectedEntity(
                    id=f"raw_{idx}",
                    entity_type=res.entity_type,
                    category=category,
                    severity=severity,
                    confidence=round(boosted_score, 3),
                    start=res.start,
                    end=res.end,
                    masked_preview=mask_value(res.entity_type, snippet),
                    detected_value=snippet,
                    text_value=snippet,
                    explanation=explanation,
                    detection_method=method,
                    source=source,
                    context_reason=reason,
                )
            )

        return resolve_overlaps(raw_entities)

    @staticmethod
    def sanitize_text(text: str, entities: List[DetectedEntity]) -> str:
        """Replace detected spans in plain text with typed redaction placeholders."""
        if not entities:
            return text
        output = text
        for ent in sorted(entities, key=lambda e: e.start, reverse=True):
            placeholder = f"[REDACTED:{ent.entity_type}]"
            output = output[: ent.start] + placeholder + output[ent.end :]
        return output


_engine_singleton: Optional[PrivacyDetectionEngine] = None


def get_detection_engine() -> PrivacyDetectionEngine:
    """Lazy singleton accessor for the detection engine."""
    global _engine_singleton
    if _engine_singleton is None:
        _engine_singleton = PrivacyDetectionEngine()
    return _engine_singleton
