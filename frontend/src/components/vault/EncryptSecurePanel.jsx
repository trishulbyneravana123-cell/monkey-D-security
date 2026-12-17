import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileCheck2,
  KeyRound,
  Lock,
  ShieldAlert,
  Sparkles,
  Upload,
} from "lucide-react";
import { fetchSettings } from "../../services/privacyxApi.js";
import { generateRsaKeyPair } from "../../utils/crypto/keyManager.js";
import {
  encryptDocumentHybrid,
  serializeEncryptedPackage,
} from "../../utils/crypto/hybridEncrypt.js";

function downloadText(content, filename, mime = "text/plain") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function EncryptSecurePanel({ protectedDoc, onClearProtectedDoc }) {
  const [customFile, setCustomFile] = useState(null);
  const [publicKeyPem, setPublicKeyPem] = useState("");
  const [publicKeyName, setPublicKeyName] = useState("");
  const [encrypting, setEncrypting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [stage, setStage] = useState("");
  const [error, setError] = useState("");
  const [encryptedPkg, setEncryptedPkg] = useState(null);

  // Local RSA Key Pair Generator drawer
  const [showKeyGen, setShowKeyGen] = useState(false);
  const [rsaBits, setRsaBits] = useState(2048);
  const [generatingKeys, setGeneratingKeys] = useState(false);
  const [generatedKeys, setGeneratedKeys] = useState(null);

  useEffect(() => {
    fetchSettings()
      .then((s) => {
        if (s?.default_rsa_bits === 2048 || s?.default_rsa_bits === 3072) {
          setRsaBits(s.default_rsa_bits);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setEncryptedPkg(null);
    setProgress(0);
    setStage("");
  }, [protectedDoc]);

  const activeDoc = customFile
    ? {
        blob: customFile,
        fileName: customFile.name,
        mimeType: customFile.type || "application/octet-stream",
        fromShield: false,
      }
    : protectedDoc
    ? { ...protectedDoc, fromShield: true }
    : null;

  const handlePublicKeyFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text =
      typeof file.text === "function"
        ? await file.text()
        : await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result || ""));
            reader.onerror = () => reject(new Error("Unable to read key file."));
            reader.readAsText(file);
          });
    setPublicKeyPem(text);
    setPublicKeyName(file.name);
    setError("");
  };

  const handleGenerateKeys = async () => {
    setGeneratingKeys(true);
    setError("");
    try {
      const pair = await generateRsaKeyPair(rsaBits);
      setGeneratedKeys({
        modulusLength: pair.modulusLength,
        publicKeyPem: pair.publicKeyPem,
        privateKeyPem: pair.privateKeyPem,
      });
    } catch (err) {
      setError(err.message || "Key pair generation failed.");
    } finally {
      setGeneratingKeys(false);
    }
  };

  const handleEncrypt = async () => {
    if (!activeDoc) {
      setError("Select a protected document first.");
      return;
    }
    if (!publicKeyPem.trim()) {
      setError("Import or paste the recipient's RSA SPKI public key.");
      return;
    }

    setEncrypting(true);
    setError("");
    setEncryptedPkg(null);
    setProgress(5);
    setStage("Reading protected document into local browser memory...");

    try {
      const buffer = await activeDoc.blob.arrayBuffer();
      const pkg = await encryptDocumentHybrid({
        data: new Uint8Array(buffer),
        fileName: activeDoc.fileName,
        mimeType: activeDoc.mimeType,
        recipientPublicKeyPem: publicKeyPem,
        onProgress: (pct, label) => {
          setProgress(pct);
          setStage(label);
        },
      });
      setEncryptedPkg(pkg);
    } catch (err) {
      setError(err.message || "Encryption failed.");
      setProgress(0);
      setStage("");
    } finally {
      setEncrypting(false);
    }
  };

  const handleDownloadPackage = () => {
    if (!encryptedPkg) return;
    const base = (encryptedPkg.file.name || "document").replace(/\.[^.]+$/, "");
    downloadText(
      serializeEncryptedPackage(encryptedPkg),
      `${base}.privacyx.json`,
      "application/json"
    );
  };

  return (
    <div className="space-y-5">
      <div className="cyber-card-glow rounded-2xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold uppercase tracking-wider">
              <Lock className="w-4 h-4" />
              Secure Vault — Encrypt &amp; Secure
            </div>
            <h2 className="text-xl font-bold text-white mt-1">
              Client-Side Hybrid Encryption (AES-256-GCM + RSA-OAEP SHA-256)
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Fresh CSPRNG AES-256 key + unique 96-bit GCM nonce per document, AAD-bound metadata, and RSA-OAEP key wrapping via Web Crypto API.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowKeyGen((v) => !v)}
            className="self-start inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-slate-800/90 hover:bg-slate-700 text-cyan-200 border border-cyan-500/35 transition cursor-pointer"
          >
            <KeyRound className="w-3.5 h-3.5" />
            {showKeyGen ? "Hide RSA Key Generator" : "Generate RSA Key Pair"}
          </button>
        </div>

        {/* Metadata Honesty Notice */}
        <div className="flex items-start gap-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 px-4 py-3 text-xs text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <span>
            Encryption protects document confidentiality, but does <strong>not</strong> remove embedded document metadata. Ensure metadata stripping was enabled in Privacy Shield prior to encryption.
          </span>
        </div>

        {/* Collapsible Local RSA-2048 / RSA-3072 Key Pair Generator */}
        {showKeyGen && (
          <div className="rounded-xl bg-slate-950/85 border border-cyan-500/30 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Local Recipient RSA Key Pair Generator (Web Crypto API)
                </h3>
                <p className="text-xs text-slate-400">
                  Keys are generated exclusively in browser RAM—never transmitted to FastAPI and never saved in localStorage.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={rsaBits}
                  onChange={(e) => setRsaBits(Number(e.target.value))}
                  className="rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 px-2.5 py-1.5"
                >
                  <option value={2048}>RSA-2048 (OAEP SHA-256)</option>
                  <option value={3072}>RSA-3072 (OAEP SHA-256)</option>
                </select>
                <button
                  type="button"
                  onClick={handleGenerateKeys}
                  disabled={generatingKeys}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 transition cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {generatingKeys ? "Generating..." : "Generate Key Pair"}
                </button>
              </div>
            </div>

            {generatedKeys && (
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <div className="flex items-start gap-2 rounded-lg bg-rose-500/10 border border-rose-500/35 px-3 py-2 text-xs text-rose-200">
                  <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                  <span>
                    <strong>Protect your private key!</strong> Download your PKCS8 private key now and keep it offline. Closing or clearing memory will permanently discard it.
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPublicKeyPem(generatedKeys.publicKeyPem);
                      setPublicKeyName(`generated_rsa_${generatedKeys.modulusLength}_public.pem`);
                      setError("");
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 cursor-pointer"
                  >
                    Use This Public Key Below
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadText(
                        generatedKeys.publicKeyPem,
                        `privacyx_rsa${generatedKeys.modulusLength}_public.pem`
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Public Key (SPKI PEM)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadText(
                        generatedKeys.privateKeyPem,
                        `privacyx_rsa${generatedKeys.modulusLength}_private.pem`
                      )
                    }
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-500/40 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export Private Key (PKCS8 PEM)
                  </button>
                  <button
                    type="button"
                    onClick={() => setGeneratedKeys(null)}
                    className="px-3 py-1.5 rounded-lg text-xs text-slate-400 hover:text-white cursor-pointer"
                  >
                    Clear Keys from Memory
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Step A & B: Protected Document Selection + Recipient Public Key */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Protected Document Source */}
          <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">1. Protected Document</h3>
              {customFile && (
                <button
                  type="button"
                  onClick={() => setCustomFile(null)}
                  className="text-xs text-cyan-300 hover:underline cursor-pointer"
                >
                  Revert to Shield Output
                </button>
              )}
            </div>

            {activeDoc ? (
              <div className="flex items-center justify-between gap-3 rounded-lg bg-emerald-500/10 border border-emerald-500/35 px-3 py-2.5">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileCheck2 className="w-5 h-5 text-emerald-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-white truncate">
                      {activeDoc.fileName}
                    </p>
                    <p className="text-[11px] text-emerald-300">
                      {(activeDoc.blob.size / 1024).toFixed(1)} KB •{" "}
                      {activeDoc.fromShield
                        ? "Generated by Privacy Shield (in-memory)"
                        : "Selected local protected file"}
                    </p>
                  </div>
                </div>
                {activeDoc.fromShield && onClearProtectedDoc && (
                  <button
                    type="button"
                    onClick={onClearProtectedDoc}
                    className="text-[11px] text-slate-400 hover:text-rose-300 shrink-0 cursor-pointer"
                  >
                    Clear
                  </button>
                )}
              </div>
            ) : (
              <div className="rounded-lg border border-dashed border-slate-700 p-4 text-center text-xs text-slate-400">
                Generate a protected document in Privacy Shield, or select a protected file below.
              </div>
            )}

            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-cyan-400" />
              Choose Another Protected File
              <input
                type="file"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) {
                    setCustomFile(f);
                    setEncryptedPkg(null);
                    setError("");
                    setProgress(0);
                    setStage("");
                  }
                }}
              />
            </label>
          </div>

          {/* Recipient Public Key Import */}
          <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-white">
                2. Recipient Public Key (SPKI PEM)
              </h3>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/35 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                Import .pem
                <input
                  type="file"
                  accept=".pem,.pub,.txt"
                  className="hidden"
                  onChange={handlePublicKeyFile}
                />
              </label>
            </div>
            {publicKeyName && (
              <p className="text-[11px] text-cyan-300">Loaded: {publicKeyName}</p>
            )}
            <textarea
              value={publicKeyPem}
              onChange={(e) => setPublicKeyPem(e.target.value)}
              rows={4}
              placeholder="-----BEGIN PUBLIC KEY-----&#10;Paste recipient SPKI PEM public key...&#10;-----END PUBLIC KEY-----"
              className="w-full rounded-lg bg-slate-900/90 border border-slate-700 focus:border-cyan-400 outline-none p-2.5 font-mono text-[11px] text-slate-200 placeholder:text-slate-600"
            />
          </div>
        </div>

        {/* Encryption Progress Animation */}
        {(encrypting || progress > 0) && (
          <div className="rounded-xl bg-slate-950/90 border border-cyan-500/30 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-2 text-cyan-300 font-medium">
                <span
                  className={`w-2.5 h-2.5 rounded-full bg-cyan-400 ${
                    encrypting ? "animate-ping" : ""
                  }`}
                />
                {stage}
              </span>
              <span className="font-mono text-cyan-200">{progress}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 via-sky-400 to-emerald-400 transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {error && (
          <div className="rounded-xl bg-rose-500/15 border border-rose-500/40 px-4 py-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleEncrypt}
            disabled={encrypting || !activeDoc}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-[0_0_24px_rgba(6,182,212,0.35)] transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Lock className="w-4 h-4" />
            {encrypting ? "Encrypting Locally..." : "Encrypt & Secure Document"}
          </button>

          {encryptedPkg && (
            <button
              type="button"
              onClick={handleDownloadPackage}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.3)] transition cursor-pointer"
            >
              <Download className="w-4 h-4" />
              Download Encrypted Package (.privacyx.json)
            </button>
          )}
        </div>

        {/* Encryption Success Card */}
        {encryptedPkg && (
          <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/40 p-4 space-y-2">
            <div className="flex items-center gap-2 text-emerald-300 text-sm font-semibold">
              <CheckCircle2 className="w-4 h-4" />
              Encryption Complete — Authenticated Hybrid Package Ready
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono text-slate-300 pt-1">
              <div className="bg-slate-950/70 rounded-lg p-2 border border-slate-800">
                <span className="text-slate-500 block">Format</span>
                {encryptedPkg.format} v{encryptedPkg.packageVersion}
              </div>
              <div className="bg-slate-950/70 rounded-lg p-2 border border-slate-800">
                <span className="text-slate-500 block">Content Cipher</span>
                {encryptedPkg.algorithm.contentEncryption}
              </div>
              <div className="bg-slate-950/70 rounded-lg p-2 border border-slate-800">
                <span className="text-slate-500 block">Key Wrap</span>
                {encryptedPkg.algorithm.keyEncryption}
              </div>
              <div className="bg-slate-950/70 rounded-lg p-2 border border-slate-800">
                <span className="text-slate-500 block">Nonce / Auth Tag</span>
                {encryptedPkg.algorithm.nonceBits}b / {encryptedPkg.algorithm.tagBits}b AAD
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
