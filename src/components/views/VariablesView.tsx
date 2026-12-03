import { Edit3, Lock, Search, SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { api } from '../../lib/api';
import type { SystemVariable, VariableCategory, WorkspaceState } from '../../types/mysql';
import { Modal } from '../ui/Modal';
import { SqlPreviewBox } from '../ui/SqlPreviewBox';
import type { ToastMessage } from '../ui/Toast';

interface VariablesViewProps {
  state: WorkspaceState;
  onRefresh: () => Promise<void>;
  onNotify: (msg: Omit<ToastMessage, 'id'>) => void;
}

const CATEGORIES: ('Барлығы' | VariableCategory)[] = [
  'Барлығы',
  'Қосылымдар',
  'Жад және кэш',
  'InnoDB қозғалтқышы',
  'Қауіпсіздік және SQL',
  'Журналдау',
];

export function VariablesView({ state, onRefresh, onNotify }: VariablesViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'Барлығы' | VariableCategory>('Барлығы');
  const [scopeFilter, setScopeFilter] = useState<'ALL' | 'GLOBAL' | 'SESSION' | 'BOTH'>('ALL');

  const [editingVar, setEditingVar] = useState<SystemVariable | null>(null);
  const [editValue, setEditValue] = useState('');
  const [editScope, setEditScope] = useState<'GLOBAL' | 'SESSION'>('GLOBAL');
  const [submitting, setSubmitting] = useState(false);

  const filteredVariables = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.variables.filter((v) => {
      if (category !== 'Барлығы' && v.category !== category) return false;
      if (scopeFilter !== 'ALL' && v.scope !== scopeFilter) return false;
      if (!q) return true;
      return (
        v.name.toLowerCase().includes(q) ||
        v.description.toLowerCase().includes(q) ||
        v.currentValue.toLowerCase().includes(q)
      );
    });
  }, [state.variables, search, category, scopeFilter]);

  const openEditor = (variable: SystemVariable) => {
    setEditingVar(variable);
    setEditValue(variable.currentValue);
    setEditScope(variable.scope === 'SESSION' ? 'SESSION' : 'GLOBAL');
  };

  const sqlPreview = useMemo(() => {
    if (!editingVar) return '';
    const trimmed = editValue.trim() || editingVar.currentValue;
    const isNumeric = /^\d+(\.\d+)?$/.test(trimmed);
    const valSql = isNumeric ? trimmed : `'${trimmed.replace(/'/g, "''")}'`;
    const globalLine = `SET GLOBAL ${editingVar.name} = ${valSql};`;
    const sessionLine = `SET SESSION ${editingVar.name} = ${valSql};`;
    if (editingVar.scope === 'GLOBAL') return globalLine;
    if (editingVar.scope === 'SESSION') return sessionLine;
    return editScope === 'GLOBAL'
      ? `${globalLine}\n-- немесе ағымдағы сессия үшін:\n${sessionLine}`
      : `${sessionLine}\n-- немесе жаһандық деңгейде:\n${globalLine}`;
  }, [editingVar, editValue, editScope]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVar) return;
    if (!editValue.trim()) {
      onNotify({ type: 'error', title: 'Қате', description: 'Айнымалы мәні бос болмауы тиіс.' });
      return;
    }

    setSubmitting(true);
    try {
      await api.updateVariable({
        name: editingVar.name,
        value: editValue.trim(),
        scope: editScope,
      });
      await onRefresh();
      setEditingVar(null);
      onNotify({
        type: 'success',
        title: 'Айнымалы жаңартылды',
        description: `SET ${editScope} ${editingVar.name} = ${editValue.trim()}`,
      });
    } catch (err) {
      onNotify({
        type: 'error',
        title: 'Сақтау қатесі',
        description: err instanceof Error ? err.message : 'Айнымалыны өзгерту сәтсіз аяқталды.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-zinc-100">
          Жүйелік айнымалылар
        </h2>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-zinc-400">
          MySQL серверінің GLOBAL және SESSION деңгейіндегі конфигурациялық параметрлері
        </p>
      </div>

      {/* Search & Filters */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Айнымалы атауы немесе сипаттамасы бойынша іздеу..."
              className="h-9 w-full rounded-md border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <div className="inline-flex rounded-md bg-slate-100 p-0.5 dark:bg-zinc-800 self-start">
            {(['ALL', 'GLOBAL', 'SESSION', 'BOTH'] as const).map((sc) => (
              <button
                key={sc}
                type="button"
                onClick={() => setScopeFilter(sc)}
                className={`rounded px-2.5 py-1.5 font-mono text-[11px] font-medium transition-colors whitespace-nowrap ${
                  scopeFilter === sc
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                    : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
                }`}
              >
                {sc === 'ALL' ? 'Барлығы' : sc}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5 pt-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                category === cat
                  ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-500 dark:bg-blue-950/50 dark:text-blue-300'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-800'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Variables Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        {filteredVariables.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <SlidersHorizontal className="h-8 w-8 text-slate-300 dark:text-zinc-600" />
            <p className="mt-2.5 text-sm font-medium text-slate-900 dark:text-zinc-100">
              Сәйкес жүйелік айнымалы табылмады
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
              Сүзгіні немесе іздеу сұрауын өзгертіп көріңіз.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <th className="px-4 py-3 font-medium">Айнымалы атауы</th>
                  <th className="px-4 py-3 font-medium">Ағымдағы мән</th>
                  <th className="px-4 py-3 font-medium">Әдепкі мән</th>
                  <th className="px-4 py-3 font-medium">Аумақ (Scope)</th>
                  <th className="px-4 py-3 font-medium">Санат · Сипаттама</th>
                  <th className="px-4 py-3 text-right font-medium">Әрекет</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {filteredVariables.map((v) => (
                  <tr
                    key={v.name}
                    className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-zinc-100 whitespace-nowrap">
                      {v.name}
                    </td>
                    <td className="px-4 py-3 font-mono text-blue-700 dark:text-blue-400 max-w-[200px] truncate">
                      {v.currentValue}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-500 dark:text-zinc-400 max-w-[180px] truncate">
                      {v.defaultValue}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700 dark:text-zinc-300 whitespace-nowrap">
                      {v.scope === 'BOTH' ? 'GLOBAL / SESSION' : v.scope}
                    </td>
                    <td className="px-4 py-3 max-w-md">
                      <p className="text-[11px] font-medium text-slate-500 dark:text-zinc-400">
                        {v.category}
                      </p>
                      <p className="mt-0.5 text-slate-700 dark:text-zinc-300 leading-relaxed">
                        {v.description}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      {v.editable ? (
                        <button
                          type="button"
                          onClick={() => openEditor(v)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 transition-colors"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>Өзгерту</span>
                        </button>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] text-slate-400 dark:text-zinc-500">
                          <Lock className="h-3 w-3" />
                          <span>Тек оқу</span>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Edit Variable Modal */}
      <Modal
        open={Boolean(editingVar)}
        onClose={() => setEditingVar(null)}
        title="Жүйелік айнымалыны өзгерту"
        subtitle={editingVar ? editingVar.name : ''}
        maxWidthClass="max-w-xl"
      >
        {editingVar && (
          <form onSubmit={handleSave} className="space-y-4">
            <p className="text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
              {editingVar.description}
            </p>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Қолдану аумағы (Scope)
                </label>
                <div className="mt-1.5 inline-flex w-full rounded-md bg-slate-100 p-0.5 dark:bg-zinc-800">
                  <button
                    type="button"
                    disabled={editingVar.scope === 'SESSION'}
                    onClick={() => setEditScope('GLOBAL')}
                    className={`flex-1 rounded px-3 py-1.5 font-mono text-xs font-medium transition-colors disabled:opacity-40 ${
                      editScope === 'GLOBAL'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                        : 'text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    GLOBAL
                  </button>
                  <button
                    type="button"
                    disabled={editingVar.scope === 'GLOBAL'}
                    onClick={() => setEditScope('SESSION')}
                    className={`flex-1 rounded px-3 py-1.5 font-mono text-xs font-medium transition-colors disabled:opacity-40 ${
                      editScope === 'SESSION'
                        ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                        : 'text-slate-600 dark:text-zinc-400'
                    }`}
                  >
                    SESSION
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                  Жаңа мән (әдепкі: <span className="font-mono">{editingVar.defaultValue}</span>)
                </label>
                <input
                  type="text"
                  required
                  value={editValue}
                  onChange={(e) => setEditValue(e.target.value)}
                  className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
            </div>

            <SqlPreviewBox sql={sqlPreview} label="SET GLOBAL / SET SESSION алдын ала қарау" />

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingVar(null)}
                className="rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                Бас тарту
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? 'Қолданылуда...' : `SET ${editScope} орындау`}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
