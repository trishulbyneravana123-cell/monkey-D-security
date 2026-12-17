import React, { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  fetchSettings,
  redactDocumentShield,
  scanDocumentXray,
} from "../services/privacyxApi.js";

const WorkflowContext = createContext(null);

export function WorkflowProvider({ children }) {
  const [sourceFile, setSourceFile] = useState(null);
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");
  const [scanResult, setScanResult] = useState(null);

  const [selectedEntityIds, setSelectedEntityIds] = useState(new Set());
  const [stripMetadata, setStripMetadata] = useState(true);
  const [redactQrCodes, setRedactQrCodes] = useState(false);

  const [redacting, setRedacting] = useState(false);
  const [redactError, setRedactError] = useState("");
  const [protectedDoc, setProtectedDoc] = useState(null);

  useEffect(() => {
    fetchSettings()
      .then((s) => {
        if (typeof s?.strip_metadata_by_default === "boolean") {
          setStripMetadata(s.strip_metadata_by_default);
        }
      })
      .catch(() => {});
  }, []);

  const selectSourceFile = (file) => {
    setSourceFile(file || null);
    setScanResult(null);
    setSelectedEntityIds(new Set());
    setProtectedDoc(null);
    setScanError("");
    setRedactError("");
  };

  const runXrayScan = async (fileToScan = sourceFile) => {
    if (!fileToScan) return null;
    setSourceFile(fileToScan);
    setScanning(true);
    setScanError("");
    setRedactError("");
    setScanResult(null);
    setProtectedDoc(null);

    try {
      const data = await scanDocumentXray(fileToScan);
      setScanResult(data);
      setSelectedEntityIds(new Set((data.entities || []).map((e) => e.id)));
      setRedactQrCodes((data.qr_findings || []).some((q) => q.contains_sensitive));
      return data;
    } catch (err) {
      setScanError(err?.response?.data?.detail || "Failed to scan document locally.");
      return null;
    } finally {
      setScanning(false);
    }
  };

  const toggleEntity = (id) => {
    setSelectedEntityIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAllEntities = () => {
    if (!scanResult?.entities) return;
    setSelectedEntityIds(new Set(scanResult.entities.map((e) => e.id)));
  };

  const clearSelectedEntities = () => {
    setSelectedEntityIds(new Set());
  };

  const selectedTargets = useMemo(() => {
    if (!scanResult?.entities) return [];
    return scanResult.entities
      .filter((e) => selectedEntityIds.has(e.id))
      .map((e) => ({
        id: e.id,
        text_value: e.text_value,
        entity_type: e.entity_type,
        start: e.start,
        end: e.end,
        page: e.page,
        bbox: e.bbox,
        source: e.source,
      }));
  }, [scanResult, selectedEntityIds]);

  const runShieldRedaction = async (redactAll = false) => {
    if (!sourceFile) return null;
    setRedacting(true);
    setRedactError("");

    const targetsToApply = redactAll
      ? (scanResult?.entities || []).map((e) => ({
          id: e.id,
          text_value: e.text_value,
          entity_type: e.entity_type,
          start: e.start,
          end: e.end,
          page: e.page,
          bbox: e.bbox,
          source: e.source,
        }))
      : selectedTargets;

    if (targetsToApply.length === 0 && !stripMetadata && !redactQrCodes) {
      setRedacting(false);
      setRedactError(
        "Select at least one sensitive entity, metadata stripping, or QR code redaction."
      );
      return null;
    }

    try {
      const result = await redactDocumentShield(sourceFile, {
        scan_id: scanResult?.scan_id || null,
        targets: targetsToApply,
        replacement_label: "[REDACTED]",
        strip_metadata: stripMetadata,
        redact_qr_codes: redactQrCodes,
      });
      setProtectedDoc(result);
      return result;
    } catch (err) {
      setRedactError(err?.response?.data?.detail || "Redaction failed.");
      return null;
    } finally {
      setRedacting(false);
    }
  };

  const resetWorkflow = () => {
    setSourceFile(null);
    setScanResult(null);
    setSelectedEntityIds(new Set());
    setProtectedDoc(null);
    setScanError("");
    setRedactError("");
  };

  const value = {
    sourceFile,
    setSourceFile: selectSourceFile,
    scanning,
    scanError,
    scanResult,
    runXrayScan,
    selectedEntityIds,
    toggleEntity,
    selectAllEntities,
    clearSelectedEntities,
    selectedTargets,
    stripMetadata,
    setStripMetadata,
    redactQrCodes,
    setRedactQrCodes,
    redacting,
    redactError,
    protectedDoc,
    setProtectedDoc,
    runShieldRedaction,
    resetWorkflow,
  };

  return (
    <WorkflowContext.Provider value={value}>{children}</WorkflowContext.Provider>
  );
}

export function useWorkflow() {
  const ctx = useContext(WorkflowContext);
  if (!ctx) {
    throw new Error("useWorkflow must be used inside WorkflowProvider");
  }
  return ctx;
}
