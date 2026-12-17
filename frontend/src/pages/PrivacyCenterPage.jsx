import React, { useEffect, useState } from "react";
import { Cpu, HardDrive, KeyRound, Save, ShieldCheck, Trash2 } from "lucide-react";
import { fetchSettings, updateSettings } from "../services/privacyxApi.js";
import CyberCard from "../components/ui/CyberCard.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import StatusAlert from "../components/ui/StatusAlert.jsx";

export default function PrivacyCenterPage() {
  const [settings, setSettings] = useState({
    default_rsa_bits: 2048,
    strip_metadata_by_default: true,
    firewall_realtime_enabled: true,
  });
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetchSettings()
      .then(setSettings)
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setSavedNotice("");
    setError("");
    try {
      const updated = await updateSettings(settings);
      setSettings(updated);
      setSavedNotice("Security settings updated locally.");
    } catch {
      setError("Could not persist settings to local backend.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Trust & Transparency"
        icon={ShieldCheck}
        title="Privacy Center"
        description="How PRIVACYX processes your documents locally, cleans temporary artifacts, protects cryptographic keys, and handles metadata."
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {[
          {
            icon: Cpu,
            title: "100% Local AI & OCR",
            body: "Presidio, spaCy, Tesseract OCR, PyMuPDF, and OpenCV execute locally on your FastAPI server. No document content is ever uploaded to external AI APIs.",
          },
          {
            icon: Trash2,
            title: "Ephemeral Temp Cleanup",
            body: "Uploaded documents exist only inside per-request temporary workspaces (ephemeral_workdir) and are purged immediately when scanning or redaction finishes.",
          },
          {
            icon: KeyRound,
            title: "Zero Server Key Storage",
            body: "RSA key generation, private-key PKCS8 imports, and RSA-OAEP / AES-256-GCM cryptography run solely in browser Web Crypto RAM—never sent to the backend or stored in localStorage.",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <CyberCard key={card.title} hover padding="p-5" className="space-y-2.5">
              <div className="w-9 h-9 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-300">
                <Icon className="w-4 h-4" />
              </div>
              <h2 className="text-sm font-semibold text-white">{card.title}</h2>
              <p className="text-xs text-slate-400 leading-relaxed">{card.body}</p>
            </CyberCard>
          );
        })}
      </div>

      <StatusAlert
        type="warning"
        title="Important Metadata Clarification"
        message="Encrypting a document protects confidentiality during sharing/storage, but encryption does NOT strip embedded EXIF, PDF Info, or DOCX properties from inside the file. Always enable metadata stripping in Privacy Shield before encrypting if metadata privacy is required."
      />

      <CyberCard padding="p-6" className="space-y-4">
        <div className="flex items-center gap-2">
          <HardDrive className="w-4 h-4 text-cyan-400" />
          <h2 className="text-base font-bold text-white">Local Security Settings</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 space-y-2">
            <label className="font-semibold text-slate-200 block">
              Default RSA Key Size
            </label>
            <select
              value={settings.default_rsa_bits}
              onChange={(e) =>
                setSettings((s) => ({ ...s, default_rsa_bits: Number(e.target.value) }))
              }
              className="w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-2 text-slate-100"
            >
              <option value={2048}>RSA-2048 (OAEP SHA-256)</option>
              <option value={3072}>RSA-3072 (OAEP SHA-256)</option>
            </select>
          </div>

          <label className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.strip_metadata_by_default}
              onChange={(e) =>
                setSettings((s) => ({ ...s, strip_metadata_by_default: e.target.checked }))
              }
              className="mt-0.5 accent-cyan-400"
            />
            <div>
              <span className="font-semibold text-slate-200 block">
                Strip Metadata by Default
              </span>
              <span className="text-slate-400">
                Remove PDF Info/XMP, DOCX properties, and image EXIF during Privacy Shield export.
              </span>
            </div>
          </label>

          <label className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.firewall_realtime_enabled}
              onChange={(e) =>
                setSettings((s) => ({ ...s, firewall_realtime_enabled: e.target.checked }))
              }
              className="mt-0.5 accent-cyan-400"
            />
            <div>
              <span className="font-semibold text-slate-200 block">
                Real-Time Privacy Firewall
              </span>
              <span className="text-slate-400">
                Automatically scan prompt/text inputs as you type.
              </span>
            </div>
          </label>
        </div>

        {savedNotice && <StatusAlert type="success" message={savedNotice} />}
        {error && <StatusAlert type="error" message={error} />}

        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white cursor-pointer disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" />
          {saving ? "Saving..." : "Save Local Settings"}
        </button>
      </CyberCard>
    </div>
  );
}
