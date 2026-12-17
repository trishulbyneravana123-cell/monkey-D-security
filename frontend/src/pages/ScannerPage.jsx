import React, { useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  FileSearch,
  FileText,
  Gauge,
  ScanLine,
  Shield,
  UploadCloud,
} from "lucide-react";
import { useWorkflow } from "../hooks/useWorkflow.jsx";
import { formatFileSize } from "../utils/formatters.js";
import CyberCard from "../components/ui/CyberCard.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import RiskBadge from "../components/ui/RiskBadge.jsx";
import StatusAlert from "../components/ui/StatusAlert.jsx";
import WorkflowStepper from "../components/ui/WorkflowStepper.jsx";

const SUPPORTED_FORMATS = [
  { ext: "PDF", desc: "Native & scanned PDFs" },
  { ext: "DOCX", desc: "Word documents & tables" },
  { ext: "TXT", desc: "Plain text, CSV, logs" },
  { ext: "PNG / JPG / WEBP", desc: "Images & screenshots (OCR + QR)" },
];

export default function ScannerPage() {
  const {
    sourceFile,
    setSourceFile,
    scanning,
    scanError,
    scanResult,
    runXrayScan,
  } = useWorkflow();
  const [dragging, setDragging] = useState(false);

  const handleFilePick = (file) => {
    if (!file) return;
    setSourceFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFilePick(file);
  };

  return (
    <div className="space-y-6">
      <WorkflowStepper current="scanner" />
      <PageHeader
        eyebrow="Step 1 — Intake & Detection"
        icon={FileSearch}
        title="AI Privacy Scanner"
        description="Upload a document locally to extract text, run OCR on scanned images, inspect metadata, decode QR codes, and detect sensitive entities."
      />

      {/* Drag & Drop Upload Zone */}
      <CyberCard glow>
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={handleDrop}
          className={`rounded-2xl border-2 border-dashed p-8 text-center transition ${
            dragging
              ? "border-cyan-400 bg-cyan-500/10"
              : "border-slate-700 hover:border-cyan-500/50 bg-slate-950/60"
          }`}
        >
          <UploadCloud className="w-10 h-10 text-cyan-400 mx-auto mb-3" />
          <h2 className="text-base font-semibold text-white">
            Drag &amp; drop a document here, or browse from your device
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Processed 100% locally in temporary memory—original files are never permanently stored.
          </p>

          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {SUPPORTED_FORMATS.map((fmt) => (
              <span
                key={fmt.ext}
                title={fmt.desc}
                className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] font-mono text-cyan-200"
              >
                {fmt.ext}
              </span>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white border border-slate-600 cursor-pointer transition">
              Select File
              <input
                type="file"
                accept=".pdf,.docx,.txt,.md,.csv,.log,.png,.jpg,.jpeg,.webp"
                className="hidden"
                onChange={(e) => handleFilePick(e.target.files?.[0])}
              />
            </label>

            <button
              type="button"
              onClick={() => runXrayScan(sourceFile)}
              disabled={!sourceFile || scanning}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-[0_0_20px_rgba(6,182,212,0.3)] transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
            >
              <ScanLine className="w-4 h-4" />
              {scanning ? "Scanning Locally..." : "Scan Document"}
            </button>
          </div>

          {sourceFile && (
            <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-200">
              <FileText className="w-3.5 h-3.5 text-cyan-400" />
              <span className="font-medium">{sourceFile.name}</span>
              <span className="text-slate-400">({formatFileSize(sourceFile.size)})</span>
            </div>
          )}
        </div>

        {/* Scan Progress Indicator */}
        {scanning && (
          <div className="mt-5 relative overflow-hidden rounded-xl bg-slate-950/90 border border-cyan-500/40 p-5 text-center">
            <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent animate-scan-beam" />
            <p className="text-sm font-semibold text-white">
              Running AI Privacy Scan on {sourceFile?.name}...
            </p>
            <p className="text-xs text-slate-400 mt-1">
              Extracting text, running OCR &amp; QR inspection, checking metadata, and scoring risk
            </p>
          </div>
        )}

        {scanError && (
          <div className="mt-4">
            <StatusAlert type="error" title="Scan Failed" message={scanError} />
          </div>
        )}
      </CyberCard>

      {/* Detection Results Summary */}
      {scanResult && (
        <CyberCard className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white">Scan Complete: {scanResult.file_name}</h3>
              <p className="text-xs text-slate-400 mt-0.5">{scanResult.risk.summary}</p>
            </div>
            <RiskBadge
              label={`Risk ${scanResult.risk.score}/100 (${scanResult.risk.level})`}
              variant={scanResult.risk.level}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl bg-slate-950/75 border border-slate-800 p-3">
              <span className="text-slate-400 block">Sensitive Findings</span>
              <span className="text-xl font-bold text-white">{scanResult.entities.length}</span>
            </div>
            <div className="rounded-xl bg-slate-950/75 border border-slate-800 p-3">
              <span className="text-slate-400 block">Metadata Fields</span>
              <span className="text-xl font-bold text-white">{scanResult.metadata.length}</span>
            </div>
            <div className="rounded-xl bg-slate-950/75 border border-slate-800 p-3">
              <span className="text-slate-400 block">QR Codes</span>
              <span className="text-xl font-bold text-white">{scanResult.qr_findings.length}</span>
            </div>
            <div className="rounded-xl bg-slate-950/75 border border-slate-800 p-3">
              <span className="text-slate-400 block">OCR Applied</span>
              <span className="text-xl font-bold text-cyan-300">
                {scanResult.ocr_used ? "Yes" : "No"}
              </span>
            </div>
          </div>

          {Object.keys(scanResult.risk?.category_counts || {}).length > 0 && (
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="text-slate-400">Categories:</span>
              {Object.entries(scanResult.risk.category_counts).map(([cat, count]) => (
                <span
                  key={cat}
                  className="px-2.5 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-cyan-200 font-medium"
                >
                  {cat.replace("_", " ")}: {count}
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-3 pt-1">
            <Link
              to="/xray"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-200 border border-cyan-500/40 transition"
            >
              <ScanLine className="w-3.5 h-3.5" />
              Inspect in Digital Privacy X-Ray
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
            <Link
              to="/risk"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition"
            >
              <Gauge className="w-3.5 h-3.5 text-amber-300" />
              View Risk Analysis
            </Link>
            <Link
              to="/shield"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-500/40 transition"
            >
              <Shield className="w-3.5 h-3.5" />
              Redact in Privacy Shield
            </Link>
          </div>
        </CyberCard>
      )}
    </div>
  );
}
