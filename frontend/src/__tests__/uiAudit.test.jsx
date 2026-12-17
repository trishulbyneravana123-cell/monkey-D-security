// @vitest-environment jsdom
import React, { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WorkflowProvider } from "../hooks/useWorkflow.jsx";
import MainLayout from "../layouts/MainLayout.jsx";
import LandingPage from "../pages/LandingPage.jsx";
import DashboardPage from "../pages/DashboardPage.jsx";
import ScannerPage from "../pages/ScannerPage.jsx";
import XRayPage from "../pages/XRayPage.jsx";
import FirewallPage from "../pages/FirewallPage.jsx";
import RiskPage from "../pages/RiskPage.jsx";
import ShieldPage from "../pages/ShieldPage.jsx";
import VaultPage from "../pages/VaultPage.jsx";
import HistoryPage from "../pages/HistoryPage.jsx";
import PrivacyCenterPage from "../pages/PrivacyCenterPage.jsx";

import * as api from "../services/privacyxApi.js";

globalThis.IS_REACT_ACT_ENVIRONMENT = true;

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver = MockResizeObserver;

vi.mock("../services/privacyxApi.js", () => ({
  fetchHealth: vi.fn(),
  fetchDashboardStats: vi.fn(),
  fetchHistory: vi.fn(),
  deleteHistoryItem: vi.fn(),
  fetchSettings: vi.fn(),
  updateSettings: vi.fn(),
  scanDocumentXray: vi.fn(),
  redactDocumentShield: vi.fn(),
  scanFirewallText: vi.fn(),
}));

function renderAppAt(initialRoute = "/") {
  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);

  act(() => {
    root.render(
      <WorkflowProvider>
        <MemoryRouter initialEntries={[initialRoute]}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route element={<MainLayout />}>
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/scanner" element={<ScannerPage />} />
              <Route path="/xray" element={<XRayPage />} />
              <Route path="/firewall" element={<FirewallPage />} />
              <Route path="/risk" element={<RiskPage />} />
              <Route path="/shield" element={<ShieldPage />} />
              <Route path="/vault" element={<VaultPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/privacy-center" element={<PrivacyCenterPage />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </WorkflowProvider>
    );
  });

  return { container, root };
}

async function flushMicrotasks() {
  await act(async () => {
    await new Promise((r) => setTimeout(r, 20));
  });
}

