import { CheckCircle2, Clock, Eraser, History, Play, TerminalSquare, XCircle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { api } from '../../lib/api';
import type { SqlExecutionResponse, SqlHistoryItem } from '../../types/mysql';
import type { ToastMessage } from '../ui/Toast';

interface SqlEditorViewProps {
  onRefresh: () => Promise<void>;
  onNotify: (msg: Omit<ToastMessage, 'id'>) => void;
}

const EXAMPLE_QUERIES = [
  {
    label: 'Деректер қорлары',
    sql: 'SHOW DATABASES;',
  },
  {
    label: 'Пайдаланушылар тізімі',
    sql: 'SELECT User, Host, plugin, account_locked FROM mysql.user;',
  },
  {
    label: 'Тапсырыстар үлгісі',
    sql: 'SELECT id, customer_id, total_kzt, status, created_at FROM commerce_prod.orders LIMIT 5;',
  },
  {
    label: 'Белсенді үдерістер',
    sql: 'SHOW PROCESSLIST;',
  },
  {
    label: 'Жүйелік айнымалылар',
    sql: 'SHOW VARIABLES;',
  },
  {
    label: 'Қол жеткізу құқықтары',
    sql: 'SHOW GRANTS;',
  },
];

const SQL_KEYWORD_RE =
  /\b(SELECT|FROM|WHERE|LIMIT|ORDER|BY|GROUP|SHOW|DATABASES|TABLES|VARIABLES|PROCESSLIST|GRANTS|CREATE|USER|ROLE|ALTER|DROP|GRANT|REVOKE|ON|TO|SET|GLOBAL|SESSION|INSERT|INTO|VALUES|UPDATE|DELETE|JOIN|AND|OR|AS|OPTIMIZE|TABLE)\b/gi;

function renderHighlightedLine(line: string) {
  if (!line) return ' ';
  const parts: Array<{ text: string; cls: string }> = [];
  let lastIndex = 0;
  const tokenRegex = /(--.*$|'[^']*'|`[^`]*`|\b\d+(?:\.\d+)?\b|\b(?:SELECT|FROM|WHERE|LIMIT|ORDER|BY|GROUP|SHOW|DATABASES|TABLES|VARIABLES|PROCESSLIST|GRANTS|CREATE|USER|ROLE|ALTER|DROP|GRANT|REVOKE|ON|TO|SET|GLOBAL|SESSION|INSERT|INTO|VALUES|UPDATE|DELETE|JOIN|AND|OR|AS|OPTIMIZE|TABLE)\b)/gi;

  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      parts.push({ text: line.slice(lastIndex, match.index), cls: '' });
    }
    const token = match[0];
    let cls = '';
    if (token.startsWith('--')) {
      cls = 'text-slate-400 dark:text-zinc-500 italic';
    } else if (token.startsWith("'")) {
      cls = 'text-emerald-600 dark:text-emerald-400';
    } else if (token.startsWith('`')) {
      cls = 'text-amber-700 dark:text-amber-300';
    } else if (/^\d/.test(token)) {
      cls = 'text-violet-600 dark:text-violet-400';
    } else if (SQL_KEYWORD_RE.test(token)) {
      SQL_KEYWORD_RE.lastIndex = 0;
      cls = 'text-blue-600 dark:text-blue-400 font-semibold';
    }
    parts.push({ text: token, cls });
    lastIndex = match.index + token.length;
  }

  if (lastIndex < line.length) {
    parts.push({ text: line.slice(lastIndex), cls: '' });
  }

  return parts.map((p, idx) =>
    p.cls ? (
      <span key={idx} className={p.cls}>
        {p.text}
      </span>
    ) : (
      <span key={idx}>{p.text}</span>
    )
  );
}

