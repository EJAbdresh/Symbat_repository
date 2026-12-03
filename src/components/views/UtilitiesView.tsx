import { Check, Copy, Play, Terminal } from 'lucide-react';
import { useState } from 'react';
import { MYSQL_UTILITIES, type MysqlUtilitySpec } from '../../data/utilitiesData';
import type { ToastMessage } from '../ui/Toast';

interface UtilitiesViewProps {
  onNotify: (msg: Omit<ToastMessage, 'id'>) => void;
}

export function UtilitiesView({ onNotify }: UtilitiesViewProps) {
  const [selectedId, setSelectedId] = useState<MysqlUtilitySpec['id']>('mysql');
  const [selectedExampleIdx, setSelectedExampleIdx] = useState(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [simulatedOutput, setSimulatedOutput] = useState<string | null>(null);

  const activeUtil =
    MYSQL_UTILITIES.find((u) => u.id === selectedId) || MYSQL_UTILITIES[0];
  const activeExample =
    activeUtil.interactiveExamples[selectedExampleIdx] ||
    activeUtil.interactiveExamples[0];

  const handleSelectUtility = (id: MysqlUtilitySpec['id']) => {
    setSelectedId(id);
    setSelectedExampleIdx(0);
    setSimulatedOutput(null);
  };

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      onNotify({
        type: 'success',
        title: 'Пәрмен көшірілді',
        description: text,
      });
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-zinc-100">
          Әкімшілік утилиталар
        </h2>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-zinc-400">
          MySQL экожүйесінің алты негізгі командалық жол утилитасы, параметрлері және орындалу нәтижелері
        </p>
      </div>

      {/* Six Utility Selector Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {MYSQL_UTILITIES.map((util) => {
          const active = util.id === selectedId;
          return (
            <button
              key={util.id}
              type="button"
              onClick={() => handleSelectUtility(util.id)}
              className={`flex flex-col items-start rounded-lg border p-4 text-left transition-colors ${
                active
                  ? 'border-blue-600 bg-blue-50/50 dark:border-blue-500 dark:bg-blue-950/30'
                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700'
              }`}
            >
              <div className="flex w-full items-center justify-between">
                <span className="inline-flex items-center gap-2 font-mono text-sm font-semibold text-slate-900 dark:text-zinc-100">
                  <Terminal
                    className={`h-4 w-4 ${
                      active
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-slate-400 dark:text-zinc-500'
                    }`}
                  />
                  {util.name}
                </span>
                <span
                  className={`text-[11px] font-medium ${
                    active
                      ? 'text-blue-700 dark:text-blue-300'
                      : 'text-slate-400 dark:text-zinc-500'
                  }`}
                >
                  {active ? 'Таңдалды' : 'Ашу'}
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
                {util.shortPurpose}
              </p>
            </button>
          );
        })}
      </div>

      {/* Selected Utility Detail Workspace */}
      <div className="rounded-lg border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="border-b border-slate-200 p-5 dark:border-zinc-800">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="font-mono text-lg font-semibold text-slate-900 dark:text-zinc-100">
                {activeUtil.name}
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-zinc-300 leading-relaxed">
                {activeUtil.description}
              </p>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-2">
          {/* Interactive Command & Output */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Интерактивті пәрмен үлгілері
              </span>
              <div className="inline-flex rounded-md bg-slate-100 p-0.5 dark:bg-zinc-800">
                {activeUtil.interactiveExamples.map((ex, idx) => (
                  <button
                    key={ex.title}
                    type="button"
                    onClick={() => {
                      setSelectedExampleIdx(idx);
                      setSimulatedOutput(null);
                    }}
                    className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      selectedExampleIdx === idx
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                        : 'text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    Үлгі {idx + 1}
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 dark:border-zinc-800 dark:bg-zinc-950">
              <div className="flex items-center justify-between border-b border-slate-200 px-3.5 py-2 dark:border-zinc-800">
                <span className="text-xs font-medium text-slate-600 dark:text-zinc-400">
                  {activeExample.title}
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleCopy(activeExample.command, activeUtil.id)}
                    className="inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-200/70 dark:text-zinc-300 dark:hover:bg-zinc-800 transition-colors"
                  >
                    {copiedId === activeUtil.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Көшірілді</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Көшіру</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSimulatedOutput(activeExample.output)}
                    className="inline-flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-700 transition-colors"
                  >
                    <Play className="h-3 w-3" />
                    <span>Нәтижені көру</span>
                  </button>
                </div>
              </div>
              <pre className="overflow-x-auto p-3.5 font-mono text-xs text-slate-900 dark:text-zinc-100">
                $ {activeExample.command}
              </pre>
            </div>

            <div>
              <span className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
                Терминал шығысының үлгісі
              </span>
              <pre className="mt-2 overflow-x-auto rounded-lg border border-slate-200 bg-slate-900 p-4 font-mono text-xs leading-relaxed text-slate-100 dark:border-zinc-800 dark:bg-black">
                {simulatedOutput ?? activeExample.output}
              </pre>
            </div>
          </div>

          {/* Parameters Explanation */}
          <div>
            <h4 className="text-xs font-semibold text-slate-700 dark:text-zinc-300">
              Команда параметрлерінің түсіндірмесі
            </h4>
            <div className="mt-2.5 overflow-hidden rounded-lg border border-slate-200 dark:border-zinc-800">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                    <th className="px-3.5 py-2.5 font-medium">Параметр</th>
                    <th className="px-3.5 py-2.5 font-medium">Мақсаты</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {activeUtil.parameters.map((param) => (
                    <tr key={param.flag}>
                      <td className="px-3.5 py-2.5 font-mono font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap align-top">
                        {param.flag}
                      </td>
                      <td className="px-3.5 py-2.5 text-slate-600 dark:text-zinc-300 leading-relaxed">
                        {param.description}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