describe("PRIVACYX Frontend UI, Navigation, Upload & Firewall Audit", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.fetchHealth.mockResolvedValue({
      status: "ok",
      spacy_loaded: true,
      spacy_model: "en_core_web_sm",
      tesseract_available: true,
    });
    api.fetchDashboardStats.mockResolvedValue({
      total_documents_scanned: 2,
      total_sensitive_detected: 5,
      documents_protected: 1,
      average_risk_score: 48,
      risk_distribution: { LOW: 0, MODERATE: 1, HIGH: 1, CRITICAL: 0 },
      recent_scans: [],
    });
    api.fetchHistory.mockResolvedValue([]);
    api.fetchSettings.mockResolvedValue({
      default_rsa_bits: 2048,
      strip_metadata_by_default: true,
      firewall_realtime_enabled: true,
    });
  });

  afterEach(() => {
    document.body.innerHTML = "";
  });

  it("All 10 pages load cleanly without runtime errors", async () => {
    const routesAndHeadings = [
      ["/", "Detect. Protect. Encrypt. Secure."],
      ["/dashboard", "Privacy Posture Dashboard"],
      ["/scanner", "AI Privacy Scanner"],
      ["/xray", "Digital Privacy X-Ray"],
      ["/firewall", "AI Privacy Firewall"],
      ["/risk", "Privacy Risk Analysis"],
      ["/shield", "Privacy Shield"],
      ["/vault", "Secure Vault"],
      ["/history", "Scan History"],
      ["/privacy-center", "Privacy Center"],
    ];

    for (const [route, expectedText] of routesAndHeadings) {
      const { container, root } = renderAppAt(route);
      await flushMicrotasks();
      expect(container.textContent).toContain(expectedText);
      act(() => root.unmount());
    }
  });

  it("Sidebar navigation links work between pages", async () => {
    const { container, root } = renderAppAt("/dashboard");
    await flushMicrotasks();

    const firewallLink = Array.from(container.querySelectorAll("a")).find((a) =>
      a.textContent.includes("Privacy Firewall")
    );
    expect(firewallLink).toBeTruthy();

    await act(async () => {
      firewallLink.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
    });
    await flushMicrotasks();

    expect(container.textContent).toContain("Inspect Prompts & Messages Before Sharing");
    act(() => root.unmount());
  });

  it("Scanner handles file upload, scan results, and clear API error messages", async () => {
    api.scanDocumentXray.mockResolvedValueOnce({
      scan_id: "px_test1",
      file_type: "txt",
      file_name: "sample.txt",
      file_size_bytes: 32,
      page_count: 1,
      ocr_used: false,
      extracted_text: "Email alice@example.com",
      entities: [
        {
          id: "ent_0",
          entity_type: "EMAIL_ADDRESS",
          category: "contact",
          severity: "MEDIUM",
          confidence: 0.98,
          start: 6,
          end: 23,
          masked_preview: "a***@example.com",
          detected_value: "alice@example.com",
          text_value: "alice@example.com",
          explanation: "An email address can identify an individual.",
        },
      ],
      metadata: [],
      metadata_status: "unavailable",
      metadata_status_note: "Plain-text files do not support structured metadata.",
      qr_findings: [],
      risk: {
        score: 15,
        level: "LOW",
        summary: "Low risk (15/100)",
        factors: [],
        recommendations: ["Redact email."],
        category_counts: { contact: 1 },
      },
    });

    const { container, root } = renderAppAt("/scanner");
    await flushMicrotasks();

    const input = container.querySelector('input[type="file"]');
    const file = new File(["Email alice@example.com"], "sample.txt", { type: "text/plain" });
    Object.defineProperty(input, "files", { value: [file], configurable: true });
    await act(async () => {
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });

    const scanBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent.includes("Scan Document")
    );
    expect(scanBtn.disabled).toBe(false);

    await act(async () => {
      scanBtn.click();
    });
    await flushMicrotasks();

    expect(container.textContent).toContain("Scan Complete: sample.txt");
    expect(container.textContent).toContain("Risk 15/100 (LOW)");

    // Test understandable error message when backend fails
    api.scanDocumentXray.mockRejectedValueOnce({
      response: { data: { detail: "Unsupported file type." } },
    });
    await act(async () => {
      scanBtn.click();
    });
    await flushMicrotasks();
    expect(container.textContent).toContain("Unsupported file type.");

    act(() => root.unmount());
  });

  it("AI Privacy Firewall scans normal text, sensitive pasted text, handles errors, and clears input", async () => {
    vi.useFakeTimers();
    const { container, root } = renderAppAt("/firewall");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(50);
    });

    const textarea = container.querySelector("textarea");
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, "value").set;

    // 1. Normal text
    api.scanFirewallText.mockResolvedValueOnce({
      entities: [],
      risk: { score: 0, level: "LOW", summary: "Clear", factors: [], recommendations: [], category_counts: {} },
      sanitized_text: "Team meeting at 10am.",
    });
    await act(async () => {
      setter.call(textarea, "Team meeting at 10am.");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(container.textContent).toContain("Safe to share");

    // 2. Sensitive text -> warning + masked preview + Clear Input
    api.scanFirewallText.mockResolvedValueOnce({
      entities: [
        {
          id: "ent_0",
          entity_type: "EMAIL_ADDRESS",
          category: "contact",
          severity: "MEDIUM",
          confidence: 0.98,
          start: 6,
          end: 23,
          masked_preview: "a***@example.com",
          detected_value: "alice@example.com",
          text_value: "alice@example.com",
          explanation: "Email",
        },
      ],
      risk: {
        score: 15,
        level: "LOW",
        summary: "Low risk",
        factors: [],
        recommendations: ["Remove or redact email before sharing."],
        category_counts: { contact: 1 },
      },
      sanitized_text: "Email [REDACTED:EMAIL_ADDRESS]",
    });

    await act(async () => {
      setter.call(textarea, "Email alice@example.com");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(container.textContent).toContain("Warning: 1 sensitive item(s) detected");
    expect(container.textContent).toContain("a***@example.com");

    // 3. Clear Input button resets text and warning
    const clearBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent.includes("Clear Input")
    );
    await act(async () => {
      clearBtn.click();
    });
    expect(textarea.value).toBe("");
    expect(container.textContent).toContain("Waiting for input");

    // 4. Error handling when backend offline
    api.scanFirewallText.mockRejectedValueOnce(new Error("Network Error"));
    await act(async () => {
      setter.call(textarea, "Test offline handling");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
      await vi.advanceTimersByTimeAsync(400);
    });
    expect(container.textContent).toContain("Unable to reach local PRIVACYX detection API.");

    // 5. Manually clearing textarea immediately clears error/result even if Auto-Scan is disabled
    const autoCheckbox = container.querySelector('input[type="checkbox"]');
    await act(async () => {
      autoCheckbox.click();
      setter.call(textarea, "");
      textarea.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(container.textContent).not.toContain("Unable to reach local PRIVACYX detection API.");

    vi.useRealTimers();
    act(() => root.unmount());
  });

  it("Vault Decrypt rejects invalid JSON packages and disables decrypt button", async () => {
    const { container, root } = renderAppAt("/vault");
    await flushMicrotasks();

    const fileInputs = container.querySelectorAll('input[type="file"]');
    // Third file input belongs to DecryptDocumentPanel's package uploader
    const pkgInput = fileInputs[2];
    const badPkg = new File(["{not-json"], "bad.privacyx.json", { type: "application/json" });
    Object.defineProperty(pkgInput, "files", { value: [badPkg], configurable: true });
    await act(async () => {
      pkgInput.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await flushMicrotasks();

    expect(container.textContent).toContain("is not valid JSON");
    const decryptBtn = Array.from(container.querySelectorAll("button")).find((b) =>
      b.textContent.includes("Verify Tag & Decrypt")
    );
    expect(decryptBtn.disabled).toBe(true);
    act(() => root.unmount());
  });
});
