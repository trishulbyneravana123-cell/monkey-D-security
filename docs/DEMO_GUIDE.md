# PRIVACYX Hackathon Demonstration & Deployment Guide

## Part 1: Live Hackathon Demo Script (5 Minutes)

### Step 1 — Landing & Live Dashboard
1. Open `http://127.0.0.1:5173`. Highlight the **PRIVACYX** tagline (*Detect. Protect. Encrypt. Secure.*) and the 5-stage protection pipeline.
2. Click **Open Dashboard** (`/dashboard`). Show that statistics start from real SQLite summaries (zero fake data) and the top bar shows `Engine Online`, `NLP: en_core_web_sm`, and `OCR: Tesseract Ready`.

### Step 2 — AI Privacy Firewall & Chrome Extension
1. Navigate to **Privacy Firewall** (`/firewall`).
2. Click **Load Sample Text** to demonstrate real-time debounced detection (`CRITICAL` risk, category badges, masked highlights, and **Redact Input** / **Copy Sanitized Output**).
3. *(Optional)* Load `extension/` unpacked in `chrome://extensions`, toggle **Real-Time Page Monitoring** ON in the popup, and paste sensitive text into a standard web form to show the floating warning banner (while showing password fields are never captured).

### Step 3 — Document Scan → X-Ray → Risk → Shield → Secure Vault
1. Navigate to **AI Scanner** (`/scanner`) and upload a sample PDF or screenshot containing fictional PII (e.g., email, Aadhaar/PAN, AWS key) and metadata. Click **Scan Document**.
2. Open **Digital Privacy X-Ray** (`/xray`) to show masked highlights, location labels (`Page 1`, `Table 1`, or image bounding-box overlays), metadata status, and passive QR checks.
3. Open **Risk Analysis** (`/risk`) to explain the `0–100` score, tier scale, Recharts category breakdown, and factor-by-factor reasoning.
4. Open **Privacy Shield** (`/shield`), select findings, keep **Strip embedded file metadata** checked, and click **Redact Selected** (or **Redact All**). Download the protected file to prove the redacted text is permanently gone.
5. Click **Encrypt & Secure in Vault** (`/vault`). Open **Generate RSA Key Pair** (`RSA-2048`), export the **SPKI Public Key** and **PKCS8 Private Key**, click **Use This Public Key Below**, and click **Encrypt & Secure Document** to download `.privacyx.json`.
6. Scroll to **Decrypt Document**, upload `.privacyx.json`, import the **PKCS8 Private Key**, and click **Verify Tag & Decrypt** to restore the redacted document byte-for-byte. Demonstrate that a wrong key or modified `.privacyx.json` triggers a security rejection with zero plaintext released.

---

## Part 2: Deployment Recommendations

> **Security Note:** PRIVACYX is a college hackathon prototype. Do not claim it is production-secure without a formal third-party security assessment, penetration test, and operational hardening.

### Recommended Hosting Options
- **React Frontend (`frontend/dist`):** Deploy static Vite build to **Vercel**, **Netlify**, or **Cloudflare Pages** over HTTPS, setting `VITE_API_BASE_URL` to your deployed backend API URL.
- **FastAPI Backend (`backend/`):** Deploy in a **Docker container** on **Render**, **Railway**, **Fly.io**, or **AWS ECS/EC2** (include `tesseract-ocr` system package and `python -m spacy download en_core_web_sm` in the container image).

### Pre-Deployment Checklist
- [x] **Debug mode disabled:** `PRIVACYX_DEBUG=false` in `settings.py` and `.env.example`; run `uvicorn` without `--reload`.
- [x] **Environment variables:** Configure `PRIVACYX_ALLOWED_ORIGINS` strictly to your deployed HTTPS frontend origin (avoid `*`).
- [x] **File size limits:** Keep `PRIVACYX_MAX_UPLOAD_MB` bounded (default `25` MB) and enforce reverse-proxy body limits (e.g., Nginx `client_max_body_size 25m`).
- [x] **Temp file cleanup:** Handled per-request via `ephemeral_workdir()`; mount `/tmp` with appropriate disk limits.
- [x] **No secrets in repo:** `.env`, `*.pem`, `*.privacyx.json`, and `*.db` are gitignored and absent from the repository.
- [ ] **HTTPS / TLS:** Terminate TLS at the reverse proxy or hosting platform (required by browsers for Web Crypto API `crypto.subtle` on non-localhost origins).
