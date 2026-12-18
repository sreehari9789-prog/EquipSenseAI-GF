import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout.js';
import { useAppStore } from './lib/store.js';
import { AssetTwinPage } from './pages/AssetTwin.js';
import { CommandPage } from './pages/Command.js';
import { CopilotPage } from './pages/Copilot.js';
import { DiagnosisPage } from './pages/Diagnosis.js';
import { ImageInspectionPage } from './pages/ImageInspection.js';
import { KnowledgePage } from './pages/Knowledge.js';
import { LoginPage } from './pages/Login.js';
import { ReportsPage } from './pages/Reports.js';
import { SafetyPage } from './pages/Safety.js';
import { SchedulePage } from './pages/Schedule.js';
import { SettingsPage } from './pages/Settings.js';
import { SparesPage } from './pages/Spares.js';

const RequireAuth: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const token = useAppStore(s => s.token);
  if (!token) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

export const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/login" element={<LoginPage />} />
    <Route
      element={
        <RequireAuth>
          <Layout />
        </RequireAuth>
      }
    >
      <Route path="/" element={<CommandPage />} />
      <Route path="/copilot" element={<CopilotPage />} />
      <Route path="/chatbot" element={<CopilotPage />} />
      <Route path="/image" element={<ImageInspectionPage />} />
      <Route path="/diagnosis" element={<DiagnosisPage />} />
      <Route path="/schedule" element={<SchedulePage />} />
      <Route path="/scheduler" element={<SchedulePage />} />
      <Route path="/spares" element={<SparesPage />} />
      <Route path="/reports" element={<ReportsPage />} />
      <Route path="/knowledge" element={<KnowledgePage />} />
      <Route path="/safety" element={<SafetyPage />} />
      <Route path="/settings" element={<SettingsPage />} />
      <Route path="/asset/:id" element={<AssetTwinPage />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);
