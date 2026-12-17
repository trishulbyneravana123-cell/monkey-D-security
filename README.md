# 1. PRIVACYX – AI Privacy Firewall & Digital Privacy X-Ray

**Tagline:** *Detect. Protect. Encrypt. Secure.*

---

## 2. Project Overview

**PRIVACYX** is a local-first privacy protection platform that scans text and documents (`PDF`, `DOCX`, `TXT`, `PNG`, `JPG`, `JPEG`) for sensitive personal, Indian, financial, and security identifiers, calculates an explainable `0–100` privacy risk score, irreversibly redacts selected findings, and secures protected documents using client-side **RSA-OAEP (SHA-256) + AES-256-GCM** hybrid cryptography.

## 3. Problem Statement

Users routinely share resumes, ID proofs, invoices, screenshots, and AI prompts containing Aadhaar/PAN numbers, bank details, emails, phone numbers, API keys, and hidden file metadata (EXIF GPS, author names). Existing tools either send sensitive content to external cloud APIs, apply reversible black boxes over PDFs instead of true redaction, or lack an integrated end-to-end encryption workflow.

## 4. Proposed Solution

PRIVACYX combines five local-first security modules into one unified workflow (**Scan → Analyze Risk → Redact → Encrypt → Download**), plus a real-time **AI Privacy Firewall** web composer and **Manifest V3 Chrome Extension** powered by the same local FastAPI detection engine.

## 5. Main Features

- **AI Privacy Firewall:** Real-time debounced sensitive-data detection before sharing prompts or messages (Web UI + MV3 Chrome Extension).
- **Digital Privacy X-Ray:** Multi-format scanner (`PDF`, `DOCX`, `TXT`, `PNG`, `JPG`, `JPEG`) with Tesseract OCR, OpenCV QR decoding, and PDF/DOCX/EXIF metadata inspection.
- **Privacy Risk Scoring:** Deterministic `0–100` score (`LOW`, `MODERATE`, `HIGH`, `CRITICAL`) without double-counting duplicates, paired with natural-language explanations and recommendations.
- **Privacy Shield:** Irreversible redaction of underlying PDF streams/pixels, DOCX split XML runs, TXT spans, and raster image pixels, plus metadata and QR stripping.
- **Secure Vault:** Client-side Web Crypto hybrid encryption (`AES-256-GCM` + `RSA-OAEP SHA-256`) and authenticated decryption with AAD integrity verification.
- **Dashboard, Scan History & Privacy Center:** Live non-sensitive telemetry backed by SQLite (zero raw PII or original documents stored).

## 6. Technology Stack

- **Frontend:** React 18, Vite, JavaScript, Tailwind CSS v4, React Router (`react-router-dom`), Lucide React, Axios, Recharts, Web Crypto API.
- **Backend:** Python 3.12, FastAPI, Uvicorn, Pydantic v2, `aiosqlite`.
- **Detection & NLP:** Microsoft Presidio (`presidio-analyzer`), `spaCy` (`en_core_web_sm`), custom regex & contextual rules.
- **Document Processing & OCR:** PyMuPDF (`pymupdf`), `python-docx`, Tesseract OCR (`pytesseract`), OpenCV (`opencv-python-headless`), Pillow, `chardet`.
- **Chrome Extension:** Manifest V3 (`storage` + localhost-scoped `host_permissions`).

## 7. System Architecture

```mermaid
flowchart LR
  User["User / Browser"] --> UI["React + Vite Frontend (:5173)"]
  Ext["Chrome Extension (MV3)"] -->|"POST /api/scan/text"| API["FastAPI Backend (:8000)"]
  UI -->|"REST /api/*"| API
  API --> DocProc["Document & OCR Pipeline<br/>(PyMuPDF, python-docx, Tesseract, OpenCV)"]
  DocProc --> Detect["Detection Engine<br/>(Presidio + spaCy + Regex + Context)"]
  Detect --> Risk["Risk Scorer (0-100)"]
  API --> Shield["True Redaction Engine<br/>(PDF, DOCX, TXT, Image)"]
  API --> DB["SQLite Safe Summaries<br/>(No Raw PII / No Keys)"]
  UI -->|"100% Client-Side Web Crypto"| Vault["Secure Vault<br/>AES-256-GCM + RSA-OAEP SHA-256"]
```

