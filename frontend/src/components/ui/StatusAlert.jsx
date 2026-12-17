import React from "react";
import { AlertTriangle, CheckCircle2, Info, ShieldAlert } from "lucide-react";

const STYLES = {
  error: {
    box: "bg-rose-500/15 border-rose-500/45 text-rose-200",
    Icon: ShieldAlert,
    iconColor: "text-rose-400",
  },
  warning: {
    box: "bg-amber-500/10 border-amber-500/35 text-amber-200",
    Icon: AlertTriangle,
    iconColor: "text-amber-400",
  },
  success: {
    box: "bg-emerald-500/10 border-emerald-500/40 text-emerald-200",
    Icon: CheckCircle2,
    iconColor: "text-emerald-400",
  },
  info: {
    box: "bg-cyan-500/10 border-cyan-500/35 text-cyan-200",
    Icon: Info,
    iconColor: "text-cyan-400",
  },
};

export default function StatusAlert({ type = "info", title, message }) {
  const cfg = STYLES[type] || STYLES.info;
  const Icon = cfg.Icon;
  return (
    <div className={`rounded-xl border px-4 py-3 flex items-start gap-3 text-xs ${cfg.box}`}>
      <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${cfg.iconColor}`} />
      <div className="space-y-0.5">
        {title && <p className="font-semibold text-sm">{title}</p>}
        <p className="leading-relaxed opacity-95">{message}</p>
      </div>
    </div>
  );
}
