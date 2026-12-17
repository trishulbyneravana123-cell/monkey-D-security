import React from "react";

const BADGE_CLASSES = {
  CRITICAL: "bg-rose-500/15 text-rose-300 border-rose-500/40",
  critical: "bg-rose-500/15 text-rose-300 border-rose-500/40",
  HIGH: "bg-orange-500/15 text-orange-300 border-orange-500/40",
  high: "bg-orange-500/15 text-orange-300 border-orange-500/40",
  MODERATE: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  MEDIUM: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  medium: "bg-amber-500/15 text-amber-300 border-amber-500/40",
  LOW: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  low: "bg-cyan-500/15 text-cyan-300 border-cyan-500/40",
  protected: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  scanned: "bg-slate-800 text-slate-300 border-slate-700",
};

export default function RiskBadge({ label, variant }) {
  const cls = BADGE_CLASSES[variant || label] || "bg-slate-800 text-slate-200 border-slate-700";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider rounded-full border ${cls}`}
    >
      {label}
    </span>
  );
}
