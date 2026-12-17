# PRIVACYX — AI Privacy Firewall Chrome Extension (Manifest V3)

The PRIVACYX Chrome Extension monitors supported non-password text inputs and paste events on web pages and reuses the **same local FastAPI detection engine** (`POST http://127.0.0.1:8000/api/scan/text`) as the PRIVACYX web application.

## Privacy & Consent Guarantees

- **Explicit Opt-In:** Real-time page monitoring is **disabled by default** until you open the extension popup and toggle **Real-Time Page Monitoring** on.
- **No Sensitive Browser Field Capture:** Automatically skips `password`, `hidden`, `cc-number`, `cvv`, `otp`, `pin`, and `autocomplete="current-password"` / `"new-password"` fields.
- **No History Collection & Minimal Permissions:** Uses only `"storage"` and scoped `host_permissions` (`127.0.0.1:8000` / `localhost:8000`). Never accesses `chrome.history`, `tabs`, or `cookies`.
- **Non-Blocking:** Never blocks form submissions or edits your text automatically. All redactions or clearing occur **only** when you click **Redact in Field** or **Clear Field**.

---

## Installation Steps (Unpacked Chrome Extension)

1. Start the local PRIVACYX FastAPI backend:
   ```powershell
   cd backend
   .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
   ```
2. Open Google Chrome and navigate to `chrome://extensions`.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** and select the `extension` folder inside this repository (`...\cognix hackathon\extension`).
5. Pin **PRIVACYX — AI Privacy Firewall** from the Chrome Extensions toolbar.

---

## Testing the Extension

### Automated Extension Unit Tests
From the project root:
```powershell
node --test extension/tests/extensionPolicy.test.mjs
```

### Live Browser Testing
1. Click the **PRIVACYX** extension icon in Chrome and confirm the badge shows **Local Engine Ready**.
2. Toggle **Real-Time Page Monitoring** **ON** (grants explicit consent for non-password field scanning).
3. Test **Quick Local Text Check** inside the popup with sample text such as:
   `Contact alice@example.com or AWS key AKIAIOSFODNN7EXAMPLE`
   and verify it returns the risk score and masked previews.
4. Open any standard web form or text area (e.g., an online notepad or AI chat prompt box) and type or paste sensitive text.
5. Wait ~450ms (debounced): a floating **PRIVACYX FIREWALL WARNING** card appears with the risk score, entity categories, masked previews, and **Redact in Field** / **Clear Field** / **Dismiss** buttons.
6. Verify that `<input type="password">` fields do **not** trigger scans or warnings.
