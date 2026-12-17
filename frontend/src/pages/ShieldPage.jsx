import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckSquare,
  Download,
  Lock,
  Shield,
  ShieldCheck,
  Square,
} from "lucide-react";
import { useWorkflow } from "../hooks/useWorkflow.jsx";
import { triggerDownload } from "../utils/formatters.js";
import CyberCard from "../components/ui/CyberCard.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import RiskBadge from "../components/ui/RiskBadge.jsx";
import StatusAlert from "../components/ui/StatusAlert.jsx";
import WorkflowStepper from "../components/ui/WorkflowStepper.jsx";

export default function ShieldPage() {
  const {
    scanResult,
    selectedEntityIds,
    toggleEntity,
    selectAllEntities,
    clearSelectedEntities,
    stripMetadata,
    setStripMetadata,
    redactQrCodes,
    setRedactQrCodes,
    redacting,
    redactError,
    protectedDoc,
    runShieldRedaction,
  } = useWorkflow();

  if (!scanResult) {
    return (
      <div className="space-y-6">
        <WorkflowStepper current="shield" />
        <PageHeader
          eyebrow="Step 4 — Irreversible Protection"
          icon={Shield}
          title="Privacy Shield"
          description="Selectively or globally redact detected sensitive entities by removing underlying PDF content streams, DOCX XML text, TXT spans, or raster pixels."
        />
        <EmptyState
          icon={Shield}
          title="No Scanned Document to Redact"
          description="Scan a document in AI Scanner first, then return here to select sensitive items and export a genuinely redacted document."
          actionLabel="Go to AI Scanner"
          actionTo="/scanner"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WorkflowStepper current="shield" />
      <PageHeader
        eyebrow="Step 4 — Irreversible Protection"
        icon={Shield}
        title="Privacy Shield"
        description={`Select sensitive information to permanently remove from ${scanResult.file_name}.`}
      />

      <CyberCard glow className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-white">
              Detected Sensitive Entities ({selectedEntityIds.size} / {scanResult.entities.length} selected)
            </h2>
            <p className="text-xs text-slate-400">
              Redaction permanently alters exported document bytes—it is not a reversible black overlay.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={selectAllEntities}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/35 cursor-pointer"
            >
              Select All
            </button>
            <button
              type="button"
              onClick={clearSelectedEntities}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 cursor-pointer"
            >
              Clear Selection
            </button>
          </div>
        </div>

        {scanResult.entities.length === 0 ? (
          <StatusAlert
            type="info"
            message="No sensitive text entities were detected, though you can still strip embedded metadata and export a clean copy."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-72 overflow-y-auto pr-1">
            {scanResult.entities.map((ent) => {
              const checked = selectedEntityIds.has(ent.id);
              return (
                <button
                  key={ent.id}
                  type="button"
                  onClick={() => toggleEntity(ent.id)}
                  className={`flex items-start gap-2.5 text-left rounded-xl p-3 border transition cursor-pointer ${
                    checked
                      ? "bg-cyan-500/10 border-cyan-500/45"
                      : "bg-slate-950/60 border-slate-800 opacity-65"
                  }`}
                >
                  {checked ? (
                    <CheckSquare className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-cyan-200 truncate">
                        {ent.entity_type}
                      </span>
                      <RiskBadge label={ent.severity} variant={ent.severity} />
                    </div>
                    <p className="font-mono text-xs text-slate-200 truncate">
                      {ent.masked_preview}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-6 pt-3 border-t border-slate-800 text-xs text-slate-300">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={stripMetadata}
              onChange={(e) => setStripMetadata(e.target.checked)}
              className="accent-cyan-400"
            />
            Strip embedded file metadata (EXIF / PDF Info / DOCX Properties)
          </label>
          {scanResult.qr_findings.length > 0 && (
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={redactQrCodes}
                onChange={(e) => setRedactQrCodes(e.target.checked)}
                className="accent-cyan-400"
              />
              Permanently black out detected QR codes
            </label>
          )}
        </div>

        {redactError && <StatusAlert type="error" message={redactError} />}

        {protectedDoc && !redactError && (
          <StatusAlert
            type="success"
            title="Protected Document Ready"
            message={`Generated ${protectedDoc.fileName} (${(protectedDoc.blob.size / 1024).toFixed(1)} KB) with irreversible redaction. Download it now or click Encrypt & Secure in Vault.`}
          />
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => runShieldRedaction(false)}
              disabled={redacting || (selectedEntityIds.size === 0 && !stripMetadata && !redactQrCodes)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-[0_0_20px_rgba(6,182,212,0.3)] transition cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck className="w-4 h-4" />
              {redacting ? "Redacting..." : `Redact Selected (${selectedEntityIds.size})`}
            </button>

            <button
              type="button"
              onClick={() => {
                selectAllEntities();
                runShieldRedaction(true);
              }}
              disabled={redacting || scanResult.entities.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-600 transition cursor-pointer disabled:opacity-45"
            >
              Redact All ({scanResult.entities.length})
            </button>
          </div>

          {protectedDoc && (
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => triggerDownload(protectedDoc.blob, protectedDoc.fileName)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 cursor-pointer"
              >
                <Download className="w-4 h-4 text-emerald-400" />
                Download {protectedDoc.fileName}
              </button>

              <Link
                to="/vault"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-[0_0_20px_rgba(16,185,129,0.3)] transition"
              >
                <Lock className="w-4 h-4" />
                Encrypt &amp; Secure in Vault
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          )}
        </div>
      </CyberCard>
    </div>
  );
}
