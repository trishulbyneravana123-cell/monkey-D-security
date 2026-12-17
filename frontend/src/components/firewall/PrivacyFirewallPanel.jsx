import React, { useEffect, useRef, useState } from "react";
import {
  AlertOctagon,
  Check,
  Copy,
  Flame,
  Info,
  ShieldCheck,
  Sparkles,
  Trash2,
  Wand2,
} from "lucide-react";
import { fetchSettings, scanFirewallText } from "../../services/privacyxApi.js";
import { useDebouncedValue } from "../../hooks/useDebouncedValue.js";
import HighlightedTextViewer from "../xray/HighlightedTextViewer.jsx";
import RiskBadge from "../ui/RiskBadge.jsx";
import StatusAlert from "../ui/StatusAlert.jsx";

const SAMPLE_PROMPT =
  "Hi team, share the staging dump with alice.mercer@acme-corp.io or +91 9876543210. AWS key AKIAIOSFODNN7EXAMPLE, PAN ABCPE1234F, password=DemoPass!2026.";

export default function PrivacyFirewallPanel() {
  const [text, setText] = useState("");
  const [realtimeEnabled, setRealtimeEnabled] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const reqSeqRef = useRef(0);

  const debouncedText = useDebouncedValue(text, 350);

  useEffect(() => {
    fetchSettings()
      .then((s) => {
        if (typeof s?.firewall_realtime_enabled === "boolean") {
          setRealtimeEnabled(s.firewall_realtime_enabled);
        }
      })
      .catch(() => {});

    // Do not retain sensitive text when navigating away
    return () => {
      reqSeqRef.current += 1;
      setText("");
      setResult(null);
    };
  }, []);

  const runScan = async (inputText) => {
    if (!inputText.trim()) {
      setResult(null);
      setError("");
      setScanning(false);
      return;
    }

    const seq = ++reqSeqRef.current;
    setScanning(true);
    setError("");

    try {
      const res = await scanFirewallText(inputText, "privacyx-web-firewall");
      if (seq === reqSeqRef.current) {
        setResult(res);
      }
    } catch (err) {
      if (seq === reqSeqRef.current) {
        setError(err?.response?.data?.detail || "Unable to reach local PRIVACYX detection API.");
      }
    } finally {
      if (seq === reqSeqRef.current) {
        setScanning(false);
      }
    }
  };

  useEffect(() => {
    if (!realtimeEnabled) return;
    runScan(debouncedText);
  }, [debouncedText, realtimeEnabled]);

  const handleClearInput = () => {
    reqSeqRef.current += 1;
    setText("");
    setResult(null);
    setError("");
    setScanning(false);
  };

  const handleCopySanitized = async () => {
    if (!result?.sanitized_text) return;
    await navigator.clipboard.writeText(result.sanitized_text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleApplySanitized = () => {
    if (!result?.sanitized_text) return;
    setText(result.sanitized_text);
  };

  const hasFindings = (result?.entities?.length || 0) > 0;
  const categoryEntries = Object.entries(result?.risk?.category_counts || {});

  return (
    <div className="space-y-5">
      <div className="cyber-card-glow rounded-2xl p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold uppercase tracking-wider">
              <Flame className="w-4 h-4" />
              Real-Time AI Privacy Firewall
            </div>
            <h2 className="text-xl font-bold text-white mt-1">
              Inspect Prompts &amp; Messages Before Sharing
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Debounced local scanning via <code className="text-cyan-300">POST /api/scan/text</code>. Uses the exact same detection engine reused by the Chrome Extension.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-xl text-xs bg-slate-900 border border-slate-800 text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={realtimeEnabled}
                onChange={(e) => setRealtimeEnabled(e.target.checked)}
                className="accent-cyan-400"
              />
              Auto-Scan (Debounced)
            </label>
            <button
              type="button"
              onClick={() => setText(SAMPLE_PROMPT)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-200 border border-cyan-500/35 transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Load Sample Text
            </button>
            {text && (
              <button
                type="button"
                onClick={handleClearInput}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 text-rose-300" />
                Clear Input
              </button>
            )}
          </div>
        </div>

        {/* Data Handling Disclosure */}
        <div className="flex items-start gap-2 rounded-xl bg-slate-950/75 border border-slate-800 px-3.5 py-2.5 text-[11px] text-slate-400">
          <Info className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
          <span>
            Only the text inside this composer is analyzed locally in RAM by FastAPI + Presidio + spaCy. Sensitive text is never retained in browser storage or server logs.
          </span>
        </div>

        <textarea
          value={text}
          onChange={(e) => {
            const val = e.target.value;
            setText(val);
            if (!val.trim()) {
              reqSeqRef.current += 1;
              setResult(null);
              setError("");
              setScanning(false);
            }
          }}
          rows={5}
          placeholder="Type or paste an email, AI prompt, message, or log snippet—PRIVACYX scans after you pause typing..."
          className="w-full rounded-xl bg-slate-950/90 border border-slate-700/80 focus:border-cyan-400 focus:ring-2 focus:ring-cyan-500/20 outline-none p-4 text-sm text-slate-100 placeholder:text-slate-500 transition"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            {scanning ? (
              <span className="text-cyan-300 animate-pulse">
                Analyzing locally for sensitive information...
              </span>
            ) : error ? (
              <span className="text-rose-400">{error}</span>
            ) : result ? (
              hasFindings ? (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 text-rose-300 font-medium">
                    <AlertOctagon className="w-4 h-4 text-rose-400" />
                    Warning: {result.entities.length} sensitive item(s) detected
                  </span>
                  <RiskBadge
                    label={`Risk ${result.risk.score}/100 — ${result.risk.level}`}
                    variant={result.risk.level}
                  />
                </div>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-emerald-300 font-medium">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  Safe to share: No sensitive information detected (Risk 0/100).
                </span>
              )
            ) : (
              <span className="text-slate-500">
                Waiting for input (0 bytes leave your machine).
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!realtimeEnabled && text.trim() && (
              <button
                type="button"
                onClick={() => runScan(text)}
                disabled={scanning}
                className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-cyan-500 hover:bg-cyan-400 text-slate-950 cursor-pointer disabled:opacity-50"
              >
                Analyze Text
              </button>
            )}
            {hasFindings && (
              <>
                <button
                  type="button"
                  onClick={handleApplySanitized}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-500/40 transition cursor-pointer"
                >
                  <Wand2 className="w-3.5 h-3.5" />
                  Redact Input
                </button>
                <button
                  type="button"
                  onClick={handleCopySanitized}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-200 border border-emerald-500/40 transition cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? "Copied Safe Text" : "Copy Sanitized Output"}
                </button>
              </>
            )}
          </div>
        </div>

        {/* Entity Categories & Recommendation Warning */}
        {result && hasFindings && (
          <div className="space-y-3 pt-2 border-t border-slate-800/80">
            {categoryEntries.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="text-slate-400">Detected Categories:</span>
                {categoryEntries.map(([cat, count]) => (
                  <span
                    key={cat}
                    className="px-2.5 py-0.5 rounded-full bg-slate-900 border border-slate-700 text-cyan-200 font-medium"
                  >
                    {cat.replace("_", " ")}: {count}
                  </span>
                ))}
              </div>
            )}

            <StatusAlert
              type={result.risk.score >= 50 ? "error" : "warning"}
              title="Safe Submission Warning — Remove or Redact Before Sharing"
              message={
                result.risk.recommendations?.[0] ||
                "Remove or redact highlighted sensitive items before submitting or sharing this text."
              }
            />
          </div>
        )}
      </div>

      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="cyber-card rounded-2xl p-4 space-y-2">
            <h3 className="text-sm font-semibold text-white">Live Entity Highlights (Masked by Default)</h3>
            <HighlightedTextViewer text={text} entities={result.entities} defaultMasked />
          </div>
          <div className="cyber-card rounded-2xl p-4 space-y-2">
            <h3 className="text-sm font-semibold text-white">Safe Sanitized Preview</h3>
            <pre className="rounded-xl bg-slate-950/85 border border-slate-800 p-4 max-h-80 overflow-y-auto font-mono text-xs leading-6 whitespace-pre-wrap break-words text-emerald-200">
              {result.sanitized_text}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
