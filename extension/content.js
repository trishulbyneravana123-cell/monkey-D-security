(function () {
  "use strict";

  // Avoid double-scanning inside the PRIVACYX web application itself
  if (
    (window.location.hostname === "127.0.0.1" || window.location.hostname === "localhost") &&
    window.location.port === "5173"
  ) {
    return;
  }

  const Policy = window.PrivacyXFieldPolicy;
  if (!Policy) return;

  const DEBOUNCE_MS = 450;
  let debounceTimer = null;
  let activeElement = null;
  let requestSeq = 0;
  let lastScanResult = null;
  let bannerHost = null;
  let shadowRoot = null;

  function ensureBannerHost() {
    if (bannerHost && shadowRoot) return;
    bannerHost = document.createElement("div");
    bannerHost.id = "privacyx-firewall-banner-host";
    bannerHost.style.cssText =
      "position:fixed;bottom:18px;right:18px;z-index:2147483647;max-width:380px;font-family:Inter,system-ui,sans-serif;";
    shadowRoot = bannerHost.attachShadow({ mode: "open" });
    document.documentElement.appendChild(bannerHost);
  }

  function hideBanner() {
    if (bannerHost) {
      bannerHost.remove();
      bannerHost = null;
      shadowRoot = null;
    }
    if (activeElement && activeElement.dataset) {
      activeElement.style.outline = activeElement.dataset.pxPrevOutline || "";
    }
  }

  function renderWarning(el, scanData) {
    const entities = scanData?.entities || [];
    if (!entities.length) {
      hideBanner();
      return;
    }

    ensureBannerHost();
    lastScanResult = scanData;

    if (el && el.style) {
      if (!el.dataset.pxPrevOutline) {
        el.dataset.pxPrevOutline = el.style.outline || "";
      }
      el.style.outline =
        scanData.risk?.score >= 50 ? "2px solid #f43f5e" : "2px solid #f59e0b";
    }

    const categories = Object.keys(scanData.risk?.category_counts || {})
      .map((c) => c.replace("_", " "))
      .join(", ");

    const entityRows = entities
      .slice(0, 4)
      .map(
        (ent) => `
          <div class="px-item">
            <span class="px-type">${escapeHtml(ent.entity_type)}</span>
            <span class="px-val">${escapeHtml(ent.masked_preview || "[MASKED]")}</span>
          </div>`
      )
      .join("");

    shadowRoot.innerHTML = `
      <style>
        .px-card {
          background: #070e1d;
          color: #f1f5f9;
          border: 1px solid rgba(34, 211, 238, 0.45);
          border-radius: 14px;
          padding: 14px;
          box-shadow: 0 12px 32px rgba(2, 6, 23, 0.75), 0 0 22px rgba(6, 182, 212, 0.22);
          font-size: 12px;
          line-height: 1.45;
        }
        .px-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 6px; }
        .px-brand { font-weight: 800; color: #22d3ee; letter-spacing: 0.04em; font-size: 11px; }
        .px-badge { padding: 2px 8px; border-radius: 999px; font-weight: 700; font-size: 10px; background: rgba(244, 63, 94, 0.18); color: #fda4af; border: 1px solid rgba(244, 63, 94, 0.45); }
        .px-msg { color: #cbd5e1; margin: 0 0 8px; font-size: 11px; }
        .px-cats { color: #7dd3fc; font-size: 11px; margin-bottom: 8px; }
        .px-list { display: flex; flex-direction: column; gap: 4px; margin-bottom: 10px; }
        .px-item { display: flex; justify-content: space-between; background: #0d172a; border: 1px solid #1e293b; border-radius: 8px; padding: 5px 8px; font-size: 11px; }
        .px-type { color: #67e8f9; font-weight: 600; }
        .px-val { font-family: monospace; color: #e2e8f0; }
        .px-actions { display: flex; gap: 6px; flex-wrap: wrap; }
        button { border: none; border-radius: 8px; padding: 6px 10px; font-size: 11px; font-weight: 600; cursor: pointer; }
        .btn-redact { background: #06b6d4; color: #050a14; }
        .btn-clear { background: rgba(244, 63, 94, 0.2); color: #fecdd3; border: 1px solid rgba(244, 63, 94, 0.4); }
        .btn-dismiss { background: #1e293b; color: #cbd5e1; }
      </style>
      <div class="px-card" role="alert">
        <div class="px-head">
          <span class="px-brand">PRIVACYX FIREWALL WARNING</span>
          <span class="px-badge">${escapeHtml(String(scanData.risk?.score ?? 0))}/100 ${escapeHtml(scanData.risk?.level || "RISK")}</span>
        </div>
        <p class="px-msg">Sensitive information detected before submission. Review or redact before sharing.</p>
        ${categories ? `<div class="px-cats">Categories: ${escapeHtml(categories)}</div>` : ""}
        <div class="px-list">${entityRows}</div>
        <div class="px-actions">
          <button type="button" class="btn-redact" id="px-redact-btn">Redact in Field</button>
          <button type="button" class="btn-clear" id="px-clear-btn">Clear Field</button>
          <button type="button" class="btn-dismiss" id="px-dismiss-btn">Dismiss</button>
        </div>
      </div>
    `;

    shadowRoot.getElementById("px-redact-btn").addEventListener("click", () => {
      if (activeElement && lastScanResult?.sanitized_text) {
        Policy.setFieldTextWithConsent(activeElement, lastScanResult.sanitized_text);
        activeElement.dispatchEvent(new Event("input", { bubbles: true }));
        hideBanner();
      }
    });

    shadowRoot.getElementById("px-clear-btn").addEventListener("click", () => {
      if (activeElement) {
        Policy.setFieldTextWithConsent(activeElement, "");
        activeElement.dispatchEvent(new Event("input", { bubbles: true }));
        hideBanner();
      }
    });

    shadowRoot.getElementById("px-dismiss-btn").addEventListener("click", hideBanner);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function scheduleScan(el) {
    if (!Policy.isSupportedField(el)) return;
    activeElement = el;

    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      const text = Policy.extractFieldText(el);
      if (text.trim().length < 6) {
        hideBanner();
        return;
      }

      const seq = ++requestSeq;
      chrome.runtime.sendMessage(
        { type: "PRIVACYX_SCAN_TEXT", text },
        (response) => {
          if (chrome.runtime.lastError || seq !== requestSeq) return;
          if (response?.ok && response.data) {
            renderWarning(el, response.data);
          } else if (response?.skipped) {
            hideBanner();
          }
        }
      );
    }, DEBOUNCE_MS);
  }

  document.addEventListener(
    "input",
    (e) => {
      if (Policy.isSupportedField(e.target)) {
        scheduleScan(e.target);
      }
    },
    true
  );

  document.addEventListener(
    "paste",
    (e) => {
      if (Policy.isSupportedField(e.target)) {
        // Wait one tick so pasted value is present in field
        setTimeout(() => scheduleScan(e.target), 20);
      }
    },
    true
  );
})();
