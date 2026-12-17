import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

const SEVERITY_BADGE = {
  CRITICAL: "bg-rose-500/25 border-rose-400/60 text-rose-100",
  HIGH: "bg-orange-500/25 border-orange-400/60 text-orange-100",
  MEDIUM: "bg-amber-500/25 border-amber-400/60 text-amber-100",
  LOW: "bg-cyan-500/20 border-cyan-400/50 text-cyan-100",
};

export default function HighlightedTextViewer({
  text,
  entities = [],
  selectedIds = null,
  onToggleEntity = null,
  defaultMasked = true,
}) {
  const [maskValues, setMaskValues] = useState(defaultMasked);

  if (!text) {
    return (
      <div className="rounded-xl bg-slate-950/70 border border-slate-800 p-4 text-xs text-slate-400">
        No extractable text found in this document.
      </div>
    );
  }

  const ordered = [...entities].sort((a, b) => a.start - b.start);
  const segments = [];
  let cursor = 0;

  for (const ent of ordered) {
    if (ent.start < cursor || ent.end > text.length || ent.start >= ent.end) {
      continue;
    }
    if (ent.start > cursor) {
      segments.push({ type: "plain", value: text.slice(cursor, ent.start), key: `p_${cursor}` });
    }
    segments.push({
      type: "entity",
      value: text.slice(ent.start, ent.end),
      entity: ent,
      key: ent.id,
    });
    cursor = ent.end;
  }

  if (cursor < text.length) {
    segments.push({ type: "plain", value: text.slice(cursor), key: `p_${cursor}_end` });
  }

  return (
    <div className="space-y-2">
      {entities.length > 0 && (
        <div className="flex items-center justify-end">
          <button
            type="button"
            onClick={() => setMaskValues((m) => !m)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-900 hover:bg-slate-800 text-cyan-200 border border-slate-700 cursor-pointer transition"
          >
            {maskValues ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            {maskValues ? "Reveal Sensitive Values" : "Mask Sensitive Values"}
          </button>
        </div>
      )}

      <div className="rounded-xl bg-slate-950/85 border border-slate-800 p-4 max-h-80 overflow-y-auto font-mono text-xs leading-6 whitespace-pre-wrap break-words text-slate-200">
        {segments.map((seg) => {
          if (seg.type === "plain") {
            return <React.Fragment key={seg.key}>{seg.value}</React.Fragment>;
          }
          const ent = seg.entity;
          const isSelected = selectedIds ? selectedIds.has(ent.id) : true;
          const sevKey = (ent.severity || "MEDIUM").toUpperCase();
          const cls = SEVERITY_BADGE[sevKey] || SEVERITY_BADGE.MEDIUM;
          const displayValue = maskValues ? ent.masked_preview || "[MASKED]" : seg.value;

          return (
            <button
              key={seg.key}
              type="button"
              onClick={() => onToggleEntity && onToggleEntity(ent.id)}
              title={`${ent.entity_type} (${Math.round(ent.confidence * 100)}%) — ${
                ent.explanation || ent.context_reason || ""
              }`}
              className={`inline-flex items-center gap-1 px-1.5 py-0.5 mx-0.5 rounded border transition ${cls} ${
                isSelected ? "ring-1 ring-cyan-300/70" : "opacity-45 line-through"
              } ${onToggleEntity ? "cursor-pointer hover:brightness-110" : "cursor-default"}`}
            >
              <span>{displayValue}</span>
              <span className="text-[10px] uppercase tracking-wider opacity-85 font-sans font-semibold">
                {ent.entity_type}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
