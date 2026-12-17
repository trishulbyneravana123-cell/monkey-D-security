(function (root) {
  "use strict";

  const ALLOWED_INPUT_TYPES = new Set(["text", "email", "search", "url", "tel", ""]);
  const SENSITIVE_ATTR_RE =
    /(?:password|passwd|pwd|passcode|pin|cvv|cvc|cc[_-]?num|card[_-]?number|credit[_-]?card|otp|one[_-]?time|ssn|secret|api[_-]?key|token)/i;
  const SENSITIVE_AUTOCOMPLETE_RE =
    /(?:current-password|new-password|one-time-code|cc-number|cc-csc|cc-exp)/i;

  function isSupportedField(el) {
    if (!el || typeof el !== "object") return false;
    if (el.disabled || el.readOnly) return false;
    if (el.dataset && el.dataset.privacyxIgnore === "true") return false;

    const tag = String(el.tagName || "").toUpperCase();
    const isTextarea = tag === "TEXTAREA";
    const isInput = tag === "INPUT";
    const isEditable = Boolean(el.isContentEditable);

    if (!isTextarea && !isInput && !isEditable) return false;

    if (isInput) {
      const inputType = String(el.type || "text").toLowerCase();
      if (!ALLOWED_INPUT_TYPES.has(inputType)) return false;
    }

    const autocomplete = String(el.getAttribute ? el.getAttribute("autocomplete") || "" : el.autocomplete || "");
    if (SENSITIVE_AUTOCOMPLETE_RE.test(autocomplete)) return false;

    const attrValues = [
      el.name || "",
      el.id || "",
      el.placeholder || "",
      el.getAttribute ? el.getAttribute("aria-label") || "" : "",
    ].join(" ");
    if (SENSITIVE_ATTR_RE.test(attrValues)) return false;

    return true;
  }

  function extractFieldText(el) {
    if (!el) return "";
    const tag = String(el.tagName || "").toUpperCase();
    if (tag === "TEXTAREA" || tag === "INPUT") {
      return String(el.value || "");
    }
    if (el.isContentEditable) {
      return String(el.innerText || el.textContent || "");
    }
    return "";
  }

  function setFieldTextWithConsent(el, nextValue) {
    if (!el) return false;
    const tag = String(el.tagName || "").toUpperCase();
    if (tag === "TEXTAREA" || tag === "INPUT") {
      el.value = nextValue;
      return true;
    }
    if (el.isContentEditable) {
      el.textContent = nextValue;
      return true;
    }
    return false;
  }

  function isLocalBackendUrl(url) {
    try {
      const parsed = new URL(url);
      return (
        parsed.protocol === "http:" &&
        (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost")
      );
    } catch {
      return false;
    }
  }

  const api = {
    isSupportedField,
    extractFieldText,
    setFieldTextWithConsent,
    isLocalBackendUrl,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    root.PrivacyXFieldPolicy = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : window);
