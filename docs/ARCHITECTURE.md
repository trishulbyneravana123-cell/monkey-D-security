# PRIVACYX System Architecture

## End-to-End Component Diagram

```mermaid
flowchart TB
  subgraph Client["Browser (100% Client-Side Cryptographic Boundary)"]
    UI["React + Vite + Tailwind UI<br/>(10 Pages via React Router)"]
    WC["Web Crypto API<br/>RSA-OAEP SHA-256 + AES-256-GCM"]
    RAM["In-Memory WorkflowContext<br/>(Original File, Protected Blob, Ephemeral Keys)"]
    EXT["Chrome Extension MV3<br/>(Opt-in Field Monitor)"]
    UI <--> RAM
    RAM <--> WC
  end

  subgraph Server["Local FastAPI Backend (127.0.0.1:8000)"]
    API["FastAPI Routers + Error Handlers + File Validator"]
    TMP["Ephemeral Temp Workspace (UUID filenames, auto-deleted)"]
    EXT_PIPE["Extractors: PyMuPDF, python-docx, Tesseract OCR, OpenCV QR, Metadata"]
    DET["Detection Engine: Presidio + spaCy + Custom Regex + Context Rules"]
    RISK["Deterministic Risk Scorer (0-100)"]
    RED["True Redaction Engine (PDF/DOCX/TXT/Image)"]
    SQL["SQLite (Safe Summaries & Settings ONLY)"]

    API --> TMP
    TMP --> EXT_PIPE --> DET --> RISK
    TMP --> RED
    API --> SQL
  end

  UI -->|"HTTPS/HTTP Multipart & JSON"| API
  EXT -->|"POST /api/scan/text (localhost only)"| API
```

## Hybrid Encryption & Decryption Sequence

```mermaid
sequenceDiagram
  participant U as Sender Browser
  participant B as FastAPI Backend
  participant V as Web Crypto Vault
  participant R as Recipient Browser

  U->>B: Upload Document (POST /api/scan)
  B-->>U: Entities, Metadata, QR, 0-100 Risk Score (temp deleted)
  U->>B: Selected Targets + Strip Metadata (POST /api/redact)
  B-->>U: Genuinely Redacted Document Blob (temp deleted)
  U->>V: Protected Blob + Recipient SPKI Public Key
  V->>V: Generate CSPRNG AES-256 Key + 96-bit Nonce + AAD
  V->>V: AES-256-GCM Encrypt + RSA-OAEP Wrap AES Key
  V-->>R: Downloadable .privacyx.json Package
  R->>R: Import Local PKCS8 Private Key (RAM only)
  R->>R: RSA-OAEP Unwrap + AES-256-GCM Verify Tag & AAD
  R-->>R: Verified Decrypted Protected Document (or Security Rejection)
```

## Security Boundaries
1. **No Private Keys on Backend:** All RSA key generation, private-key imports, and decryption happen strictly inside `window.crypto.subtle`.
2. **Ephemeral Server Processing:** Uploaded files never use user-supplied filenames on disk and are removed immediately when each request exits `ephemeral_workdir()`.
3. **Zero PII Persistence:** SQLite stores only `scan_id`, timestamp, file type, sanitized display name, risk score, category counts, and `protection_status`.
