import React from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CheckCircle2,
  Cpu,
  FileSearch,
  Flame,
  Gauge,
  Lock,
  ScanLine,
  Shield,
  ShieldCheck,
} from "lucide-react";
import logoUrl from "../assets/privacyx-logo.svg";

const HIGHLIGHTS = [
  {
    icon: Flame,
    title: "AI Privacy Firewall",
    desc: "Detects PII, credentials, and tokens in real time before prompts or messages are shared—with MV3 Chrome Extension support.",
    to: "/firewall",
  },
  {
    icon: ScanLine,
    title: "Digital Privacy X-Ray",
    desc: "Deep scans PDF, DOCX, TXT, PNG, JPG, and JPEG files with Tesseract OCR, QR decoding, and metadata inspection.",
    to: "/xray",
  },
  {
    icon: Gauge,
    title: "Explainable Risk Analysis",
    desc: "Computes a deterministic 0–100 privacy risk score weighted by severity, confidence, uniqueness, and category overlap.",
    to: "/risk",
  },
  {
    icon: Shield,
    title: "Privacy Shield Redaction",
    desc: "Irreversibly removes underlying PDF streams, DOCX XML runs, and raster pixels—never reversible black boxes.",
    to: "/shield",
  },
  {
    icon: Lock,
    title: "RSA-OAEP + AES-256-GCM Vault",
    desc: "Client-side hybrid encryption via Web Crypto API. Private keys remain in browser memory and never touch the server.",
    to: "/vault",
  },
  {
    icon: Cpu,
    title: "100% Local Processing",
    desc: "Zero external AI cloud APIs, ephemeral per-request temp directories, and privacy-safe audit summaries.",
    to: "/privacy-center",
  },
];

const PIPELINE_STAGES = [
  { step: "01", title: "AI Scanner", tech: "PDF • DOCX • TXT • PNG/JPG", icon: FileSearch },
  { step: "02", title: "Privacy X-Ray", tech: "Presidio • spaCy • Tesseract OCR • QR", icon: ScanLine },
  { step: "03", title: "Risk Engine", tech: "0–100 Deterministic Exposure Score", icon: Gauge },
  { step: "04", title: "Privacy Shield", tech: "Irreversible Content & Metadata Removal", icon: Shield },
  { step: "05", title: "Secure Vault", tech: "Web Crypto AES-256-GCM + RSA-OAEP", icon: Lock },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Hero Header */}
      <header className="sticky top-0 z-20 backdrop-blur-md bg-[#050a14]/80 border-b border-cyan-500/15">
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img src={logoUrl} alt="PRIVACYX Logo" className="w-10 h-10" />
            <div>
              <span className="text-lg font-extrabold tracking-tight text-white">PRIVACYX</span>
              <span className="block text-[10px] uppercase tracking-widest text-cyan-300">
                AI Privacy Firewall &amp; Digital Privacy X-Ray
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <Link
              to="/dashboard"
              className="text-xs font-semibold text-slate-300 hover:text-white transition px-3 py-2 rounded-xl hover:bg-slate-900/70"
            >
              Dashboard
            </Link>
            <Link
              to="/firewall"
              className="hidden sm:inline-flex text-xs font-semibold text-slate-300 hover:text-white transition px-3 py-2 rounded-xl hover:bg-slate-900/70"
            >
              Privacy Firewall
            </Link>
            <Link
              to="/scanner"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-[0_0_22px_rgba(6,182,212,0.32)] transition"
            >
              Get Started
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 pt-10 pb-16 space-y-16 animate-fade-in">
        <section className="cyber-card-glow rounded-3xl p-7 sm:p-11">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 text-xs font-semibold tracking-wider uppercase">
                <ShieldCheck className="w-3.5 h-3.5 text-cyan-300" />
                Detect. Protect. Encrypt. Secure.
              </div>

              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.12]">
                Local-First Privacy Defense for{" "}
                <span className="bg-gradient-to-r from-cyan-300 via-sky-400 to-blue-400 bg-clip-text text-transparent">
                  Documents &amp; Live Prompts
                </span>
              </h1>

              <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                PRIVACYX scans documents and outgoing text locally to expose hidden PII, credentials, metadata leaks, and QR payloads—calculates explainable risk, permanently redacts sensitive bytes, and wraps protected files with AES-256-GCM + RSA-OAEP encryption.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  to="/scanner"
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-[0_0_28px_rgba(6,182,212,0.35)] transition"
                >
                  <FileSearch className="w-4 h-4" />
                  Get Started — Scan a Document
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-slate-900/90 hover:bg-slate-800 text-slate-100 border border-slate-700 transition"
                >
                  Open Dashboard
                </Link>
                <Link
                  to="/vault"
                  className="inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold bg-slate-900/90 hover:bg-slate-800 text-cyan-200 border border-cyan-500/35 transition"
                >
                  <Lock className="w-4 h-4" />
                  Secure Vault
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-2 text-xs text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  Zero External AI Calls
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  Irreversible PDF/DOCX/Image Redaction
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  Private Keys Stay in Browser RAM
                </span>
              </div>
            </div>

            {/* Right: Real 5-Stage Architecture Pipeline Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl bg-slate-950/90 border border-cyan-500/25 p-5 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <span className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                    Protection Pipeline
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                    LOCAL RUNTIME
                  </span>
                </div>
                <div className="space-y-2">
                  {PIPELINE_STAGES.map((stage) => {
                    const Icon = stage.icon;
                    return (
                      <div
                        key={stage.step}
                        className="flex items-center gap-3 rounded-xl bg-slate-900/75 border border-slate-800/90 px-3.5 py-2.5"
                      >
                        <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-300 shrink-0">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-[10px] text-cyan-400">{stage.step}</span>
                            <span className="text-xs font-semibold text-white">{stage.title}</span>
                          </div>
                          <p className="text-[11px] text-slate-400 truncate">{stage.tech}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Feature Highlights */}
        <section className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
            <div>
              <span className="text-xs font-semibold uppercase tracking-widest text-cyan-300">
                Platform Capabilities
              </span>
              <h2 className="text-2xl font-bold text-white mt-1">
                End-to-End Document &amp; Prompt Protection
              </h2>
            </div>
            <p className="text-xs text-slate-400">
              All detection, OCR, redaction, and Web Crypto operations run locally.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.title}
                  to={item.to}
                  className="cyber-card rounded-2xl p-6 hover:border-cyan-400/50 hover:-translate-y-0.5 transition duration-200 group flex flex-col justify-between"
                >
                  <div>
                    <div className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center text-cyan-300 mb-4 group-hover:bg-cyan-500/25 transition">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="text-base font-semibold text-white group-hover:text-cyan-200 transition">
                      {item.title}
                    </h3>
                    <p className="text-xs text-slate-400 mt-2 leading-relaxed">{item.desc}</p>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 opacity-85 group-hover:opacity-100">
                    Open Module <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition" />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-800/80 py-5 text-center text-xs text-slate-500">
        PRIVACYX — Local-First Privacy Engineering Platform • Detect. Protect. Encrypt. Secure.
      </footer>
    </div>
  );
}
