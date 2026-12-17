import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Eye, FileText, Image as ImageIcon, QrCode, ScanLine, Shield, Tag } from "lucide-react";
import { useWorkflow } from "../hooks/useWorkflow.jsx";
import HighlightedTextViewer from "../components/xray/HighlightedTextViewer.jsx";
import CyberCard from "../components/ui/CyberCard.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import RiskBadge from "../components/ui/RiskBadge.jsx";
import WorkflowStepper from "../components/ui/WorkflowStepper.jsx";

const METADATA_STATUS_STYLE = {
  present: "bg-cyan-500/15 text-cyan-200 border-cyan-500/40",
  absent: "bg-emerald-500/15 text-emerald-200 border-emerald-500/40",
  unavailable: "bg-slate-800 text-slate-300 border-slate-700",
};

export default function XRayPage() {
  const { sourceFile, scanResult, selectedEntityIds, toggleEntity } = useWorkflow();
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    if (!sourceFile) {
      setPreviewUrl("");
      return;
    }
    const url = URL.createObjectURL(sourceFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [sourceFile]);

  const imageBoxes = useMemo(() => {
    if (
      !scanResult ||
      scanResult.file_type !== "image" ||
      !scanResult.image_dimensions ||
      scanResult.image_dimensions.length !== 2
    ) {
      return [];
    }
    const [imgW, imgH] = scanResult.image_dimensions;
    if (!imgW || !imgH) return [];
    return (scanResult.entities || [])
      .filter((e) => Array.isArray(e.bbox) && e.bbox.length === 4)
      .map((e) => ({
        id: e.id,
        type: e.entity_type,
        severity: e.severity,
        leftPct: Math.max(0, (e.bbox[0] / imgW) * 100),
        topPct: Math.max(0, (e.bbox[1] / imgH) * 100),
        widthPct: Math.min(100, ((e.bbox[2] - e.bbox[0]) / imgW) * 100),
        heightPct: Math.min(100, ((e.bbox[3] - e.bbox[1]) / imgH) * 100),
      }));
  }, [scanResult]);

  if (!scanResult) {
    return (
      <div className="space-y-6">
        <WorkflowStepper current="xray" />
        <PageHeader
          eyebrow="Step 2 — Deep Inspection"
          icon={ScanLine}
          title="Digital Privacy X-Ray"
          description="Inspect document previews, highlighted sensitive text, entity confidence/severity scores, embedded document metadata, and QR payloads."
        />
        <EmptyState
          icon={ScanLine}
          title="No Scanned Document Loaded"
          description="Upload and scan a document in AI Scanner first to inspect its visual preview, extracted content, metadata, and sensitive entity highlights here."
          actionLabel="Go to AI Scanner"
          actionTo="/scanner"
        />
      </div>
    );
  }

  const metaStatus = scanResult.metadata_status || (scanResult.metadata.length ? "present" : "absent");

  return (
    <div className="space-y-6">
      <WorkflowStepper current="xray" />
      <PageHeader
        eyebrow="Step 2 — Deep Inspection"
        icon={ScanLine}
        title="Digital Privacy X-Ray"
        description={`Inspecting ${scanResult.file_name} (${scanResult.file_type.toUpperCase()}, ${scanResult.page_count} page(s)${scanResult.ocr_used ? ", OCR extracted" : ""}).`}
        actions={
          <Link
            to="/shield"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 text-white"
          >
            <Shield className="w-3.5 h-3.5" />
            Proceed to Privacy Shield
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        }
      />

      {/* Visual Preview (Image with bbox overlays or PDF iframe) */}
      {previewUrl && (scanResult.file_type === "image" || scanResult.file_type === "pdf") && (
        <CyberCard padding="p-5" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {scanResult.file_type === "image" ? (
                <ImageIcon className="w-4 h-4 text-cyan-400" />
              ) : (
                <Eye className="w-4 h-4 text-cyan-400" />
              )}
              <h2 className="text-sm font-semibold text-white">
                {scanResult.file_type === "image"
                  ? "Screenshot / Image Visual Preview & Detected Regions"
                  : "PDF Document Preview"}
              </h2>
            </div>
            {scanResult.file_type === "image" && (
              <span className="text-[11px] text-slate-400">
                Highlighted boxes indicate detected OCR/sensitive regions
              </span>
            )}
          </div>

          {scanResult.file_type === "image" ? (
            <div className="relative inline-block max-w-full rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
              <img
                src={previewUrl}
                alt="Scanned document preview"
                className="max-h-96 w-auto block"
              />
              {imageBoxes.map((box) => (
                <button
                  key={box.id}
                  type="button"
                  onClick={() => toggleEntity(box.id)}
                  title={`${box.type} (${box.severity}) — click to toggle redaction`}
                  style={{
                    left: `${box.leftPct}%`,
                    top: `${box.topPct}%`,
                    width: `${box.widthPct}%`,
                    height: `${box.heightPct}%`,
                  }}
                  className={`absolute border-2 rounded-xs transition cursor-pointer ${
                    selectedEntityIds.has(box.id)
                      ? "border-rose-400 bg-rose-500/20"
                      : "border-slate-400/60 bg-slate-500/10"
                  }`}
                />
              ))}
            </div>
          ) : (
            <iframe
              src={previewUrl}
              title="PDF Preview"
              className="w-full h-80 rounded-xl border border-slate-800 bg-slate-950"
            />
          )}
        </CyberCard>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        {/* Highlighted Text Preview */}
        <CyberCard className="xl:col-span-2 space-y-3" padding="p-5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileText className="w-4 h-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-white">Extracted Text &amp; Sensitive Highlights</h2>
            </div>
            <span className="text-[11px] text-slate-400">
              Click highlighted tokens to toggle redaction selection
            </span>
          </div>
          <HighlightedTextViewer
            text={scanResult.extracted_text}
            entities={scanResult.entities}
            selectedIds={selectedEntityIds}
            onToggleEntity={toggleEntity}
          />
        </CyberCard>

        {/* Metadata & QR */}
        <div className="space-y-4">
          <CyberCard padding="p-5" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Tag className="w-4 h-4 text-cyan-400" />
                <h2 className="text-sm font-semibold text-white">
                  Metadata ({scanResult.metadata.length})
                </h2>
              </div>
              <span
                className={`px-2 py-0.5 text-[10px] font-semibold uppercase rounded-full border ${
                  METADATA_STATUS_STYLE[metaStatus] || METADATA_STATUS_STYLE.absent
                }`}
              >
                {metaStatus}
              </span>
            </div>

            {scanResult.metadata_status_note && (
              <p className="text-[11px] text-slate-400">{scanResult.metadata_status_note}</p>
            )}

            {scanResult.metadata.length > 0 && (
              <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                {scanResult.metadata.map((m, i) => (
                  <div
                    key={i}
                    className={`rounded-xl p-2.5 text-xs border ${
                      m.risk_flag
                        ? "bg-amber-500/10 border-amber-500/35"
                        : "bg-slate-950/75 border-slate-800"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-slate-200">{m.key}</span>
                      {m.risk_flag && <RiskBadge label="Risk" variant="MODERATE" />}
                    </div>
                    <p className="text-slate-400 truncate mt-0.5">{m.value}</p>
                    {m.reason && <p className="text-[11px] text-amber-200/90 mt-1">{m.reason}</p>}
                  </div>
                ))}
              </div>
            )}
          </CyberCard>

          <CyberCard padding="p-5" className="space-y-3">
            <div className="flex items-center gap-2">
              <QrCode className="w-4 h-4 text-cyan-400" />
              <h2 className="text-sm font-semibold text-white">
                QR Code Findings ({scanResult.qr_findings.length})
              </h2>
            </div>
            {scanResult.qr_findings.length === 0 ? (
              <p className="text-xs text-slate-400">No QR codes detected in this document.</p>
            ) : (
              <div className="space-y-2 max-h-44 overflow-y-auto">
                {scanResult.qr_findings.map((q, i) => (
                  <div
                    key={i}
                    className={`rounded-xl p-2.5 text-xs border ${
                      q.contains_sensitive
                        ? "bg-rose-500/10 border-rose-500/35"
                        : "bg-slate-950/75 border-slate-800"
                    }`}
                  >
                    {/* Render QR payload as plain text only — never auto-open URLs */}
                    <p className="font-mono text-slate-200 break-all">{q.payload}</p>
                    <p className="text-[10px] text-slate-500 mt-1">
                      Decoded passively (links are never opened automatically).
                    </p>
                    {q.detected_types?.length > 0 && (
                      <p className="text-[11px] text-rose-300 mt-1">
                        Sensitive: {q.detected_types.join(", ")}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </CyberCard>
        </div>
      </div>

      {/* Detailed Entity Table */}
      <CyberCard padding="p-5" className="space-y-3">
        <h2 className="text-sm font-semibold text-white">
          Detected Entities Breakdown ({scanResult.entities.length})
        </h2>
        {scanResult.entities.length === 0 ? (
          <p className="text-xs text-slate-400">No sensitive entities detected in extracted text.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2 pr-4">Entity Type</th>
                  <th className="py-2 pr-4">Masked Value</th>
                  <th className="py-2 pr-4">Severity</th>
                  <th className="py-2 pr-4">Confidence</th>
                  <th className="py-2 pr-4">Location</th>
                  <th className="py-2">Explanation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {scanResult.entities.map((ent) => (
                  <tr key={ent.id} className="text-slate-200">
                    <td className="py-2.5 pr-4 font-semibold text-cyan-200">{ent.entity_type}</td>
                    <td className="py-2.5 pr-4 font-mono">{ent.masked_preview}</td>
                    <td className="py-2.5 pr-4">
                      <RiskBadge label={ent.severity} variant={ent.severity} />
                    </td>
                    <td className="py-2.5 pr-4 font-mono">{Math.round(ent.confidence * 100)}%</td>
                    <td className="py-2.5 pr-4 text-[11px] text-cyan-300 whitespace-nowrap">
                      {ent.location_label || (ent.page ? `Page ${ent.page}` : ent.source)}
                    </td>
                    <td className="py-2.5 text-slate-400">
                      {ent.explanation || ent.context_reason || "Pattern match"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="text-[11px] text-slate-500 pt-2 border-t border-slate-800/70">
          Note: Detection combines local spaCy NLP, regular expressions, and contextual rules. Automated detection improves privacy review but cannot guarantee 100% recall or zero false positives.
        </p>
      </CyberCard>
    </div>
  );
}
