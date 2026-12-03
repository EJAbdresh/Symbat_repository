import {
  Activity,
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Cpu,
  Database,
  HardDrive,
  KeyRound,
  Network,
  Shield,
  TerminalSquare,
  UserPlus,
  Users,
} from 'lucide-react';
import { useState } from 'react';
import type { NavSection, WorkspaceState } from '../../types/mysql';

interface OverviewViewProps {
  state: WorkspaceState;
  onNavigate: (section: NavSection) => void;
  onQuickAddUser: () => void;
}

function formatUptime(totalSeconds: number): string {
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  if (days > 0) return `${days} күн ${hours} сағ`;
  if (hours > 0) return `${hours} сағ ${minutes} мин`;
  return `${minutes} мин`;
}

export function OverviewView({
  state,
  onNavigate,
  onQuickAddUser,
}: OverviewViewProps) {
  const { metrics, users, activityLog, databases } = state;
  const [chartMetric, setChartMetric] = useState<'queries' | 'connections'>('queries');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const memoryPct = Math.round((metrics.memoryUsedMb / metrics.memoryTotalMb) * 100);
  const connPct = Math.round((metrics.activeConnections / metrics.maxConnections) * 100);
  const recentUsers = users.slice(0, 5);
  const recentLogs = activityLog.slice(0, 6);

  const series = metrics.activitySeries;
  const maxVal = Math.max(
    ...series.map((p) => (chartMetric === 'queries' ? p.queries : p.connections)),
    1
  );

  // SVG coordinate calculation
  const width = 760;
  const height = 220;
  const padLeft = 46;
  const padRight = 16;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const points = series.map((item, idx) => {
    const val = chartMetric === 'queries' ? item.queries : item.connections;
    const x = padLeft + (idx / Math.max(series.length - 1, 1)) * plotW;
    const y = padTop + plotH - (val / (maxVal * 1.12)) * plotH;
    return { x, y, val, item };
  });

  const linePath = points
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : '';

  const hoveredPoint = hoveredIdx !== null ? points[hoveredIdx] : null;

  return (
    <div className="space-y-6">
      {/* Header summary strip */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-zinc-100">
            Сервер күйі мен жүйелік шолу
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-zinc-400">
            <span>{metrics.host}:{metrics.port}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>{metrics.engine}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span className="font-mono text-xs">{metrics.characterSet}</span>
          </p>
        </div>

        {/* Quick actions */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onQuickAddUser}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Пайдаланушы қосу</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('privileges')}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
          >
            <KeyRound className="h-3.5 w-3.5" />
            <span>Құқық тағайындау</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('sql-editor')}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
          >
            <TerminalSquare className="h-3.5 w-3.5" />
            <span>SQL сұрау</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('roles')}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
          >
            <Shield className="h-3.5 w-3.5" />
            <span>Рөлдер</span>
          </button>
        </div>
      </div>

      {/* 8-metric grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* 1. Сервер күйі */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              MySQL серверінің күйі
            </span>
            <Activity className="h-4 w-4 text-slate-400 dark:text-zinc-500" />
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            {metrics.status === 'online' ? (
              <>
                <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span className="text-lg font-semibold text-emerald-700 dark:text-emerald-400">
                  Белсенді (Қалыпты)
                </span>
              </>
            ) : (
              <>
                <AlertCircle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="text-lg font-semibold text-amber-700 dark:text-amber-400">
                  Жүктеме жоғары
                </span>
              </>
            )}
          </div>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
            Орташа жылдамдық: {metrics.queriesPerSecond} сұрау/сек
          </p>
        </div>

        {/* 2. Сервер нұсқасы */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Сервер нұсқасы
            </span>
            <Database className="h-4 w-4 text-slate-400 dark:text-zinc-500" />
          </div>
          <p className="mt-2.5 truncate font-mono text-base font-semibold text-slate-900 dark:text-zinc-100">
            {metrics.version.split('-')[0]}
          </p>
          <p className="mt-1.5 truncate text-xs text-slate-500 dark:text-zinc-400">
            {metrics.version}
          </p>
        </div>

        {/* 3. Белсенді пайдаланушылар саны */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Белсенді пайдаланушылар
            </span>
            <Users className="h-4 w-4 text-slate-400 dark:text-zinc-500" />
          </div>
          <p className="mt-2.5 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
            {metrics.activeUsersCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
            Барлық тіркелгілер: {users.length}
          </p>
        </div>

        {/* 4. Деректер қорының саны */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Деректер қорының саны
            </span>
            <Database className="h-4 w-4 text-slate-400 dark:text-zinc-500" />
          </div>
          <p className="mt-2.5 font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
            {metrics.totalDatabasesCount}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400 tabular-nums">
            Жалпы көлем:{' '}
            {databases.reduce((acc, db) => acc + db.sizeMb, 0).toFixed(1)} МБ
          </p>
        </div>

        {/* 5. Белсенді қосылымдар */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Белсенді қосылымдар
            </span>
            <Network className="h-4 w-4 text-slate-400 dark:text-zinc-500" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1.5">
            <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
              {metrics.activeConnections}
            </span>
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-zinc-400">
              / {metrics.maxConnections} макс.
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
            <div
              className="h-full rounded-full bg-blue-600 transition-all"
              style={{ width: `${Math.min(100, connPct)}%` }}
            />
          </div>
        </div>

        {/* 6. Сервердің жұмыс уақыты */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Сервердің жұмыс уақыты
            </span>
            <Clock className="h-4 w-4 text-slate-400 dark:text-zinc-500" />
          </div>
          <p className="mt-2.5 text-2xl font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
            {formatUptime(metrics.uptimeSeconds)}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
            Үздіксіз қолжетімділік: 99.98%
          </p>
        </div>

        {/* 7. Жадты пайдалану */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              Жадты пайдалану (RAM)
            </span>
            <HardDrive className="h-4 w-4 text-slate-400 dark:text-zinc-500" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
              {memoryPct}%
            </span>
            <span className="font-mono text-xs tabular-nums text-slate-500 dark:text-zinc-400">
              {metrics.memoryUsedMb} / {metrics.memoryTotalMb} МБ
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
            <div
              className={`h-full rounded-full transition-all ${
                memoryPct > 85 ? 'bg-amber-600' : 'bg-emerald-600'
              }`}
              style={{ width: `${Math.min(100, memoryPct)}%` }}
            />
          </div>
        </div>

        {/* 8. CPU жүктемесі */}
        <div className="rounded-lg border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500 dark:text-zinc-400">
              CPU жүктемесі
            </span>
            <Cpu className="h-4 w-4 text-slate-400 dark:text-zinc-500" />
          </div>
          <div className="mt-2.5 flex items-baseline justify-between">
            <span className="font-mono text-2xl font-semibold tabular-nums text-slate-900 dark:text-zinc-100">
              {metrics.cpuPercent.toFixed(1)}%
            </span>
            <span className="text-xs text-slate-500 dark:text-zinc-400">
              8 ядро · x86_64
            </span>
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-zinc-800">
            <div
              className="h-full rounded-full bg-blue-600 transition-all"
              style={{ width: `${Math.min(100, metrics.cpuPercent)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Activity Chart + Databases Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-lg border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
                Деректер қорының белсенділік графигі (24 сағат)
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-zinc-400">
                Сағаттық сұраулар жиілігі мен ашық қосылымдар динамикасы
              </p>
            </div>
            <div className="inline-flex rounded-md bg-slate-100 p-0.5 dark:bg-zinc-800 self-start">
              <button
                type="button"
                onClick={() => setChartMetric('queries')}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  chartMetric === 'queries'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                Сұраулар / сек
              </button>
              <button
                type="button"
                onClick={() => setChartMetric('connections')}
                className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  chartMetric === 'connections'
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                Қосылымдар
              </button>
            </div>
          </div>

          <div className="relative mt-4">
            <svg
              viewBox={`0 0 ${width} ${height}`}
              className="h-56 w-full overflow-visible"
              role="img"
              aria-label="Деректер қоры белсенділігінің графигі"
            >
              <defs>
                <linearGradient id="activityGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#2563EB" stopOpacity="0.18" />
                  <stop offset="100%" stopColor="#2563EB" stopOpacity="0.0" />
                </linearGradient>
              </defs>

              {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                const y = padTop + plotH - ratio * plotH;
                const labelVal = Math.round(maxVal * 1.12 * ratio);
                return (
                  <g key={ratio}>
                    <line
                      x1={padLeft}
                      y1={y}
                      x2={width - padRight}
                      y2={y}
                      className="stroke-slate-200 dark:stroke-zinc-800"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={padLeft - 8}
                      y={y + 4}
                      textAnchor="end"
                      className="fill-slate-400 dark:fill-zinc-500 font-mono text-[10px]"
                    >
                      {labelVal}
                    </text>
                  </g>
                );
              })}

              {areaPath && <path d={areaPath} fill="url(#activityGrad)" />}
              {linePath && (
                <path
                  d={linePath}
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              )}

              {points.map((pt, idx) => (
                <g key={pt.item.time}>
                  <text
                    x={pt.x}
                    y={height - 8}
                    textAnchor="middle"
                    className="fill-slate-400 dark:fill-zinc-500 font-mono text-[10px]"
                  >
                    {pt.item.time}
                  </text>
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={hoveredIdx === idx ? 5 : 3}
                    className="fill-blue-600 stroke-white dark:stroke-zinc-900"
                    strokeWidth="2"
                  />
                  <rect
                    x={pt.x - plotW / (series.length * 2)}
                    y={padTop}
                    width={plotW / series.length}
                    height={plotH}
                    fill="transparent"
                    className="cursor-pointer"
                    onMouseEnter={() => setHoveredIdx(idx)}
                    onMouseLeave={() => setHoveredIdx(null)}
                  />
                </g>
              ))}
            </svg>

            {hoveredPoint && (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-zinc-800 dark:bg-zinc-950">
                <span className="font-mono font-medium text-slate-900 dark:text-zinc-100">
                  Уақыт: {hoveredPoint.item.time}
                </span>
                <div className="flex items-center gap-4 tabular-nums text-slate-600 dark:text-zinc-300">
                  <span>Сұраулар: {hoveredPoint.item.queries} / сек</span>
                  <span>Қосылымдар: {hoveredPoint.item.connections}</span>
                  <span>Баяу сұраулар: {hoveredPoint.item.slowQueries}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Databases Inventory */}
        <div className="rounded-lg border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Деректер қорлары
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('sql-editor')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
            >
              <span>SQL ашу</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-4 divide-y divide-slate-100 dark:divide-zinc-800">
            {databases.map((db) => (
              <div key={db.name} className="flex items-center justify-between py-2.5">
                <div className="min-w-0">
                  <p className="truncate font-mono text-xs font-medium text-slate-900 dark:text-zinc-100">
                    {db.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-zinc-400">
                    {db.tables.length} кесте · {db.charset}
                  </p>
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-zinc-300">
                  {db.sizeMb.toFixed(1)} МБ
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Split: Recent Admin Activities & Recently Created Users */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2 rounded-lg border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-zinc-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Соңғы әкімшілік әрекеттер
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('settings')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
            >
              Толық журнал
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
                  <th className="px-5 py-2.5 font-medium">Әрекет</th>
                  <th className="px-4 py-2.5 font-medium">Әкімші</th>
                  <th className="px-4 py-2.5 font-medium">Нысан</th>
                  <th className="px-4 py-2.5 font-medium">Күйі</th>
                  <th className="px-5 py-2.5 text-right font-medium">Уақыты</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {recentLogs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <td className="px-5 py-2.5 font-medium text-slate-900 dark:text-zinc-100">
                      {log.action}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-600 dark:text-zinc-300">
                      {log.administrator}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-500 dark:text-zinc-400 truncate max-w-[180px]">
                      {log.target}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`inline-flex items-center gap-1 font-medium ${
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
                    <td className="px-5 py-2.5 text-right font-mono tabular-nums text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                      {log.timestamp}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recently Created Users */}
        <div className="rounded-lg border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-zinc-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
              Соңғы тіркелген пайдаланушылар
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('users')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
            >
              Барлығы
            </button>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-zinc-800">
            {recentUsers.map((user) => (
              <div
                key={user.id}
                className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors"
              >
                <div className="min-w-0">
                  <p className="truncate font-mono text-xs font-semibold text-slate-900 dark:text-zinc-100">
                    '{user.username}'@'{user.host}'
                  </p>
                  <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-zinc-400">
                    {user.roles.length > 0 ? user.roles.join(', ') : 'Рөл тағайындалмаған'} ·{' '}
                    {user.createdAt}
                  </p>
                </div>
                <span
                  className={`shrink-0 text-xs font-medium ${
                    user.status === 'active'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {user.status === 'active' ? 'Белсенді' : 'Бұғатталған'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
