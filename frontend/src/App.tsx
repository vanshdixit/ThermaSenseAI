import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CityProvider } from './context/CityContext';
import { AppShell } from './components/layout/AppShell';
import { LandingPage } from './pages/LandingPage';
import { OverviewDashboardPage } from './pages/OverviewDashboardPage';
import { HeatmapExplorerPage } from './pages/HeatmapExplorerPage';
import { HeatPredictionPage } from './pages/HeatPredictionPage';
import { RecommendationsPage } from './pages/RecommendationsPage';
import { BudgetOptimizerPage } from './pages/BudgetOptimizerPage';
import { SimulatorPage } from './pages/SimulatorPage';
import { VulnerabilityPage } from './pages/VulnerabilityPage';
import { ReportsPage } from './pages/ReportsPage';
import { MethodologyPage } from './pages/MethodologyPage';

export const App: React.FC = () => {
  return (
    <CityProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route element={<AppShell />}>
            <Route path="/dashboard" element={<OverviewDashboardPage />} />
            <Route path="/explorer" element={<HeatmapExplorerPage />} />
            <Route path="/predictions" element={<HeatPredictionPage />} />
            <Route path="/recommendations" element={<RecommendationsPage />} />
            <Route path="/optimizer" element={<BudgetOptimizerPage />} />
            <Route path="/simulator" element={<SimulatorPage />} />
            <Route path="/vulnerability" element={<VulnerabilityPage />} />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/methodology" element={<MethodologyPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </CityProvider>
  );
};

export default App;
