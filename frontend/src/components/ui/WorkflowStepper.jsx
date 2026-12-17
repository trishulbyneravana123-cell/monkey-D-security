import React from "react";
import { Link } from "react-router-dom";
import { Check, FileSearch, Gauge, Lock, ScanLine, Shield } from "lucide-react";
import { useWorkflow } from "../../hooks/useWorkflow.jsx";

const STEPS = [
  { id: "scanner", num: "01", label: "Scan", to: "/scanner", icon: FileSearch },
  { id: "xray", num: "02", label: "X-Ray", to: "/xray", icon: ScanLine },
  { id: "risk", num: "03", label: "Risk", to: "/risk", icon: Gauge },
  { id: "shield", num: "04", label: "Shield", to: "/shield", icon: Shield },
  { id: "vault", num: "05", label: "Vault", to: "/vault", icon: Lock },
];

export default function WorkflowStepper({ current }) {
  const { scanResult, protectedDoc } = useWorkflow();

  const isDone = (id) => {
    if (id === "scanner") return Boolean(scanResult);
    if (id === "xray" || id === "risk") return Boolean(scanResult) && current !== id;
    if (id === "shield") return Boolean(protectedDoc);
    return false;
  };

  return (
    <div className="cyber-card rounded-2xl p-3">
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {STEPS.map((step) => {
          const Icon = step.icon;
          const active = current === step.id;
          const done = !active && isDone(step.id);
          return (
            <Link
              key={step.id}
              to={step.to}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs transition ${
                active
                  ? "bg-cyan-500/18 border-cyan-400/55 text-cyan-100 shadow-[0_0_18px_rgba(6,182,212,0.16)]"
                  : done
                  ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-200 hover:bg-emerald-500/15"
                  : "bg-slate-950/60 border-slate-800/90 text-slate-400 hover:text-slate-200 hover:border-slate-700"
              }`}
            >
              <span
                className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                  active
                    ? "bg-cyan-400/20 text-cyan-300"
                    : done
                    ? "bg-emerald-400/20 text-emerald-300"
                    : "bg-slate-900 text-slate-500"
                }`}
              >
                {done ? <Check className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
              </span>
              <div className="min-w-0">
                <span className="block font-mono text-[9px] uppercase tracking-wider opacity-75">
                  Step {step.num}
                </span>
                <span className="block font-semibold truncate">{step.label}</span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