Additional diagrams and component details are in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## 8. Folder Structure

```text
cognix hackathon/
├── .env.example
├── .gitignore
├── README.md
├── docs/
│   ├── ARCHITECTURE.md
│   ├── API_DOCUMENTATION.md
│   ├── DEMO_GUIDE.md
│   └── TESTING_REPORT.md
├── backend/
│   ├── .env.example
│   ├── requirements.txt
│   ├── tests/
│   │   ├── test_detection_engine.py
│   │   ├── test_privacyx.py
│   │   ├── test_risk_scoring.py
│   │   ├── test_security_audit.py
│   │   ├── test_xray_module.py
│   │   └── verify_full_stack_e2e.mjs
│   └── app/
│       ├── main.py                  # FastAPI entry point
│       ├── api/                     # Modular API routes
│       ├── config/                  # Settings & environment config
│       ├── schemas/                 # Pydantic request/response models
│       ├── services/
│       │   ├── cryptography/        # Hybrid crypto policy specification
│       │   ├── detection/           # Presidio + spaCy + custom regex/context
│       │   ├── documents/           # PDF, DOCX, TXT processors
│       │   ├── metadata/            # PDF, DOCX, EXIF inspector
│       │   ├── ocr/                 # OpenCV + pytesseract OCR
│       │   ├── qr/                  # OpenCV QR code scanner
│       │   ├── redaction/           # Irreversible PDF/DOCX/TXT/Image redactors
│       │   ├── risk/                # 0-100 deterministic risk scorer
│       │   └── storage/             # Safe SQLite summary repository
│       └── utils/                   # File validation, error handlers, logging, temp workspaces
├── frontend/
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx                  # React Router routes
│       ├── main.jsx                 # Frontend entry point
│       ├── assets/                  # Logo & static assets
│       ├── components/              # Reusable UI, Firewall, Risk, Vault, X-Ray components
│       ├── hooks/                   # useWorkflow, useHealth, useDebouncedValue
│       ├── layouts/                 # MainLayout (Sidebar + Topbar)
│       ├── pages/                   # 10 application pages
│       ├── services/                # privacyxApi.js (Axios client)
│       └── utils/                   # Formatters & Web Crypto hybrid encryption/decryption
└── extension/
    ├── manifest.json                # Chrome Manifest V3
    ├── background.js
    ├── content.js
    ├── popup.html / popup.css / popup.js
    ├── lib/fieldPolicy.js
    └── tests/extensionPolicy.test.mjs
```

## 9. Installation Instructions

### Prerequisites
- **Python 3.11 or 3.12**
- **Node.js 20+** (`npm.cmd` on Windows PowerShell if script execution policy restricts `npm.ps1`)
- **Tesseract OCR** (`winget install -e --id UB-Mannheim.TesseractOCR` on Windows)

### Setup
```powershell
# 1. Backend virtual environment & dependencies
cd backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m spacy download en_core_web_sm

# 2. Frontend dependencies
cd ..\frontend
npm.cmd install
```

## 10. Frontend Startup Commands

```powershell
cd frontend
npm.cmd run dev -- --host 127.0.0.1 --port 5173
```
Open `http://127.0.0.1:5173` in your browser.

## 11. Backend Startup Commands

```powershell
# Development (auto-reload)
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload

# Production-style (no reload, debug disabled)
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```
Swagger UI is available at `http://127.0.0.1:8000/docs`.

## 12. Environment Configuration

Copy `.env.example` (or `backend/.env.example`) to `backend/.env` when overriding defaults:

