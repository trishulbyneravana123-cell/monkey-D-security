import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import {
  AlertTriangle,
  ArrowRight,
  FileSearch,
  Files,
  Lock,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { fetchDashboardStats } from "../services/privacyxApi.js";
import CyberCard from "../components/ui/CyberCard.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import RiskBadge from "../components/ui/RiskBadge.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import StatusAlert from "../components/ui/StatusAlert.jsx";

const RISK_COLORS = {
  LOW: "#10b981",
  MODERATE: "#eab308",
  HIGH: "#f97316",
  CRITICAL: "#f43f5e",
};

export default function DashboardPage() {
  const [dashboard, setDashboard] = useState({
    total_documents_scanned: 0,
    total_sensitive_detected: 0,
    documents_protected: 0,
    average_risk_score: 0,
    risk_distribution: { LOW: 0, MODERATE: 0, HIGH: 0, CRITICAL: 0 },
    recent_scans: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadData = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchDashboardStats();
      setDashboard(data);
    } catch (err) {
      setError(err?.response?.data?.detail || "Unable to load live scan telemetry from backend.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const stats = {
    totalDocs: dashboard.total_documents_scanned,
    totalFindings: dashboard.total_sensitive_detected,
    docsProtected: dashboard.documents_protected,
    avgRisk: dashboard.average_risk_score,
    distribution: Object.entries(dashboard.risk_distribution || {}).map(([level, count]) => ({
      level,
      count,
    })),
  };
  const history = dashboard.recent_scans || [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Security Operations Center"
        title="Privacy Posture Dashboard"
        description="Live statistics computed exclusively from privacy-safe local scan summaries. Zero raw document content or PII is stored."
        actions={
          <>
            <button
              type="button"
              onClick={loadData}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 cursor-pointer transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </button>
            <Link
              to="/scanner"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white shadow-[0_0_20px_rgba(6,182,212,0.28)] transition"
            >
              <FileSearch className="w-3.5 h-3.5" />
              New Document Scan
            </Link>
          </>
        }
      />

      {error && <StatusAlert type="error" message={error} />}

      {/* Live KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {[
          {
            label: "Total Documents Scanned",
            value: loading ? "—" : stats.totalDocs,
            icon: Files,
            accent: "text-cyan-300",
            bg: "bg-cyan-500/15 border-cyan-500/30",
          },
          {
            label: "Sensitive Items Detected",
            value: loading ? "—" : stats.totalFindings,
            icon: AlertTriangle,
            accent: "text-amber-300",
            bg: "bg-amber-500/15 border-amber-500/30",
          },
          {
            label: "Documents Protected",
            value: loading ? "—" : stats.docsProtected,
            icon: ShieldCheck,
            accent: "text-emerald-300",
            bg: "bg-emerald-500/15 border-emerald-500/30",
          },
          {
            label: "Average Privacy Risk",
            value: loading ? "—" : `${stats.avgRisk}/100`,
            icon: Lock,
            accent: "text-sky-300",
            bg: "bg-sky-500/15 border-sky-500/30",
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <CyberCard key={card.label} hover padding="p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-400 font-medium">{card.label}</span>
                <span
                  className={`w-8 h-8 rounded-xl border flex items-center justify-center shrink-0 ${card.bg}`}
                >
                  <Icon className={`w-4 h-4 ${card.accent}`} />
                </span>
              </div>
              <div className="text-3xl font-bold text-white mt-3 tracking-tight tabular-nums">
                {card.value}
              </div>
            </CyberCard>
          );
        })}
      </div>

      {!loading && history.length === 0 ? (
        <EmptyState
          icon={FileSearch}
          title="No Documents Scanned Yet"
          description="Your local audit database is currently empty. Scan a PDF, DOCX, TXT, or screenshot in AI Scanner to populate real-time risk distribution and activity metrics."
          actionLabel="Launch AI Scanner"
          actionTo="/scanner"
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-5">
          <CyberCard className="lg:col-span-2" padding="p-5">
            <h2 className="text-sm font-semibold text-white mb-1">Risk Distribution</h2>
            <p className="text-xs text-slate-400 mb-4">
              Breakdown of recorded scans by calculated risk severity
            </p>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.distribution} margin={{ top: 8, right: 8, left: -20, bottom: 4 }}>
                  <XAxis dataKey="level" stroke="#94a3b8" fontSize={11} />
                  <YAxis allowDecimals={false} stroke="#94a3b8" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "#0b1324",
                      borderColor: "rgba(34,211,238,0.35)",
                      borderRadius: "10px",
                      fontSize: "12px",
                    }}
                  />
                  <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                    {stats.distribution.map((entry) => (
                      <Cell key={entry.level} fill={RISK_COLORS[entry.level]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CyberCard>

          <CyberCard className="lg:col-span-3" padding="p-5">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-sm font-semibold text-white">Recent Scan Activity</h2>
                <p className="text-xs text-slate-400">
                  Latest privacy-safe summaries (no raw values stored)
                </p>
              </div>
              <Link
                to="/history"
                className="inline-flex items-center gap-1 text-xs font-medium text-cyan-300 hover:text-cyan-200"
              >
                View All <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-2.5">
              {history.slice(0, 5).map((item) => (
                <div
                  key={item.scan_id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-950/75 border border-slate-800 hover:border-slate-700 px-3.5 py-2.5 text-xs transition"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-white truncate max-w-[240px]">
                      {item.safe_filename || `Document (${item.file_type})`}
                    </p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {new Date(item.created_at).toLocaleString()} • {item.total_findings} finding(s)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <RiskBadge label={`${item.risk_score}/100 ${item.risk_level}`} variant={item.risk_level} />
                    <RiskBadge label={item.protection_status} variant={item.protection_status} />
                  </div>
                </div>
              ))}
            </div>
          </CyberCard>
        </div>
      )}
    </div>
  );
}
