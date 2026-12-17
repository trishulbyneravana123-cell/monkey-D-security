import axios from "axios";

const apiClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
  timeout: 60000,
});

export async function fetchHealth() {
  const { data } = await apiClient.get("/health");
  return data;
}

export async function scanFirewallText(text, contextLabel = "web-composer") {
  const { data } = await apiClient.post("/scan/text", {
    text,
    context_label: contextLabel,
  });
  return data;
}

export async function scanDocumentXray(file) {
  const form = new FormData();
  form.append("file", file);
  const { data } = await apiClient.post("/scan", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

export async function redactDocumentShield(file, payload) {
  const form = new FormData();
  form.append("file", file);
  form.append("payload", JSON.stringify(payload));
  const response = await apiClient.post("/redact", form, {
    headers: { "Content-Type": "multipart/form-data" },
    responseType: "blob",
  });
  const outputName =
    response.headers["x-privacyx-output-name"] || `protected_${file.name}`;
  return {
    blob: response.data,
    fileName: outputName,
    mimeType: response.data.type || "application/octet-stream",
  };
}

export async function fetchDashboardStats() {
  const { data } = await apiClient.get("/dashboard/stats");
  return data;
}

export async function fetchHistory() {
  const { data } = await apiClient.get("/scan/history");
  return data;
}

export async function deleteHistoryItem(scanId) {
  const { data } = await apiClient.delete(`/scan/history/${scanId}`);
  return data;
}

export async function fetchSettings() {
  const { data } = await apiClient.get("/settings");
  return data;
}

export async function updateSettings(payload) {
  const { data } = await apiClient.put("/settings", payload);
  return data;
}