| Variable | Default | Purpose |
|---|---|---|
| `PRIVACYX_ENVIRONMENT` | `production` | Runtime environment label |
| `PRIVACYX_DEBUG` | `false` | Must remain `false` in production |
| `PRIVACYX_MAX_UPLOAD_MB` | `25` | Maximum upload size enforced by backend |
| `PRIVACYX_ALLOWED_ORIGINS` | `http://localhost:5173,http://127.0.0.1:5173` | Allowed CORS frontend origins |
| `PRIVACYX_SQLITE_PATH` | `./privacyx_summaries.db` | SQLite path for safe scan summaries only |
| `PRIVACYX_SPACY_MODEL` | `en_core_web_sm` | Local spaCy NER model |
| `PRIVACYX_TESSERACT_CMD` | `""` | Optional explicit path to `tesseract.exe` |
| `VITE_API_BASE_URL` | `/api` | Frontend Axios base URL |

## 13. Detection Engine Explanation

[backend/app/services/detection](backend/app/services/detection/engine.py) combines **Microsoft Presidio**, **spaCy (`en_core_web_sm`)**, custom `PatternRecognizer` regexes, and contextual validation rules across:
- **Personal:** `PERSON`, `EMAIL_ADDRESS`, `PHONE_NUMBER` (including `+91` & contextual Indian mobiles), `PHYSICAL_ADDRESS`, `IP_ADDRESS`
- **Indian Identifiers:** `AADHAAR_NUMBER` (with optional Verhoeff checksum confidence boost), `PAN_NUMBER`, `IFSC_CODE`, `UPI_ID`
- **Financial:** `CREDIT_CARD`, `BANK_ACCOUNT_NUMBER`, `IBAN_CODE`
- **Security:** `API_KEY`, `ACCESS_TOKEN` (JWT/Bearer), `PASSWORD_SECRET`, `PRIVATE_KEY`, `DB_CONNECTION_STRING`

`is_likely_false_positive` suppresses common noise (e.g., `v1.2.3.4`, `Order #234567890123`, `password = true`, normal emails duplicated as UPI), and `resolve_overlaps` ensures non-overlapping spans.

## 14. OCR and Document Processing Explanation

- **PDF (`pdf_processor.py`):** Extracts native text and PDF point bounding boxes (`pymupdf`), preserves page numbers, and automatically renders low-text pages (`<25` chars) to PNG for Tesseract OCR fallback + coordinate mapping.
- **DOCX (`docx_processor.py`):** Extracts headers, footers, paragraphs, and table cells while tracking exact structural locations (`Paragraph N`, `Table T, Row R, Col C`).
- **TXT (`txt_processor.py`):** Decodes UTF-8 safely with `chardet` fallback.
- **Images (`ocr_service.py`):** Preprocesses `PNG`/`JPG`/`JPEG` via OpenCV grayscale/upscaling/median-blur and runs `pytesseract` word-level bounding-box OCR.
- **Metadata (`inspector.py`) & QR (`qr_scanner.py`):** Distinguishes `present`, `absent`, and `unavailable` metadata; decodes QR payloads passively without opening URLs.

## 15. Risk Scoring Explanation

[scorer.py](backend/app/services/risk/scorer.py) computes a deterministic `0–100` score:
- **Tiers:** `0–24 LOW`, `25–49 MODERATE`, `50–74 HIGH`, `75–100 CRITICAL`.
- **Factors:** Entity severity, detection confidence, unique finding count (duplicate `(entity_type, value)` occurrences are deduplicated and never counted multiple times), category impact weights, multi-category combination bonuses, risky metadata (`+4` each, max `12`), and sensitive QR codes (`+8` each, max `15`).

## 16. Actual Redaction Workflow

[backend/app/services/redaction](backend/app/services/redaction/pdf_redactor.py) performs irreversible byte-level removal (not visual overlays):
- **PDF:** `page.add_redact_annot(...)` + `page.apply_redactions(images=pymupdf.PDF_REDACT_IMAGE_PIXELS)` + `garbage=4, deflate=True, clean=True` + optional Info/XMP metadata removal.
- **DOCX:** Replaces targeted substrings across split `<w:r>` XML runs in paragraphs, tables, headers, and footers, optionally clearing `core_properties`.
- **TXT:** Replaces exact character spans in reverse order.
- **Images:** Overwrites pixel regions with solid black `(0, 0, 0)` and strips EXIF chunks when enabled.

