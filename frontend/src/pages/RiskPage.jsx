import React from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Gauge, Shield } from "lucide-react";
import { useWorkflow } from "../hooks/useWorkflow.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import RiskAnalysisPanel from "../components/risk/RiskAnalysisPanel.jsx";
import WorkflowStepper from "../components/ui/WorkflowStepper.jsx";

export default function RiskPage() {
  const { scanResult } = useWorkflow();

  if (!scanResult) {
    return (
      <div className="space-y-6">
        <WorkflowStepper current="risk" />
        <PageHeader
          eyebrow="Step 3 — Exposure Scoring"
          icon={Gauge}
          title="Privacy Risk Analysis"
          description="0–100 privacy risk scoring weighted by entity severity, confidence, uniqueness, compound exposure, metadata leaks, and QR risks."
        />
        <EmptyState
          icon={Gauge}
          title="No Risk Report Available"
          description="Scan a document in AI Scanner to generate an explainable 0–100 privacy risk breakdown and tailored protection recommendations."
          actionLabel="Scan a Document"
          actionTo="/scanner"
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <WorkflowStepper current="risk" />
      <PageHeader
        eyebrow="Step 3 — Exposure Scoring"
        icon={Gauge}
        title="Privacy Risk Analysis"
        description={`Risk breakdown for ${scanResult.file_name}`}
        actions={
          <Link
            to="/shield"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-cyan-500 to-blue-600 text-white"
          >
            <Shield className="w-3.5 h-3.5" />
            Mitigate in Privacy Shield
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        }
      />
      <RiskAnalysisPanel risk={scanResult.risk} />
    </div>
  );
}
