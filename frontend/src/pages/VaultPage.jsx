import React, { useState } from "react";
import { Layers, Lock, Unlock } from "lucide-react";
import { useWorkflow } from "../hooks/useWorkflow.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import EncryptSecurePanel from "../components/vault/EncryptSecurePanel.jsx";
import DecryptDocumentPanel from "../components/vault/DecryptDocumentPanel.jsx";
import WorkflowStepper from "../components/ui/WorkflowStepper.jsx";

export default function VaultPage() {
  const [view, setView] = useState("both");
  const { protectedDoc, setProtectedDoc } = useWorkflow();

  return (
    <div className="space-y-6">
      <WorkflowStepper current="vault" />
      <PageHeader
        eyebrow="Step 5 — Hybrid RSA-OAEP + AES-256-GCM"
        icon={Lock}
        title="Secure Vault"
        description="End-to-end document protection: Scan → Analyze Risk → Redact → Encrypt → Download. All RSA private-key and AES-256-GCM operations execute locally in browser memory via Web Crypto API."
        actions={
          <div className="inline-flex rounded-xl bg-slate-900 border border-slate-800 p-1">
            <button
              type="button"
              onClick={() => setView("both")}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                view === "both"
                  ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/40"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Both Sections
            </button>
            <button
              type="button"
              onClick={() => setView("encrypt")}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                view === "encrypt"
                  ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/40"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Lock className="w-3.5 h-3.5" />
              Encrypt &amp; Secure
            </button>
            <button
              type="button"
              onClick={() => setView("decrypt")}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                view === "decrypt"
                  ? "bg-cyan-500/20 text-cyan-200 border border-cyan-400/40"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Unlock className="w-3.5 h-3.5" />
              Decrypt Document
            </button>
          </div>
        }
      />

      {(view === "both" || view === "encrypt") && (
        <section aria-label="Encrypt and Secure">
          <EncryptSecurePanel
            protectedDoc={protectedDoc}
            onClearProtectedDoc={() => setProtectedDoc(null)}
          />
        </section>
      )}

      {(view === "both" || view === "decrypt") && (
        <section aria-label="Decrypt Document">
          <DecryptDocumentPanel />
        </section>
      )}
    </div>
  );
}
