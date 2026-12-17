/* PRIVACYX MV3 Background Service Worker — routes text scans strictly to local FastAPI */

const DEFAULT_API_BASE = "http://127.0.0.1:8000";

function isAllowedLocalBase(url) {
  try {
    const u = new URL(url);
    return (
      u.protocol === "http:" &&
      (u.hostname === "127.0.0.1" || u.hostname === "localhost")
    );
  } catch {
    return false;
  }
}

async function getConfig() {
  const stored = await chrome.storage.local.get({
    consentGranted: false,
    enabled: false,
    apiBaseUrl: DEFAULT_API_BASE,
  });
  const apiBaseUrl = isAllowedLocalBase(stored.apiBaseUrl)
    ? stored.apiBaseUrl.replace(/\/+$/, "")
    : DEFAULT_API_BASE;
  return {
    consentGranted: Boolean(stored.consentGranted),
    enabled: Boolean(stored.enabled),
    apiBaseUrl,
  };
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || typeof message !== "object") return false;

  if (message.type === "PRIVACYX_HEALTH") {
    (async () => {
      try {
        const cfg = await getConfig();
        const res = await fetch(`${cfg.apiBaseUrl}/api/health`);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        sendResponse({ ok: true, data, config: cfg });
      } catch (err) {
        sendResponse({
          ok: false,
          error: "Local PRIVACYX FastAPI server is offline (expected on 127.0.0.1:8000).",
        });
      }
    })();
    return true;
  }

  if (message.type === "PRIVACYX_SCAN_TEXT") {
    (async () => {
      try {
        const cfg = await getConfig();
        const text = typeof message.text === "string" ? message.text : "";
        const isManualPopup = Boolean(message.manualPopup);

        if (!isManualPopup && (!cfg.consentGranted || !cfg.enabled)) {
          sendResponse({ ok: false, skipped: true, reason: "consent_or_disabled" });
          return;
        }
        if (text.trim().length < 6) {
          sendResponse({ ok: false, skipped: true, reason: "too_short" });
          return;
        }

        const res = await fetch(`${cfg.apiBaseUrl}/api/scan/text`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: text.slice(0, 50000),
            context_label: isManualPopup ? "chrome-popup" : "chrome-extension-field",
          }),
        });

        if (!res.ok) {
          sendResponse({ ok: false, error: `Backend returned HTTP ${res.status}` });
          return;
        }

        const data = await res.json();
        sendResponse({ ok: true, data });
      } catch {
        sendResponse({
          ok: false,
          error: "Unable to reach local PRIVACYX backend on 127.0.0.1:8000.",
        });
      }
    })();
    return true;
  }

  return false;
});
