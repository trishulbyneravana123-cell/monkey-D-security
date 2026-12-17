import React from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from "lucide-react";

const LEVEL_STYLES = {
  CRITICAL: {
    ring: "#f43f5e",
    badge: "bg-rose-500/15 text-rose-300 border-rose-500/40",
    glow: "shadow-[0_0_24px_rgba(244,63,94,0.2)]",
  },
  HIGH: {
    ring: "#f97316",
    badge: "bg-orange-500/15 text-orange-300 border-orange-500/40",
    glow: "shadow-[0_0_24px_rgba(249,115,22,0.18)]",
  },
  MODERATE: {
    ring: "#eab308",
    badge: "bg-amber-500/15 text-amber-300 border-amber-500/40",
    glow: "shadow-[0_0_24px_rgba(234,179,8,0.16)]",
  },
  LOW: {
    ring: "#10b981",
    badge: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
    glow: "shadow-[0_0_24px_rgba(16,185,129,0.16)]",
  },
};

const BAR_COLORS = ["#22d3ee", "#38bdf8", "#818cf8", "#f43f5e", "#f59e0b", "#10b981"];

export default function RiskAnalysisPanel({ risk }) {
  if (!risk) return null;

  const style = LEVEL_STYLES[risk.level] || LEVEL_STYLES.LOW;
  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const progress = ((100 - risk.score) / 100) * circumference;

  const chartData = Object.entries(risk.category_counts || {}).map(([name, count]) => ({
    category: name.replace("_", " "),
    count,
  }));

  return (
    <div className="space-y-4">
      <div className={`cyber-card rounded-2xl p-5 ${style.glow}`}>
        <div className="flex flex-col sm:flex-row sm:items-center gap-6">
          {/* Circular Score Gauge */}
          <div className="relative flex items-center justify-center w-32 h-32 shrink-0 mx-auto sm:mx-0">
            <svg className="w-32 h-32 -rotate-90" viewBox="0 0 120 120">
              <circle
                cx="60"
                cy="60"
                r={radius}
                stroke="rgba(148,163,184,0.15)"
                strokeWidth="10"
                fill="none"
              />
              <circle
                cx="60"
                cy="60"
                r={radius}
                stroke={style.ring}
                strokeWidth="10"
                strokeLinecap="round"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={progress}
                style={{ transition: "stroke-dashoffset 600ms ease" }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-3xl font-bold text-white tracking-tight">{risk.score}</span>
              <span className="text-[11px] uppercase tracking-widest text-slate-400">/ 100</span>
            </div>
          </div>

          <div className="flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs uppercase tracking-wider text-cyan-300 font-semibold">
                Privacy Risk Analysis
              </span>
              <span className={`px-2.5 py-0.5 text-xs font-semibold rounded-full border ${style.badge}`}>
                {risk.level} RISK
              </span>
            </div>
            <p className="text-sm text-slate-200 leading-relaxed">{risk.summary}</p>
            <div className="flex flex-wrap gap-2 text-[10px] font-mono">
              {[
                { key: "LOW", label: "0–24 LOW" },
                { key: "MODERATE", label: "25–49 MODERATE" },
                { key: "HIGH", label: "50–74 HIGH" },
                { key: "CRITICAL", label: "75–100 CRITICAL" },
              ].map((tier) => (
                <span
                  key={tier.key}
                  className={`px-2 py-0.5 rounded-md border ${
                    risk.level === tier.key
                      ? style.badge
                      : "border-slate-800 bg-slate-950/50 text-slate-500"
                  }`}
                >
                  {tier.label}
                </span>
              ))}
            </div>
            {risk.factors?.length > 0 && (
              <div className="pt-1 space-y-1.5">
                {risk.factors.map((f, idx) => (
                  <div
                    key={idx}
                    className="flex items-start justify-between gap-3 text-xs bg-slate-900/70 border border-slate-800 rounded-lg px-3 py-2"
                  >
                    <div>
                      <span className="font-semibold text-slate-100">{f.title}</span>
                      <p className="text-slate-400 mt-0.5">{f.description}</p>
                    </div>
                    <span className="shrink-0 font-mono text-cyan-300 bg-cyan-950/60 border border-cyan-500/30 px-2 py-0.5 rounded">
                      +{f.impact}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Category Distribution Chart */}
        <div className="cyber-card rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-3">
            <ShieldAlert className="w-4 h-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-white">Findings by Category</h3>
          </div>
          {chartData.length === 0 ? (
            <div className="h-40 flex items-center justify-center text-xs text-slate-400">
              No sensitive entity categories detected.
            </div>
          ) : (
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: -20, bottom: 4 }}>
                  <XAxis dataKey="category" stroke="#94a3b8" fontSize={11} />
                  <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0b1324",
                      borderColor: "rgba(34,211,238,0.35)",
                      borderRadius: "8px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {chartData.map((_, idx) => (
                      <Cell key={idx} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Recommended Protective Actions */}
        <div className="cyber-card rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-3">
            {risk.score >= 45 ? (
              <AlertTriangle className="w-4 h-4 text-amber-400" />
            ) : risk.score > 0 ? (
              <Info className="w-4 h-4 text-cyan-400" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            )}
            <h3 className="text-sm font-semibold text-white">Recommended Protective Actions</h3>
          </div>
          <ul className="space-y-2 text-xs text-slate-300">
            {(risk.recommendations || []).map((rec, i) => (
              <li
                key={i}
                className="flex items-start gap-2 bg-slate-900/60 border border-slate-800/80 rounded-lg px-3 py-2"
              >
                <span className="mt-0.5 w-1.5 h-1.5 rounded-full bg-cyan-400 shrink-0" />
                <span>{rec}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
