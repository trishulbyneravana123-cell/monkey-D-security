import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { WorkflowProvider } from "./hooks/useWorkflow.jsx";
import MainLayout from "./layouts/MainLayout.jsx";
import LandingPage from "./pages/LandingPage.jsx";
import DashboardPage from "./pages/DashboardPage.jsx";
import ScannerPage from "./pages/ScannerPage.jsx";
import XRayPage from "./pages/XRayPage.jsx";
import FirewallPage from "./pages/FirewallPage.jsx";
import RiskPage from "./pages/RiskPage.jsx";
import ShieldPage from "./pages/ShieldPage.jsx";
import VaultPage from "./pages/VaultPage.jsx";
import HistoryPage from "./pages/HistoryPage.jsx";
import PrivacyCenterPage from "./pages/PrivacyCenterPage.jsx";

export default function App() {
  return (
    <WorkflowProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route element={<MainLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/scanner" element={<ScannerPage />} />
            <Route path="/xray" element={<XRayPage />} />
            <Route path="/firewall" element={<FirewallPage />} />
            <Route path="/risk" element={<RiskPage />} />
            <Route path="/shield" element={<ShieldPage />} />
            <Route path="/vault" element={<VaultPage />} />
            <Route path="/history" element={<HistoryPage />} />
            <Route path="/privacy-center" element={<PrivacyCenterPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </WorkflowProvider>
  );
}
