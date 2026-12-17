import React, { useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import {
  Activity,
  FileCheck2,
  FileSearch,
  Flame,
  Gauge,
  History,
  LayoutDashboard,
  Lock,
  Menu,
  Plus,
  ScanLine,
  Shield,
  ShieldCheck,
  X,
} from "lucide-react";
import logoUrl from "../assets/privacyx-logo.svg";
import { useHealth } from "../hooks/useHealth.js";
import { useWorkflow } from "../hooks/useWorkflow.jsx";
import RiskBadge from "../components/ui/RiskBadge.jsx";

const NAV_GROUPS = [
  {
    heading: "Overview",
    items: [
      { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    ],
  },
  {
    heading: "Document Pipeline",
    items: [
      { to: "/scanner", label: "AI Scanner", icon: FileSearch, badge: "01" },
      { to: "/xray", label: "Digital Privacy X-Ray", icon: ScanLine, badge: "02" },
      { to: "/risk", label: "Risk Analysis", icon: Gauge, badge: "03" },
      { to: "/shield", label: "Privacy Shield", icon: Shield, badge: "04" },
      { to: "/vault", label: "Secure Vault", icon: Lock, badge: "05" },
    ],
  },
  {
    heading: "Firewall & Governance",
    items: [
      { to: "/firewall", label: "Privacy Firewall", icon: Flame },
      { to: "/history", label: "Scan History", icon: History },
      { to: "/privacy-center", label: "Privacy Center", icon: ShieldCheck },
    ],
  },
];

export default function MainLayout() {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const health = useHealth();
  const { scanResult, protectedDoc } = useWorkflow();

  const sidebarContent = (
    <div className="flex flex-col h-full">
      <Link
        to="/"
        onClick={() => setMobileNavOpen(false)}
        className="flex items-center gap-3 px-4 py-5 border-b border-slate-800/80 hover:bg-slate-900/40 transition"
      >
        <img src={logoUrl} alt="PRIVACYX Logo" className="w-9 h-9 shrink-0" />
        <div className="min-w-0">
          <div className="text-base font-extrabold tracking-tight text-white">PRIVACYX</div>
          <div className="text-[10px] font-medium text-cyan-300 tracking-wider uppercase truncate">
            Detect. Protect. Encrypt.
          </div>
        </div>
      </Link>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
        {NAV_GROUPS.map((group) => (
          <div key={group.heading} className="space-y-1.5">
            <div className="px-3 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
              {group.heading}
            </div>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileNavOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition border ${
                        isActive
                          ? "bg-cyan-500/15 border-cyan-400/50 text-cyan-100 shadow-[0_0_16px_rgba(6,182,212,0.16)]"
                          : "border-transparent text-slate-400 hover:text-slate-100 hover:bg-slate-900/70"
                      }`
                    }
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && (
                      <span className="font-mono text-[10px] text-slate-500">{item.badge}</span>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="p-3.5 m-3 rounded-xl bg-slate-950/90 border border-slate-800 text-[11px] space-y-1.5">
        <div className="flex items-center gap-1.5 font-semibold text-emerald-300">
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          Local-Only Processing
        </div>
        <p className="text-slate-400 leading-relaxed">
          Documents, private keys, and decrypted outputs stay strictly on your machine.
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex text-slate-100">
      <aside className="hidden lg:flex lg:w-68 lg:flex-col lg:fixed lg:inset-y-0 bg-[#070d1b]/95 border-r border-cyan-500/15 z-30">
        {sidebarContent}
      </aside>

      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-72 max-w-[84vw] bg-[#070d1b] border-r border-cyan-500/25 h-full z-10">
            <button
              type="button"
              onClick={() => setMobileNavOpen(false)}
              className="absolute top-4 right-3 p-1.5 rounded-lg text-slate-400 hover:text-white cursor-pointer"
              aria-label="Close navigation"
            >
              <X className="w-4 h-4" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      <div className="flex-1 lg:pl-68 flex flex-col min-w-0">
        <header className="sticky top-0 z-20 backdrop-blur-md bg-[#050a14]/85 border-b border-cyan-500/15">
          <div className="px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="lg:hidden p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 cursor-pointer"
                aria-label="Open navigation"
              >
                <Menu className="w-4 h-4" />
              </button>

              {scanResult ? (
                <Link
                  to="/xray"
                  className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800/90 border border-slate-800 text-xs min-w-0 transition"
                >
                  <FileCheck2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  <span className="text-slate-200 font-medium truncate max-w-[200px]">
                    {scanResult.file_name}
                  </span>
                  <RiskBadge
                    label={`${scanResult.risk.score}/100 ${scanResult.risk.level}`}
                    variant={scanResult.risk.level}
                  />
                  {protectedDoc && <RiskBadge label="Redacted" variant="protected" />}
                </Link>
              ) : (
                <span className="hidden sm:inline-flex text-xs text-slate-500">
                  No active document in session
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900/90 border border-slate-800 text-slate-200">
                <Activity
                  className={`w-3.5 h-3.5 ${
                    health?.status === "ok" ? "text-emerald-400" : "text-amber-400"
                  }`}
                />
                {health?.status === "ok" ? "Engine Online" : "Connecting..."}
              </span>
              {health?.status === "ok" && (
                <>
                  <span className="hidden md:inline-flex px-2.5 py-1 rounded-full bg-slate-900/90 border border-slate-800 text-cyan-200">
                    NLP: {health.spacy_loaded ? health.spacy_model : "Presidio"}
                  </span>
                  <span className="hidden md:inline-flex px-2.5 py-1 rounded-full bg-slate-900/90 border border-slate-800 text-cyan-200">
                    OCR: {health.tesseract_available ? "Tesseract Ready" : "Unavailable"}
                  </span>
                </>
              )}
              <Link
                to="/scanner"
                className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/35 text-cyan-200 font-semibold transition"
              >
                <Plus className="w-3 h-3" />
                New Scan
              </Link>
            </div>
          </div>
        </header>

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 animate-fade-in">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