## 17. RSA and AES Hybrid Encryption Explanation

Executed 100% locally in browser memory via Web Crypto API (`frontend/src/utils/crypto/`):
1. Import or generate an **RSA-2048** or **RSA-3072** (`RSA-OAEP`, `SHA-256`) key pair (`SPKI` public PEM / `PKCS8` private PEM).
2. Generate a fresh CSPRNG **AES-256** key and a unique **96-bit (12-byte)** AES-GCM nonce per encryption.
3. Serialize package metadata (`packageVersion`, `format`, `algorithm`, `file`, `nonce`, `createdAt`) canonically as **AES-GCM Additional Authenticated Data (AAD)**.
4. Encrypt the protected document bytes using **AES-256-GCM** (`128-bit` auth tag) and wrap the AES key using the recipient's RSA public key (`RSA-OAEP SHA-256`).
5. Export a `.privacyx.json` package containing ciphertext, `authTag`, `encryptedAesKey`, `nonce`, `algorithm`, `packageVersion`, and file metadata.

> **Note:** Encryption protects confidentiality, but does not strip internal document metadata—always enable metadata stripping in Privacy Shield first.

## 18. Decryption Workflow

1. Recipient uploads `.privacyx.json` and provides their **PKCS8 PEM** private key locally (kept only in browser RAM).
2. Package structure, version, algorithm metadata, 12-byte nonce, and 16-byte tag are validated.
3. **RSA-OAEP (SHA-256)** unwraps the AES-256 key; **AES-256-GCM** verifies the authentication tag and AAD metadata.
4. On success, the **protected/redacted** document is released byte-for-byte. On mismatch or tampering, decryption fails cleanly and **zero plaintext is released**.

## 19. Chrome Extension Installation

See [extension/README.md](extension/README.md) for full details:
1. Start the backend (`127.0.0.1:8000`).
2. Open `chrome://extensions`, enable **Developer mode**, click **Load unpacked**, and select `extension/`.
3. Open the extension popup and explicitly toggle **Real-Time Page Monitoring** ON.

## 20. Testing Instructions

```powershell
# Backend tests (32 tests)
cd backend
.\.venv\Scripts\python.exe -m pytest -v

# Frontend Web Crypto & UI tests (13 tests) + production build
cd ..\frontend
npm.cmd test
npm.cmd run build

# Chrome Extension unit tests (4 tests)
cd ..
node --test extension/tests/extensionPolicy.test.mjs
```

See [docs/TESTING_REPORT.md](docs/TESTING_REPORT.md) for the complete executed audit report.

## 21. Security Considerations

- Local-only AI/OCR processing; zero document contents sent to external AI services.
- Private keys are never uploaded to FastAPI, never stored in `localStorage`, and never logged.
- Uploaded files are validated by size and magic bytes, stored under UUID temp filenames inside auto-cleaned `ephemeral_workdir()` scopes, and never retained permanently.
- `presidio-analyzer` `DEBUG` context-token logging is clamped to `WARNING` with `PrivacySafeFilter` active.
- *Disclaimer:* This project is an academic hackathon prototype and has not undergone a formal third-party penetration test; it must not be claimed production-secure without an independent security assessment.

## 22. Known Limitations

- DOCX embedded images/floating text boxes are not pixel-redacted (only XML text runs in paragraphs, tables, headers, and footers).
- Automated detection uses ML/regex heuristics and cannot guarantee 100% recall or zero false positives.
- `npm audit` reports 6 advisories confined to frontend `devDependencies` (`vite`/`vitest`/`esbuild`/`tinypool`); production runtime dependencies have 0 advisories.

## 23. Future Improvements

- Add DOCX embedded-image OCR & pixel redaction.
- Add multi-recipient RSA key wrapping inside a single `.privacyx.json` package.
- Add optional hardware-backed key storage / WebAuthn wrapping and Publish Chrome Extension to Web Store.
- Upgrade `vite`/`vitest` dev toolchain to major versions resolving dev-dependency advisories.
