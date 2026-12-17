const engineBadge = document.getElementById("engineBadge");
const toggleEl = document.getElementById("toggleMonitoring");
const quickTextEl = document.getElementById("quickText");
const scanNowBtn = document.getElementById("scanNowBtn");
const clearBtn = document.getElementById("clearBtn");
const quickResultEl = document.getElementById("quickResult");

function refreshHealth() {
  chrome.runtime.sendMessage({ type: "PRIVACYX_HEALTH" }, (res) => {
    if (res?.ok) {
      engineBadge.textContent = "Local Engine Ready";
      engineBadge.className = "badge badge-ok";
    } else {
      engineBadge.textContent = "Backend Offline";
      engineBadge.className = "badge badge-warn";
    }
  });
}

chrome.storage.local.get({ consentGranted: false, enabled: false }, (cfg) => {
  toggleEl.checked = Boolean(cfg.consentGranted && cfg.enabled);
});

toggleEl.addEventListener("change", () => {
  const checked = toggleEl.checked;
  chrome.storage.local.set({
    consentGranted: checked,
    enabled: checked,
  });
});

scanNowBtn.addEventListener("click", () => {
  const text = quickTextEl.value || "";
  if (text.trim().length < 6) {
    quickResultEl.classList.remove("hidden");
    quickResultEl.textContent = "Enter at least 6 characters to scan locally.";
    return;
  }

  quickResultEl.classList.remove("hidden");
  quickResultEl.textContent = "Scanning via local FastAPI...";

  chrome.runtime.sendMessage(
    { type: "PRIVACYX_SCAN_TEXT", text, manualPopup: true },
    (res) => {
      if (!res?.ok) {
        quickResultEl.textContent = res?.error || "Unable to scan.";
        return;
      }
      const entities = res.data.entities || [];
      const risk = res.data.risk || {};
      if (!entities.length) {
        quickResultEl.textContent = "Clear: No sensitive information detected (Risk 0/100).";
        return;
      }
      const masked = entities.map((e) => `${e.entity_type}: ${e.masked_preview}`).join(" | ");
      quickResultEl.textContent = `Risk ${risk.score}/100 (${risk.level}) — ${entities.length} finding(s): ${masked}`;
    }
  );
});

clearBtn.addEventListener("click", () => {
  quickTextEl.value = "";
  quickResultEl.textContent = "";
  quickResultEl.classList.add("hidden");
});

refreshHealth();
