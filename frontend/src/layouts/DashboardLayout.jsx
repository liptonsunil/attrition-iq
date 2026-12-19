import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  LayoutDashboard,
  LogOut,
  Menu,
  SlidersHorizontal,
  UploadCloud,
  X,
} from 'lucide-react';

const NAV_ITEMS = [
  {
    id: 'overview',
    label: 'Overview',
    subtitle: 'Workforce & model analytics',
    icon: LayoutDashboard,
  },
  {
    id: 'early-warning',
    label: 'Early Warning',
    subtitle: 'Risk-ranked employee roster',
    icon: AlertTriangle,
  },
  {
    id: 'simulator',
    label: 'Retention Simulator',
    subtitle: 'Scenario modeling engine',
    icon: SlidersHorizontal,
  },
  {
    id: 'data-upload',
    label: 'Data Upload',
    subtitle: 'CSV, Excel, Word, PDF & files',
    icon: UploadCloud,
  },
];

export default function DashboardLayout({
  activePage,
  onNavigate,
  health,
  user,
  onSignOut,
  datasetStatus,
  children,
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const currentMeta =
    NAV_ITEMS.find((item) => item.id === activePage) || NAV_ITEMS[0];

  const handleSelectPage = (id) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  const userInitial = (user?.displayName || user?.identifier || 'U')
    .charAt(0)
    .toUpperCase();

  const sidebarContent = (
    <div className="flex h-full flex-col bg-slate-900 text-slate-200">
      {/* Brand Header */}
      <div className="flex items-center justify-between border-b border-slate-800 px-5 py-5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Activity className="h-5 w-5" />
          </div>
          <div>
            <span className="block text-base font-semibold tracking-tight text-white">
              AttritionIQ
            </span>
            <span className="block text-[11px] font-medium text-slate-400">
              Workforce Analytics
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
          className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 space-y-1.5 px-3 py-5" aria-label="Primary">
        <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
          Platform
        </p>
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectPage(item.id)}
              className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition ${
                isActive
                  ? 'bg-blue-600/15 text-white ring-1 ring-blue-500/30'
                  : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? 'text-blue-400' : 'text-slate-400'
                }`}
              />
              <div className="min-w-0">
                <span className="block text-sm font-medium">{item.label}</span>
                <span className="block truncate text-[11px] text-slate-400">
                  {item.subtitle}
                </span>
              </div>
            </button>
          );
        })}
      </nav>

      {/* Footer Status & User Session */}
      <div className="space-y-3 border-t border-slate-800 px-4 py-4 text-xs">
        <div className="flex items-center justify-between">
          <span className="text-slate-400">API Status</span>
          <span
            className={`inline-flex items-center gap-1.5 font-medium ${
              health?.model_loaded ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                health?.model_loaded ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            {health?.model_loaded ? 'Model Ready' : 'Offline'}
          </span>
        </div>

        {user && (
          <div className="rounded-lg border border-slate-800 bg-slate-800/60 p-2.5">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
                {userInitial}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-white">
                  {user.displayName}
                </p>
                <p className="truncate text-[11px] text-slate-400">
                  {user.identifier}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-md border border-slate-700 bg-slate-900/80 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-600 hover:bg-slate-800 hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-800 lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile / Tablet Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 w-64 max-w-[80vw]">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Light Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 border-b border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-4 px-4 py-3.5 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation"
                className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <h1 className="text-lg font-semibold text-slate-900">
                  {currentMeta.label}
                </h1>
                <p className="text-xs text-slate-500">{currentMeta.subtitle}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-slate-500">
              {datasetStatus && (
                <button
                  type="button"
                  onClick={() => handleSelectPage('data-upload')}
                  className={`hidden items-center gap-1.5 rounded-md border px-2.5 py-1 font-medium transition sm:inline-flex ${
                    datasetStatus.is_sample
                      ? 'border-slate-200 bg-slate-50 text-slate-600 hover:border-blue-300'
                      : 'border-blue-200 bg-blue-50 text-blue-700 hover:bg-blue-100'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      datasetStatus.is_sample ? 'bg-emerald-500' : 'bg-blue-600'
                    }`}
                  />
                  {datasetStatus.active_dataset_name}
                </button>
              )}
              <span className="hidden rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-medium text-slate-600 md:inline-block">
                v{health?.api_version || '1.0.0'}
              </span>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
