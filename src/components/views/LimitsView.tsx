import { Edit3, Gauge } from 'lucide-react';
import { useMemo, useState } from 'react';
import { api } from '../../lib/api';
import type { MysqlUser, WorkspaceState } from '../../types/mysql';
import { Modal } from '../ui/Modal';
import { SqlPreviewBox } from '../ui/SqlPreviewBox';
import type { ToastMessage } from '../ui/Toast';

interface LimitsViewProps {
  state: WorkspaceState;
  onRefresh: () => Promise<void>;
  onNotify: (msg: Omit<ToastMessage, 'id'>) => void;
}

export function LimitsView({ state, onRefresh, onNotify }: LimitsViewProps) {
  const [editingUser, setEditingUser] = useState<MysqlUser | null>(null);
  const [qph, setQph] = useState(0);
  const [uph, setUph] = useState(0);
  const [cph, setCph] = useState(0);
  const [muc, setMuc] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const openEditor = (user: MysqlUser) => {
    setEditingUser(user);
    setQph(user.maxQueriesPerHour);
    setUph(user.maxUpdatesPerHour);
    setCph(user.maxConnectionsPerHour);
    setMuc(user.maxUserConnections);
  };

  const sqlPreview = useMemo(() => {
    if (!editingUser) return '';
    return `ALTER USER '${editingUser.username}'@'${editingUser.host}' WITH MAX_QUERIES_PER_HOUR ${Math.max(
      0,
      Number(qph) || 0
    )} MAX_UPDATES_PER_HOUR ${Math.max(
      0,
      Number(uph) || 0
    )} MAX_CONNECTIONS_PER_HOUR ${Math.max(
      0,
      Number(cph) || 0
    )} MAX_USER_CONNECTIONS ${Math.max(0, Number(muc) || 0)};`;
  }, [editingUser, qph, uph, cph, muc]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setSubmitting(true);
    try {
      await api.updateUserLimits(editingUser.id, {
        maxQueriesPerHour: qph,
        maxUpdatesPerHour: uph,
        maxConnectionsPerHour: cph,
        maxUserConnections: muc,
      });
      await onRefresh();
      setEditingUser(null);
      onNotify({
        type: 'success',
        title: 'Шектеулер сақталды',
        description: `'${editingUser.username}'@'${editingUser.host}' ресурс шектеулері жаңартылды.`,
      });
    } catch (err) {
      onNotify({
        type: 'error',
        title: 'Сақтау қатесі',
        description: err instanceof Error ? err.message : 'Өзгерісті сақтау сәтсіз аяқталды.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const formatLimit = (val: number) => (val === 0 ? 'Шектеусіз (0)' : val.toLocaleString('kk-KZ'));

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-zinc-100">
          Ресурстарды шектеу
        </h2>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-zinc-400">
          Жеке пайдаланушылар үшін сағаттық сұраулар, жаңартулар және бір мезгілдегі қосылым шектеулері (0 = шектеусіз)
        </p>
      </div>

      {/* Limits Explanation Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            key: 'MAX_QUERIES_PER_HOUR',
            desc: 'Бір сағат ішінде пайдаланушы орындай алатын сұраулар саны.',
          },
          {
            key: 'MAX_UPDATES_PER_HOUR',
            desc: 'Бір сағатта деректерді өзгерту (INSERT/UPDATE/DELETE) шегі.',
          },
          {
            key: 'MAX_CONNECTIONS_PER_HOUR',
            desc: 'Бір сағат ішінде серверге жаңа қосылым ашу лимиті.',
          },
          {
            key: 'MAX_USER_CONNECTIONS',
            desc: 'Бір уақытта ашық тұратын қатарлас қосылымдардың ең жоғарғы саны.',
          },
        ].map((item) => (
          <div
            key={item.key}
            className="rounded-lg border border-slate-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
          >
            <div className="flex items-center gap-2">
              <Gauge className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <span className="font-mono text-xs font-semibold text-slate-900 dark:text-zinc-100 truncate">
                {item.key}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-500 dark:text-zinc-400">
              {item.desc}
            </p>
          </div>
        ))}
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                <th className="px-4 py-3 font-medium">Пайдаланушы</th>
                <th className="px-4 py-3 text-right font-mono font-medium">
                  MAX_QUERIES_PER_HOUR
                </th>
                <th className="px-4 py-3 text-right font-mono font-medium">
                  MAX_UPDATES_PER_HOUR
                </th>
                <th className="px-4 py-3 text-right font-mono font-medium">
                  MAX_CONNECTIONS_PER_HOUR
                </th>
                <th className="px-4 py-3 text-right font-mono font-medium">
                  MAX_USER_CONNECTIONS
                </th>
                <th className="px-4 py-3 text-right font-medium">Баптау</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
              {state.users.map((user) => (
                <tr
                  key={user.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                >
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-zinc-100">
                    '{user.username}'@'{user.host}'
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-zinc-300">
                    {formatLimit(user.maxQueriesPerHour)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-zinc-300">
                    {formatLimit(user.maxUpdatesPerHour)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-zinc-300">
                    {formatLimit(user.maxConnectionsPerHour)}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700 dark:text-zinc-300">
                    {formatLimit(user.maxUserConnections)}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openEditor(user)}
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700 transition-colors"
                    >
                      <Edit3 className="h-3 w-3" />
                      <span>Өзгерту</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Modal */}
      <Modal
        open={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title="Ресурс шектеулерін баптау"
        subtitle={editingUser ? `'${editingUser.username}'@'${editingUser.host}'` : ''}
        maxWidthClass="max-w-xl"
      >
        {editingUser && (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block font-mono text-xs font-medium text-slate-700 dark:text-zinc-300">
                  MAX_QUERIES_PER_HOUR
                </label>
                <input
                  type="number"
                  min={0}
                  value={qph}
                  onChange={(e) => setQph(Math.max(0, Number(e.target.value)))}
                  className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>

              <div>
                <label className="block font-mono text-xs font-medium text-slate-700 dark:text-zinc-300">
                  MAX_UPDATES_PER_HOUR
                </label>
                <input
                  type="number"
                  min={0}
                  value={uph}
                  onChange={(e) => setUph(Math.max(0, Number(e.target.value)))}
                  className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>

              <div>
                <label className="block font-mono text-xs font-medium text-slate-700 dark:text-zinc-300">
                  MAX_CONNECTIONS_PER_HOUR
                </label>
                <input
                  type="number"
                  min={0}
                  value={cph}
                  onChange={(e) => setCph(Math.max(0, Number(e.target.value)))}
                  className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>

              <div>
                <label className="block font-mono text-xs font-medium text-slate-700 dark:text-zinc-300">
                  MAX_USER_CONNECTIONS
                </label>
                <input
                  type="number"
                  min={0}
                  value={muc}
                  onChange={(e) => setMuc(Math.max(0, Number(e.target.value)))}
                  className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
                />
              </div>
            </div>

            <SqlPreviewBox sql={sqlPreview} label="Генерацияланған ALTER USER сұрауы" />

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                Бас тарту
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? 'Сақталуда...' : 'Шектеулерді сақтау'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
