import { useState } from 'react';
import { AlertCircle, RefreshCw, Terminal } from 'lucide-react';
import { useDashboardData } from './hooks/useDashboardData';
import DashboardLayout from './layouts/DashboardLayout';
import EarlyWarningPage from './pages/EarlyWarningPage';
import OverviewPage from './pages/OverviewPage';
import SimulatorPage from './pages/SimulatorPage';
import { API_BASE_URL } from './services/api';

export default function App() {
  const [activePage, setActivePage] = useState('overview');
  const [riskFilter, setRiskFilter] = useState('All');
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');

  const { health, metrics, topEmployees, loading, error, refresh } =
    useDashboardData();

  const handleNavigateRosterWithRisk = (category) => {
    setRiskFilter(category);
    setActivePage('early-warning');
  };

  const handleOpenSimulator = (employeeId) => {
    setSelectedEmployeeId(employeeId);
    setActivePage('simulator');
  };

  return (
    <DashboardLayout
      activePage={activePage}
      onNavigate={setActivePage}
      health={health}
    >
      {loading && !metrics ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white py-20 text-center shadow-xs">
          <RefreshCw className="h-6 w-6 animate-spin text-blue-600" />
          <p className="mt-3 text-sm font-medium text-slate-700">
            Loading AttritionIQ workforce analytics...
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Connecting to {API_BASE_URL}
          </p>
        </div>
      ) : error ? (
        <div className="rounded-xl border border-red-200 bg-white p-8 shadow-xs">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-6 w-6 shrink-0 text-red-600" />
            <div className="space-y-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Unable to Connect to AttritionIQ Backend
                </h2>
                <p className="mt-1 text-sm text-slate-600">{error}</p>
              </div>
              <div className="rounded-lg bg-slate-900 p-4 text-xs text-slate-200">
                <p className="mb-2 flex items-center gap-1.5 font-semibold text-slate-300">
                  <Terminal className="h-3.5 w-3.5" /> Start the FastAPI backend locally:
                </p>
                <pre className="overflow-x-auto leading-relaxed text-slate-300">
{`cd backend
source .venv/bin/activate
python train_model.py
uvicorn main:app --reload --port 8000`}
                </pre>
              </div>
              <button
                type="button"
                onClick={refresh}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                <RefreshCw className="h-4 w-4" />
                Retry Connection
              </button>
            </div>
          </div>
        </div>
      ) : (
        <>
          {activePage === 'overview' && (
            <OverviewPage
              metrics={metrics}
              onNavigateRosterWithRisk={handleNavigateRosterWithRisk}
            />
          )}

          {activePage === 'early-warning' && (
            <EarlyWarningPage
              departments={metrics?.departments || []}
              riskFilter={riskFilter}
              onRiskFilterChange={setRiskFilter}
              onOpenSimulator={handleOpenSimulator}
            />
          )}

          {activePage === 'simulator' && (
            <SimulatorPage
              employees={topEmployees}
              selectedEmployeeId={selectedEmployeeId}
              onSelectEmployeeId={setSelectedEmployeeId}
            />
          )}
        </>
      )}
    </DashboardLayout>
  );
}
