# PRIVACYX API Documentation

Interactive Swagger UI is served at `http://127.0.0.1:8000/docs` and ReDoc at `http://127.0.0.1:8000/redoc`.

## Endpoints

### `GET /api/health`
Returns service readiness and local NLP/OCR availability.
- **200 Response:**
```json
{
  "status": "ok",
  "app": "PRIVACYX",
  "version": "1.0.0",
  "spacy_loaded": true,
  "spacy_model": "en_core_web_sm",
  "tesseract_available": true,
  "local_only": true
}
```

### `POST /api/scan`
Scans an uploaded file (`PDF`, `DOCX`, `TXT`, `PNG`, `JPG`, `JPEG`) locally in an ephemeral workspace.
- **Request:** `multipart/form-data` with `file`.
- **200 Response (`XRayScanResponse`):** Returns `scan_id`, `file_type`, sanitized `file_name`, `file_size_bytes`, `page_count`, `ocr_used`, `extracted_text`, `entities` (`entity_type`, `detected_value`, `masked_preview`, `start`, `end`, `confidence`, `severity`, `detection_method`, `explanation`, `location_label`, `page`, `bbox`), `metadata`, `metadata_status` (`present` | `absent` | `unavailable`), `metadata_status_note`, `qr_findings`, `image_dimensions`, and `risk`.
- **Error Responses:** `400` (empty file), `413` (exceeds `PRIVACYX_MAX_UPLOAD_MB`), `415` (unsupported file type), `422` (`CORRUPTED_FILE`).

### `POST /api/scan/text`
Scans plain text for the AI Privacy Firewall and Chrome Extension.
- **Request JSON:** `{ "text": "...", "context_label": "web-composer" }`
- **200 Response (`FirewallScanResponse`):** `{ "entities": [...], "risk": {...}, "sanitized_text": "..." }`

### `POST /api/redact`
Applies irreversible redaction to selected entities and optional metadata/QR stripping.
- **Request:** `multipart/form-data` with `file` and `payload` JSON string (`scan_id`, `targets`, `replacement_label`, `strip_metadata`, `redact_qr_codes`).
- **200 Response:** Binary protected document stream with `Content-Disposition`, `X-PrivacyX-Protected: true`, and `X-PrivacyX-Output-Name`.

### `POST /api/metadata`
Inspects embedded metadata (`PDF`, `DOCX`, `Image`, `TXT`) and flags privacy risks.
- **Request:** `multipart/form-data` with `file`.
- **200 Response (`MetadataInspectResponse`):** `metadata`, `metadata_status`, `metadata_status_note`, `risky_field_count`, `note`.

### `POST /api/risk/analyze`
Computes a `0–100` privacy risk score from `text` or pre-extracted `entities`/`metadata`/`qr_findings`.
- **200 Response (`RiskAnalysis`):** `score`, `level`, `summary`, `factors`, `recommendations`, `category_counts`.

### `GET /api/dashboard/stats`
Aggregates `total_documents_scanned`, `total_sensitive_detected`, `documents_protected`, `average_risk_score`, `risk_distribution`, and `recent_scans` from SQLite.

### `GET /api/scan/history` & `DELETE /api/scan/history/{scan_id}`
Lists or deletes privacy-safe scan summaries (no raw document contents or PII stored).

### `GET /api/settings` & `PUT /api/settings`
Reads or updates non-sensitive local preferences (`default_rsa_bits`, `strip_metadata_by_default`, `firewall_realtime_enabled`).

## Standardized Error Shape
```json
{
  "detail": "Sanitized human-readable message",
  "error": {
    "code": "CORRUPTED_FILE",
    "message": "Sanitized human-readable message",
    "status": 422
  }
}
```
Internal server filesystem paths and stack traces are never exposed in responses.
