import {
  Activity,
  CheckCircle2,
  Database,
  FileCode2,
  Search,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { ActivityLogEntry, WorkspaceState } from '../../types/mysql';
import { Modal } from '../ui/Modal';
import { SqlPreviewBox } from '../ui/SqlPreviewBox';

interface SettingsViewProps {
  state: WorkspaceState;
  darkMode: boolean;
  onToggleTheme: () => void;
}

export function SettingsView({ state, darkMode, onToggleTheme }: SettingsViewProps) {
  const [activeTab, setActiveTab] = useState<'logs' | 'connection' | 'system'>('logs');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'success' | 'warning' | 'error'>('all');
  const [selectedLog, setSelectedLog] = useState<ActivityLogEntry | null>(null);

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.activityLog.filter((log) => {
      if (statusFilter !== 'all' && log.status !== statusFilter) return false;
      if (!q) return true;
      return (
        log.action.toLowerCase().includes(q) ||
        log.administrator.toLowerCase().includes(q) ||
        log.target.toLowerCase().includes(q) ||
        log.sqlCommand.toLowerCase().includes(q)
      );
    });
  }, [state.activityLog, search, statusFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-zinc-100">
            Жүйе параметрлері және әрекеттер журналы
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-zinc-400">
            Әкімшілік операциялар аудиті, серверге қосылу параметрлері және интерфейс баптаулары
          </p>
        </div>

        <div className="inline-flex rounded-md bg-slate-100 p-0.5 dark:bg-zinc-800 self-start">
          {(
            [
              { id: 'logs', label: 'Әрекеттер журналы' },
              { id: 'connection', label: 'MySQL қосылымы' },
              { id: 'system', label: 'Интерфейс' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'logs' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-slate-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Әрекет, әкімші, нысан немесе SQL бойынша іздеу..."
                className="h-9 w-full rounded-md border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div className="inline-flex rounded-md bg-slate-100 p-0.5 dark:bg-zinc-800 self-start">
              {(
                [
                  { id: 'all', label: 'Барлығы' },
                  { id: 'success', label: 'Сәтті' },
                  { id: 'warning', label: 'Ескерту' },
                  { id: 'error', label: 'Қате' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStatusFilter(item.id)}
                  className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    statusFilter === item.id
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                      : 'text-slate-600 dark:text-zinc-400'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            {filteredLogs.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
                <Activity className="h-8 w-8 text-slate-300 dark:text-zinc-600" />
                <p className="mt-2.5 text-sm font-medium text-slate-900 dark:text-zinc-100">
                  Әрекеттер журналында жазба табылмады
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                  Сүзгі параметрлерін өзгертіп көріңіз.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                      <th className="px-4 py-3 font-medium">Әрекет</th>
                      <th className="px-4 py-3 font-medium">Әкімші</th>
                      <th className="px-4 py-3 font-medium">Байланысты нысан</th>
                      <th className="px-4 py-3 font-medium">Күйі</th>
                      <th className="px-4 py-3 font-medium">Күні мен уақыты</th>
                      <th className="px-4 py-3 text-right font-medium">SQL</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                    {filteredLogs.map((log) => (
                      <tr
                        key={log.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                      >
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-zinc-100">
                          {log.action}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-700 dark:text-zinc-300">
                          {log.administrator}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-600 dark:text-zinc-400 max-w-[240px] truncate">
                          {log.target}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-medium ${
                              log.status === 'success'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : log.status === 'warning'
                                  ? 'text-amber-700 dark:text-amber-400'
                                  : 'text-red-700 dark:text-red-400'
                            }`}
                          >
                            {log.status === 'success'
                              ? 'Сәтті'
                              : log.status === 'warning'
                                ? 'Ескерту'
                                : 'Қате'}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                          {log.timestamp}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedLog(log)}
                            className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium text-blue-600 hover:bg-blue-50 dark:text-blue-400 dark:hover:bg-blue-950/40"
                          >
                            <FileCode2 className="h-3.5 w-3.5" />
                            <span>Қарау</span>
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'connection' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2.5">
              <Server className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                MySQL серверіне қосылу параметрлері
              </h3>
            </div>

            <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-md border border-slate-200 p-3 dark:border-zinc-800">
                <dt className="text-slate-500 dark:text-zinc-400">Хост (MYSQL_HOST)</dt>
                <dd className="mt-1 font-mono font-medium text-slate-900 dark:text-zinc-100">
                  {state.connectionInfo.host}
                </dd>
              </div>
              <div className="rounded-md border border-slate-200 p-3 dark:border-zinc-800">
                <dt className="text-slate-500 dark:text-zinc-400">Порт (MYSQL_PORT)</dt>
                <dd className="mt-1 font-mono font-medium tabular-nums text-slate-900 dark:text-zinc-100">
                  {state.connectionInfo.port}
                </dd>
              </div>
              <div className="rounded-md border border-slate-200 p-3 dark:border-zinc-800">
                <dt className="text-slate-500 dark:text-zinc-400">Пайдаланушы (MYSQL_USER)</dt>
                <dd className="mt-1 font-mono font-medium text-slate-900 dark:text-zinc-100">
                  {state.connectionInfo.user}
                </dd>
              </div>
              <div className="rounded-md border border-slate-200 p-3 dark:border-zinc-800">
                <dt className="text-slate-500 dark:text-zinc-400">Деректер қоры (MYSQL_DATABASE)</dt>
                <dd className="mt-1 font-mono font-medium text-slate-900 dark:text-zinc-100">
                  {state.connectionInfo.database}
                </dd>
              </div>
            </dl>

            <div className="flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-950">
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="text-slate-700 dark:text-zinc-300">
                Тіркелгі деректері серверлік орта айнымалылары арқылы қорғалған және параметрленген сұраулар қолданылады.
              </span>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4 dark:border-zinc-800 dark:bg-zinc-900">
            <div className="flex items-center gap-2.5">
              <Database className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Орта айнымалыларының құрылымы
              </h3>
            </div>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
              Сыртқы MySQL 8.0+ серверіне тікелей қосылу үшін сервер ортасында төмендегі айнымалыларды орнатыңыз:
            </p>
            <SqlPreviewBox
              label=".env конфигурация үлгісі"
              sql={`MYSQL_HOST=10.24.0.10\nMYSQL_PORT=3306\nMYSQL_USER=dba_almas\nMYSQL_PASSWORD=********\nMYSQL_DATABASE=commerce_prod`}
            />
          </div>
        </div>
      )}

      {activeTab === 'system' && (
        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-5 max-w-2xl dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Көрсетілім тақырыбы
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                Ашық немесе қараңғы басқару панелі тақырыбын таңдаңыз
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              className="rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 transition-colors"
            >
              {darkMode ? 'Ашық тақырыпқа ауысу' : 'Қараңғы тақырыпқа ауысу'}
            </button>
          </div>

          <div className="border-t border-slate-200 pt-4 dark:border-zinc-800">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-500 dark:text-zinc-400">Интерфейс тілі</span>
              <span className="inline-flex items-center gap-1.5 font-medium text-slate-900 dark:text-zinc-100">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                Қазақ тілі (kk-KZ)
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Log SQL Modal */}
      <Modal
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title="Операцияның SQL журналы"
        subtitle={selectedLog ? `${selectedLog.action} · ${selectedLog.timestamp}` : ''}
      >
        {selectedLog && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-md border border-slate-200 p-3 dark:border-zinc-800">
                <span className="text-slate-500 dark:text-zinc-400">Әкімші</span>
                <p className="mt-1 font-mono font-medium text-slate-900 dark:text-zinc-100">
                  {selectedLog.administrator}
                </p>
              </div>
              <div className="rounded-md border border-slate-200 p-3 dark:border-zinc-800">
                <span className="text-slate-500 dark:text-zinc-400">Нысан</span>
                <p className="mt-1 font-mono font-medium text-slate-900 dark:text-zinc-100 truncate">
                  {selectedLog.target}
                </p>
              </div>
            </div>
            <SqlPreviewBox sql={selectedLog.sqlCommand} label="Тіркелген SQL пәрмені" />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                Жабу
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
