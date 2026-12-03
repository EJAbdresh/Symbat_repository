/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { AlertCircle, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { ToastContainer, type ToastMessage } from './components/ui/Toast';
import { LimitsView } from './components/views/LimitsView';
import { OverviewView } from './components/views/OverviewView';
import { PrivilegesView } from './components/views/PrivilegesView';
import { RolesView } from './components/views/RolesView';
import { SettingsView } from './components/views/SettingsView';
import { SqlEditorView } from './components/views/SqlEditorView';
import { UsersView } from './components/views/UsersView';
import { UtilitiesView } from './components/views/UtilitiesView';
import { VariablesView } from './components/views/VariablesView';
import { api } from './lib/api';
import type { NavSection, WorkspaceState } from './types/mysql';

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [state, setState] = useState<WorkspaceState | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [quickAddUserTrigger, setQuickAddUserTrigger] = useState(0);
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('mysql-adminpro-theme') === 'dark';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) {
      root.classList.add('dark');
      window.localStorage.setItem('mysql-adminpro-theme', 'dark');
    } else {
      root.classList.remove('dark');
      window.localStorage.setItem('mysql-adminpro-theme', 'light');
    }
  }, [darkMode]);

  const addToast = useCallback((msg: Omit<ToastMessage, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { ...msg, id }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const fetchState = useCallback(async (isInitial = false) => {
    if (isInitial) setLoading(true);
    else setRefreshing(true);
    setLoadError(null);
    try {
      const data = await api.getState();
      setState(data);
    } catch (err) {
      setLoadError(
        err instanceof Error
          ? err.message
          : 'Серверден деректерді жүктеу мүмкін болмады.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchState(true);
  }, [fetchState]);

  const handleQuickAddUser = () => {
    setActiveSection('users');
    setQuickAddUserTrigger((n) => n + 1);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen bg-slate-50 dark:bg-zinc-950">
        <div className="hidden w-64 border-r border-slate-200 bg-white p-4 lg:block dark:border-zinc-800 dark:bg-zinc-950">
          <div className="h-8 w-40 animate-pulse rounded bg-slate-200 dark:bg-zinc-800" />
          <div className="mt-6 space-y-2.5">
            {Array.from({ length: 9 }).map((_, i) => (
              <div
                key={i}
                className="h-8 w-full animate-pulse rounded bg-slate-100 dark:bg-zinc-900"
              />
            ))}
          </div>
        </div>
        <div className="flex-1 p-6 space-y-6">
          <div className="h-10 w-64 animate-pulse rounded bg-slate-200 dark:bg-zinc-800" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="h-28 animate-pulse rounded-lg border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900"
              />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (loadError || !state) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6 dark:bg-zinc-950">
        <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 text-center dark:border-zinc-800 dark:bg-zinc-900">
          <AlertCircle className="mx-auto h-9 w-9 text-red-600 dark:text-red-400" />
          <h2 className="mt-3 font-display text-base font-semibold text-slate-900 dark:text-zinc-100">
            Байланыс орнату мүмкін болмады
          </h2>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-400">
            {loadError || 'Сервер жауап бермеді.'}
          </p>
          <button
            type="button"
            onClick={() => fetchState(true)}
            className="mt-4 inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Қайта жүктеу</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-zinc-950 dark:text-zinc-100">
      <Sidebar
        activeSection={activeSection}
        onSelect={setActiveSection}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        hostLabel={`${state.metrics.host}:${state.metrics.port}`}
        userCount={state.users.length}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activeSection={activeSection}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onRefresh={() => fetchState(false)}
          refreshing={refreshing}
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((d) => !d)}
          onOpenSqlEditor={() => setActiveSection('sql-editor')}
        />

        <main className="flex-1 p-4 lg:p-6">
          <div className="mx-auto max-w-[1400px]">
            {activeSection === 'overview' && (
              <OverviewView
                state={state}
                onNavigate={setActiveSection}
                onQuickAddUser={handleQuickAddUser}
              />
            )}
            {activeSection === 'users' && (
              <UsersView
                state={state}
                onRefresh={() => fetchState(false)}
                onNotify={addToast}
                externalCreateTrigger={quickAddUserTrigger}
              />
            )}
            {activeSection === 'privileges' && (
              <PrivilegesView
                state={state}
                onRefresh={() => fetchState(false)}
                onNotify={addToast}
              />
            )}
            {activeSection === 'roles' && (
              <RolesView
                state={state}
                onRefresh={() => fetchState(false)}
                onNotify={addToast}
              />
            )}
            {activeSection === 'limits' && (
              <LimitsView
                state={state}
                onRefresh={() => fetchState(false)}
                onNotify={addToast}
              />
            )}
            {activeSection === 'variables' && (
              <VariablesView
                state={state}
                onRefresh={() => fetchState(false)}
                onNotify={addToast}
              />
            )}
            {activeSection === 'sql-editor' && (
              <SqlEditorView
                onRefresh={() => fetchState(false)}
                onNotify={addToast}
              />
            )}
            {activeSection === 'utilities' && (
              <UtilitiesView onNotify={addToast} />
            )}
            {activeSection === 'settings' && (
              <SettingsView
                state={state}
                darkMode={darkMode}
                onToggleTheme={() => setDarkMode((d) => !d)}
              />
            )}
          </div>
        </main>
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
