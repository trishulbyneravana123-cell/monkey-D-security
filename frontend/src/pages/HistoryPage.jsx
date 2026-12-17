import React, { useEffect, useState } from "react";
import { History, RefreshCw, Trash2 } from "lucide-react";
import { deleteHistoryItem, fetchHistory } from "../services/privacyxApi.js";
import CyberCard from "../components/ui/CyberCard.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import RiskBadge from "../components/ui/RiskBadge.jsx";
import StatusAlert from "../components/ui/StatusAlert.jsx";

export default function HistoryPage() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await fetchHistory();
      setItems(data);
    } catch (err) {
      setError(err?.response?.data?.detail || "Failed to load scan history.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleDelete = async (scanId) => {
    try {
      await deleteHistoryItem(scanId);
      setItems((prev) => prev.filter((item) => item.scan_id !== scanId));
    } catch {
      setError("Failed to delete scan record.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Privacy-Safe Audit Trail"
        icon={History}
        title="Scan History"
        description="Retains only safe summary metadata (scan date, sanitized filename, risk score, finding counts, and protection status). Never stores raw sensitive values."
        actions={
          <button
            type="button"
            onClick={load}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        }
      />

      {error && <StatusAlert type="error" message={error} />}

      {!loading && items.length === 0 ? (
        <EmptyState
          icon={History}
          title="No Scan History Recorded"
          description="Once you scan a document in AI Scanner, its privacy-safe risk summary will appear here without storing any raw text or PII."
          actionLabel="Scan Your First Document"
          actionTo="/scanner"
        />
      ) : (
        <CyberCard padding="p-5">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="text-slate-400 border-b border-slate-800">
                <tr>
                  <th className="py-2.5 pr-4">Scan Date</th>
                  <th className="py-2.5 pr-4">Retained Filename</th>
                  <th className="py-2.5 pr-4">Type</th>
                  <th className="py-2.5 pr-4">Risk Score</th>
                  <th className="py-2.5 pr-4">Findings</th>
                  <th className="py-2.5 pr-4">Protection Status</th>
                  <th className="py-2.5 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {items.map((row) => (
                  <tr key={row.scan_id} className="text-slate-200 hover:bg-slate-900/45 transition">
                    <td className="py-3 pr-4 text-slate-400 whitespace-nowrap tabular-nums">
                      {new Date(row.created_at).toLocaleString()}
                    </td>
                    <td className="py-3 pr-4 font-medium text-white max-w-[220px] truncate">
                      {row.safe_filename || `Document (${row.file_type})`}
                    </td>
                    <td className="py-3 pr-4 uppercase font-mono text-cyan-300">
                      {row.file_type}
                    </td>
                    <td className="py-3 pr-4">
                      <RiskBadge label={`${row.risk_score}/100 ${row.risk_level}`} variant={row.risk_level} />
                    </td>
                    <td className="py-3 pr-4 font-mono">{row.total_findings}</td>
                    <td className="py-3 pr-4">
                      <RiskBadge label={row.protection_status} variant={row.protection_status} />
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(row.scan_id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                        title="Delete summary"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CyberCard>
      )}
    </div>
  );
}
