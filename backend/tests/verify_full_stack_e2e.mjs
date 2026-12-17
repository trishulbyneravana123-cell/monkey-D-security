/**
 * Full-stack 15-step End-to-End integration verification against live Vite + FastAPI.
 * Run with Vite on 127.0.0.1:5173 proxying to FastAPI on 127.0.0.1:8000.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { generateRsaKeyPair } from "../../frontend/src/utils/crypto/keyManager.js";
import { encryptDocumentHybrid, serializeEncryptedPackage } from "../../frontend/src/utils/crypto/hybridEncrypt.js";
import { decryptDocumentHybrid } from "../../frontend/src/utils/crypto/hybridDecrypt.js";

const BASE = "http://127.0.0.1:5173";

async function main() {
  // 1. Verify all 10 React routes render HTTP 200
  const routes = [
    "/", "/dashboard", "/scanner", "/xray", "/firewall",
    "/risk", "/shield", "/vault", "/history", "/privacy-center",
  ];
  for (const r of routes) {
    const res = await fetch(`${BASE}${r}`);
    assert.equal(res.status, 200, `Route ${r} returned ${res.status}`);
  }

  // 2. Health check (Backend + spaCy + Tesseract)
  const healthRes = await fetch(`${BASE}/api/health`);
  assert.equal(healthRes.status, 200);
  const health = await healthRes.json();
  assert.equal(health.status, "ok");
  assert.equal(health.spacy_loaded, true);
  assert.equal(health.tesseract_available, true);

  // 3-6. Scan real PDF created in scratch buffer (passed via env/file)
  const pdfPath = process.argv[2];
  assert.ok(pdfPath && fs.existsSync(pdfPath), "Expected sample PDF path argument");
  const pdfBytes = fs.readFileSync(pdfPath);

  const scanForm = new FormData();
  scanForm.append("file", new Blob([pdfBytes], { type: "application/pdf" }), "e2e_report.pdf");
  const scanRes = await fetch(`${BASE}/api/scan`, { method: "POST", body: scanForm });
  assert.equal(scanRes.status, 200);
  const scanData = await scanRes.json();

  assert.equal(scanData.file_type, "pdf");
  assert.ok(scanData.entities.length >= 2, "Expected detected sensitive entities");
  assert.ok(scanData.risk.score >= 50, "Expected HIGH/CRITICAL risk score");
  assert.equal(scanData.metadata_status, "present");

  // 7-9. Select sensitive targets & Redact via /api/redact
  const targets = scanData.entities.map((e) => ({
    id: e.id,
    text_value: e.text_value,
    entity_type: e.entity_type,
    start: e.start,
    end: e.end,
    page: e.page,
    bbox: e.bbox,
    source: e.source,
  }));

  const redactForm = new FormData();
  redactForm.append("file", new Blob([pdfBytes], { type: "application/pdf" }), "e2e_report.pdf");
  redactForm.append(
    "payload",
    JSON.stringify({
      scan_id: scanData.scan_id,
      targets,
      replacement_label: "[REDACTED]",
      strip_metadata: true,
      redact_qr_codes: false,
    })
  );

  const redactRes = await fetch(`${BASE}/api/redact`, { method: "POST", body: redactForm });
  assert.equal(redactRes.status, 200);
  assert.equal(redactRes.headers.get("x-privacyx-protected"), "true");
  const protectedPdfBytes = new Uint8Array(await redactRes.arrayBuffer());
  const protectedName = redactRes.headers.get("x-privacyx-output-name") || "e2e_report_protected.pdf";

  // Verify unredacted secrets are gone from protected PDF bytes
  const protectedTextView = new TextDecoder("latin1").decode(protectedPdfBytes);
  assert.ok(!protectedTextView.includes("e2e.secret@privacyx-demo.org"));
  assert.ok(!protectedTextView.includes("123-45-6789"));

  // 10-11. Hybrid Encrypt protected PDF bytes (RSA-2048 OAEP SHA-256 + AES-256-GCM)
  const recipientKeys = await generateRsaKeyPair(2048);
  const pkg = await encryptDocumentHybrid({
    data: protectedPdfBytes,
    fileName: protectedName,
    mimeType: "application/pdf",
    recipientPublicKeyPem: recipientKeys.publicKeyPem,
  });
  const serializedPkg = serializeEncryptedPackage(pkg);

  // 12-15. Upload package later + provide private key locally + Decrypt + Byte-for-byte match
  const decrypted = await decryptDocumentHybrid({
    packageInput: serializedPkg,
    privateKeyPem: recipientKeys.privateKeyPem,
  });
  assert.equal(decrypted.verified, true);
  assert.equal(decrypted.fileName, protectedName);
  assert.deepEqual(decrypted.plaintext, protectedPdfBytes);

  // Verify wrong private key fails
  const wrongKeys = await generateRsaKeyPair(2048);
  await assert.rejects(
    () => decryptDocumentHybrid({ packageInput: serializedPkg, privateKeyPem: wrongKeys.privateKeyPem }),
    /RSA-OAEP key unwrapping failed/i
  );

  // 16. Verify Dashboard stats, Scan History (no raw PII), Privacy Firewall, Metadata, Risk, Settings
  const fwRes = await fetch(`${BASE}/api/scan/text`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: "Contact alice@example.com AWS AKIAIOSFODNN7EXAMPLE" }),
  });
  assert.equal(fwRes.status, 200);
  const fwData = await fwRes.json();
  assert.ok(fwData.entities.length >= 2);

  const histRes = await fetch(`${BASE}/api/scan/history`);
  assert.equal(histRes.status, 200);
  const hist = await histRes.json();
  const entry = hist.find((h) => h.scan_id === scanData.scan_id);
  assert.ok(entry, "Scan entry should exist in history");
  assert.equal(entry.protection_status, "protected");
  assert.ok(!JSON.stringify(hist).includes("e2e.secret@privacyx-demo.org"));

  const statsRes = await fetch(`${BASE}/api/dashboard/stats`);
  assert.equal(statsRes.status, 200);
  const stats = await statsRes.json();
  assert.ok(stats.total_documents_scanned >= 1);
  assert.ok(stats.documents_protected >= 1);

  const settingsRes = await fetch(`${BASE}/api/settings`);
  assert.equal(settingsRes.status, 200);

  console.log(
    JSON.stringify({
      e2e: "PASS",
      routesChecked: routes.length,
      scanId: scanData.scan_id,
      riskScore: scanData.risk.score,
      protectedBytes: protectedPdfBytes.byteLength,
      decryptedMatch: true,
      historyProtectedStatus: entry.protection_status,
      dashboardScanned: stats.total_documents_scanned,
      dashboardProtected: stats.documents_protected,
    })
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