export function SqlEditorView({ onRefresh, onNotify }: SqlEditorViewProps) {
  const [sql, setSql] = useState(
    'SELECT id, customer_id, total_kzt, status, created_at FROM commerce_prod.orders LIMIT 5;'
  );
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<SqlExecutionResponse | null>(null);
  const [history, setHistory] = useState<SqlHistoryItem[]>([
    {
      id: 'hist-1',
      sql: 'SHOW DATABASES;',
      executedAt: '05:24:10',
      executionTimeMs: 4,
      status: 'success',
      rowCount: 5,
    },
    {
      id: 'hist-2',
      sql: 'SELECT User, Host, plugin, account_locked FROM mysql.user;',
      executedAt: '05:19:42',
      executionTimeMs: 7,
      status: 'success',
      rowCount: 7,
    },
  ]);

  const lines = useMemo(() => sql.split('\n'), [sql]);

  const handleRun = async () => {
    const trimmed = sql.trim();
    if (!trimmed) {
      onNotify({
        type: 'warning',
        title: 'Сұрау бос',
        description: 'Орындау үшін SQL командасын енгізіңіз.',
      });
      return;
    }

    setRunning(true);
    try {
      const res = await api.executeSql(trimmed);
      setResult(res);

      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

      setHistory((prev) => [
        {
          id: `hist-${Date.now()}`,
          sql: trimmed,
          executedAt: timeStr,
          executionTimeMs: res.executionTimeMs,
          status: res.error ? 'error' : 'success',
          rowCount: res.rows.length,
        },
        ...prev.slice(0, 19),
      ]);

      if (res.error) {
        onNotify({
          type: 'error',
          title: 'SQL орындау қатесі',
          description: res.error,
        });
      } else {
        onNotify({
          type: 'success',
          title: 'Сұрау орындалды',
          description: `${res.message} (${res.executionTimeMs} мс)`,
        });
      }
      await onRefresh();
    } catch (err) {
      onNotify({
        type: 'error',
        title: 'Қате',
        description: err instanceof Error ? err.message : 'Сұрауды орындау мүмкін болмады.',
      });
    } finally {
      setRunning(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      handleRun();
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-zinc-100">
            SQL редакторы
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-zinc-400">
            Синтаксистік бояумен SQL сұрауларын жазу, орындау және нәтижелерді кесте түрінде талдау
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSql('');
              setResult(null);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap"
          >
            <Eraser className="h-3.5 w-3.5" />
            <span>Тазалау</span>
          </button>

          <button
            type="button"
            onClick={handleRun}
            disabled={running}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{running ? 'Орындалуда...' : 'Сұрауды орындау'}</span>
          </button>
        </div>
      </div>

      {/* Example SQL Presets */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs font-medium text-slate-500 dark:text-zinc-400">
          Үлгі сұраулар:
        </span>
        {EXAMPLE_QUERIES.map((ex) => (
          <button
            key={ex.label}
            type="button"
            onClick={() => setSql(ex.sql)}
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:border-blue-400 hover:text-blue-700 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-blue-500 dark:hover:text-blue-300 transition-colors whitespace-nowrap"
          >
            {ex.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-4">
        {/* Main Editor & Results */}
        <div className="xl:col-span-3 space-y-5">
          {/* Code Editor Surface */}
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-500 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
              <div className="flex items-center gap-2">
                <TerminalSquare className="h-3.5 w-3.5" />
                <span className="font-mono">query.sql</span>
              </div>
              <span className="text-[11px]">Жылдам орындау: Ctrl + Enter</span>
            </div>

            <div className="relative flex min-h-[190px] font-mono text-[13px] leading-6">
              {/* Line Numbers */}
              <div
                className="select-none border-r border-slate-100 bg-slate-50/50 px-3 py-3 text-right text-xs text-slate-400 tabular-nums dark:border-zinc-800/80 dark:bg-zinc-900/40 dark:text-zinc-600"
                aria-hidden="true"
              >
                {lines.map((_, idx) => (
                  <div key={idx} className="leading-6">
                    {idx + 1}
                  </div>
                ))}
              </div>

              {/* Layered Syntax Highlighted Overlay + Transparent Textarea */}
              <div className="relative flex-1 overflow-x-auto">
                <pre
                  aria-hidden="true"
                  className="pointer-events-none m-0 whitespace-pre-wrap break-words p-3 font-mono text-[13px] leading-6 text-slate-800 dark:text-zinc-200"
                >
                  {lines.map((line, i) => (
                    <div key={i} className="min-h-6">
                      {renderHighlightedLine(line)}
                    </div>
                  ))}
                </pre>
                <textarea
                  value={sql}
                  onChange={(e) => setSql(e.target.value)}
                  onKeyDown={handleKeyDown}
                  spellCheck={false}
                  aria-label="SQL редакторы"
                  placeholder="SQL сұрауын осында жазыңыз..."
                  className="absolute inset-0 h-full w-full resize-none bg-transparent p-3 font-mono text-[13px] leading-6 text-transparent caret-slate-900 selection:bg-blue-500/20 focus:outline-none dark:caret-zinc-100"
                />
              </div>
            </div>
          </div>

          {/* Results Area */}
          {result ? (
            <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-zinc-800">
                <div className="flex items-center gap-2 text-xs">
                  {result.error ? (
                    <XCircle className="h-4 w-4 text-red-600 dark:text-red-400 shrink-0" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  )}
                  <span
                    className={`font-medium ${
                      result.error
                        ? 'text-red-700 dark:text-red-400'
                        : 'text-slate-900 dark:text-zinc-100'
                    }`}
                  >
                    {result.error ? result.error : result.message}
                  </span>
                </div>

                <div className="flex items-center gap-3 font-mono text-xs tabular-nums text-slate-500 dark:text-zinc-400">
                  <span>Уақыт: {result.executionTimeMs} мс</span>
                  <span>Жолдар: {result.rows.length}</span>
                </div>
              </div>

              {!result.error && result.columns.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-600 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-300">
                        {result.columns.map((col) => (
                          <th key={col} className="px-4 py-2.5 font-mono font-semibold whitespace-nowrap">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                      {result.rows.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                        >
                          {result.columns.map((col) => {
                            const val = row[col];
                            return (
                              <td
                                key={col}
                                className="px-4 py-2.5 font-mono text-slate-700 dark:text-zinc-300 whitespace-nowrap"
                              >
                                {val === null || val === undefined ? (
                                  <span className="italic text-slate-400 dark:text-zinc-500">
                                    NULL
                                  </span>
                                ) : (
                                  String(val)
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white px-6 py-10 text-center dark:border-zinc-800 dark:bg-zinc-900">
              <TerminalSquare className="mx-auto h-7 w-7 text-slate-300 dark:text-zinc-600" />
              <p className="mt-2 text-sm font-medium text-slate-900 dark:text-zinc-100">
                Сұрау нәтижесі осында көрсетіледі
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
                Жоғарыдағы үлгі сұраулардың бірін таңдаңыз немесе өз SQL сұрауыңызды іске қосыңыз.
              </p>
            </div>
          )}
        </div>

        {/* Query History Sidebar */}
        <div className="rounded-lg border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900 flex flex-col max-h-[540px]">
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-slate-500 dark:text-zinc-400" />
              <h3 className="text-xs font-semibold text-slate-900 dark:text-zinc-100">
                Сұраулар тарихы
              </h3>
            </div>
            <span className="font-mono text-[11px] tabular-nums text-slate-400">
              {history.length}
            </span>
          </div>

          <div className="flex-1 divide-y divide-slate-100 overflow-y-auto dark:divide-zinc-800">
            {history.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSql(item.sql)}
                className="w-full p-3 text-left hover:bg-slate-50 dark:hover:bg-zinc-800/50 transition-colors"
              >
                <div className="flex items-center justify-between text-[11px]">
                  <span
                    className={`font-medium ${
                      item.status === 'success'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {item.status === 'success' ? 'Сәтті' : 'Қате'}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono tabular-nums text-slate-400">
                    <Clock className="h-3 w-3" />
                    {item.executedAt} · {item.executionTimeMs} мс
                  </span>
                </div>
                <p className="mt-1.5 line-clamp-2 font-mono text-[11px] text-slate-700 dark:text-zinc-300">
                  {item.sql}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
