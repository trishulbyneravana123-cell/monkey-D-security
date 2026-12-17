import React, { useState } from "react";
import {
  CheckCircle2,
  Download,
  FileLock2,
  KeyRound,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Upload,
} from "lucide-react";
import {
  decryptDocumentHybrid,
  validateEncryptedPackage,
} from "../../utils/crypto/hybridDecrypt.js";

async function readFileText(file) {
  if (typeof file.text === "function") return file.text();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Unable to read selected file."));
    reader.readAsText(file);
  });
}

export default function DecryptDocumentPanel() {
  const [pkgText, setPkgText] = useState("");
  const [pkgFileName, setPkgFileName] = useState("");
  const [parsedPreview, setParsedPreview] = useState(null);
  const [pkgError, setPkgError] = useState("");

  const [privateKeyPem, setPrivateKeyPem] = useState("");
  const [privateKeyName, setPrivateKeyName] = useState("");

  const [decrypting, setDecrypting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState("");

  const [securityWarning, setSecurityWarning] = useState("");
  const [decryptedResult, setDecryptedResult] = useState(null);

  const handlePackageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPkgFileName(file.name);
    setSecurityWarning("");
    setDecryptedResult(null);
    setPkgError("");

    try {
      const text = await readFileText(file);
      setPkgText(text);
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error("Encrypted package is not valid JSON.");
      }
      validateEncryptedPackage(parsed);
      setParsedPreview(parsed);
    } catch (err) {
      setParsedPreview(null);
      setPkgError(err.message || "Invalid encrypted package structure.");
    }
  };

  const handlePrivateKeyUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await readFileText(file);
    setPrivateKeyPem(text);
    setPrivateKeyName(file.name);
    setSecurityWarning("");
  };

  const handleDecrypt = async () => {
    if (!pkgText.trim()) {
      setSecurityWarning("Upload an encrypted .privacyx.json package first.");
      return;
    }
    if (!privateKeyPem.trim()) {
      setSecurityWarning("Provide your RSA PKCS8 private key locally to decrypt.");
      return;
    }

    setDecrypting(true);
    setSecurityWarning("");
    setDecryptedResult(null);
    setProgress(10);
    setStage("Starting local Web Crypto decryption...");

    try {
      const result = await decryptDocumentHybrid({
        packageInput: pkgText,
        privateKeyPem,
        onProgress: (pct, label) => {
          setProgress(pct);
          setStage(label);
        },
      });
      setDecryptedResult(result);
    } catch (err) {
      setProgress(0);
      setStage("");
      setSecurityWarning(
        err.message ||
          "Decryption rejected. Authentication verification failed and no plaintext was released."
      );
    } finally {
      setDecrypting(false);
    }
  };

  const handleDownloadDecrypted = () => {
    if (!decryptedResult) return;
    const blob = new Blob([decryptedResult.plaintext], {
      type: decryptedResult.mimeType || "application/octet-stream",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = decryptedResult.fileName || "decrypted_document";
    a.click();
    URL.revokeObjectURL(url);
  };

  const clearSensitiveMemory = () => {
    setPrivateKeyPem("");
    setPrivateKeyName("");
    setDecryptedResult(null);
    setProgress(0);
    setStage("");
  };

  return (
    <div className="space-y-5">
      <div className="cyber-card-glow rounded-2xl p-6 space-y-5">
        <div>
          <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold uppercase tracking-wider">
            <Unlock className="w-4 h-4" />
            Secure Vault — Decrypt Document
          </div>
          <h2 className="text-xl font-bold text-white mt-1">
            Local Authenticated Decryption &amp; Integrity Verification
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Your private key stays strictly in browser RAM and is never uploaded or stored. Plaintext is released only if RSA-OAEP unwrap and AES-256-GCM authentication tag + AAD verification succeed.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Upload Encrypted Package */}
          <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">
                1. Upload Encrypted Package
              </h3>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/35 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Select .privacyx.json
                <input
                  type="file"
                  accept=".json,.privacyx"
                  className="hidden"
                  onChange={handlePackageUpload}
                />
              </label>
            </div>

            {pkgFileName && (
              <div className="flex items-center gap-2 text-xs text-cyan-300">
                <FileLock2 className="w-4 h-4" />
                <span>{pkgFileName}</span>
              </div>
            )}

            {pkgError && (
              <div className="rounded-lg bg-rose-500/15 border border-rose-500/40 p-3 text-xs text-rose-200">
                {pkgError}
              </div>
            )}

            {parsedPreview ? (
              <div className="rounded-lg bg-slate-900/90 border border-slate-800 p-3 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Protected Filename</span>
                  <span className="font-mono text-white">{parsedPreview.file.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Original Size</span>
                  <span className="font-mono text-slate-200">
                    {(parsedPreview.file.sizeBytes / 1024).toFixed(1)} KB
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Algorithms</span>
                  <span className="font-mono text-cyan-300">
                    {parsedPreview.algorithm.keyEncryption} + {parsedPreview.algorithm.contentEncryption}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Package Version</span>
                  <span className="font-mono text-slate-200">v{parsedPreview.packageVersion}</span>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-700 p-5 text-center text-xs text-slate-500">
                Upload a `.privacyx.json` package exported from Secure Vault.
              </div>
            )}
          </div>

          {/* Local Private Key Import */}
          <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                2. Local RSA Private Key (PKCS8 PEM)
              </h3>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer">
                <KeyRound className="w-3.5 h-3.5 text-cyan-400" />
                Import .pem
                <input
                  type="file"
                  accept=".pem,.key,.txt"
                  className="hidden"
                  onChange={handlePrivateKeyUpload}
                />
              </label>
            </div>
            {privateKeyName && (
              <p className="text-[11px] text-cyan-300">Loaded in memory: {privateKeyName}</p>
            )}
            <textarea
              value={privateKeyPem}
              onChange={(e) => setPrivateKeyPem(e.target.value)}
              rows={4}
              placeholder="-----BEGIN PRIVATE KEY-----&#10;Paste your PKCS8 PEM private key (processed 100% locally)...&#10;-----END PRIVATE KEY-----"
              className="w-full rounded-lg bg-slate-900/90 border border-slate-700 focus:border-cyan-400 outline-none p-2.5 font-mono text-[11px] text-slate-200 placeholder:text-slate-600"
            />
            <p className="text-[11px] text-slate-400">
              Never stored in localStorage or uploaded. Keep your private key confidential.
            </p>
          </div>
        </div>

        {/* Decryption Progress */}
        {(decrypting || progress > 0) && (
          <div className="rounded-xl bg-slate-950/90 border border-cyan-500/30 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 text-cyan-300 font-medium">
                <span
                  className={`w-2.5 h-2.5 rounded-full bg-cyan-400 ${
                    decrypting ? "animate-ping" : ""
                  }`}
                />
                {stage}
              </span>
              <span className="font-mono text-cyan-200">{progress}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-blue-500 via-cyan-400 to-emerald-400 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {/* Security Warning Banner on Verification Failure */}
        {securityWarning && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/50 p-4 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="text-sm font-bold text-rose-200">
                Verification Failed — Document Rejected
              </h4>
              <p className="text-xs text-rose-200/90 leading-relaxed">{securityWarning}</p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleDecrypt}
              disabled={decrypting || !pkgText || Boolean(pkgError) || !privateKeyPem}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-[0_0_24px_rgba(6,182,212,0.35)] transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <Unlock className="w-4 h-4" />
              {decrypting ? "Verifying & Decrypting..." : "Verify Tag & Decrypt"}
            </button>

            {(privateKeyPem || decryptedResult) && (
              <button
                type="button"
                onClick={clearSensitiveMemory}
                className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Wipe Key &amp; Plaintext from RAM
              </button>
            )}
          </div>

          {decryptedResult && (
            <button
              type="button"
              onClick={handleDownloadDecrypted}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.3)] transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download Decrypted Document
            </button>
          )}
        </div>

        {/* Authentication Verified Output */}
        {decryptedResult && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-bold text-emerald-200 flex items-center gap-1.5">
                  Authentication Tag &amp; AAD Verified
                  <CheckCircle2 className="w-4 h-4" />
                </h4>
                <p className="text-xs text-slate-300 mt-0.5">
                  File <span className="font-mono text-white">{decryptedResult.fileName}</span> (
                  {(decryptedResult.sizeBytes / 1024).toFixed(1)} KB) decrypted cleanly in browser memory.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
