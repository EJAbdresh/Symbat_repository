import { KeyRound, Plus, Search, Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { api } from '../../lib/api';
import {
  ALL_PRIVILEGES,
  type PrivilegeGrant,
  type PrivilegeName,
  type PrivilegeScope,
  type WorkspaceState,
} from '../../types/mysql';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { SqlPreviewBox } from '../ui/SqlPreviewBox';
import type { ToastMessage } from '../ui/Toast';

interface PrivilegesViewProps {
  state: WorkspaceState;
  onRefresh: () => Promise<void>;
  onNotify: (msg: Omit<ToastMessage, 'id'>) => void;
}

const SCOPE_LABELS: Record<PrivilegeScope, string> = {
  global: 'Жаһандық (*.*)',
  database: 'Деректер қоры (db.*)',
  table: 'Кесте (db.table)',
  column: 'Баған (db.table.col)',
};

export function PrivilegesView({ state, onRefresh, onNotify }: PrivilegesViewProps) {
  const userGrantees = state.users.map((u) => `${u.username}@${u.host}`);
  const roleGrantees = state.roles.map((r) => r.name);

  const [granteeType, setGranteeType] = useState<'user' | 'role'>('user');
  const [grantee, setGrantee] = useState<string>(userGrantees[0] || 'dba_almas@%');
  const [scope, setScope] = useState<PrivilegeScope>('database');
  const [database, setDatabase] = useState<string>(state.databases[0]?.name || 'commerce_prod');
  const [table, setTable] = useState<string>(
    state.databases[0]?.tables[0]?.name || 'orders'
  );
  const [column, setColumn] = useState<string>(
    state.databases[0]?.tables[0]?.columns[0] || 'id'
  );
  const [selectedPrivileges, setSelectedPrivileges] = useState<PrivilegeName[]>(['SELECT']);
  const [withGrantOption, setWithGrantOption] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'all' | PrivilegeScope>('all');
  const [revokeTarget, setRevokeTarget] = useState<PrivilegeGrant | null>(null);

  const currentDb = useMemo(
    () => state.databases.find((d) => d.name === database) || state.databases[0],
    [state.databases, database]
  );

  const currentTable = useMemo(
    () => currentDb?.tables.find((t) => t.name === table) || currentDb?.tables[0],
    [currentDb, table]
  );

  const handleGranteeTypeChange = (type: 'user' | 'role') => {
    setGranteeType(type);
    if (type === 'user') {
      setGrantee(userGrantees[0] || '');
    } else {
      setGrantee(roleGrantees[0] || '');
    }
  };

  const handleDatabaseChange = (dbName: string) => {
    setDatabase(dbName);
    const dbObj = state.databases.find((d) => d.name === dbName);
    const firstTbl = dbObj?.tables[0];
    setTable(firstTbl?.name || '');
    setColumn(firstTbl?.columns[0] || '');
  };

  const handleTableChange = (tblName: string) => {
    setTable(tblName);
    const tblObj = currentDb?.tables.find((t) => t.name === tblName);
    setColumn(tblObj?.columns[0] || '');
  };

  const togglePrivilege = (priv: PrivilegeName) => {
    setSelectedPrivileges((prev) =>
      prev.includes(priv) ? prev.filter((p) => p !== priv) : [...prev, priv]
    );
  };

  const sqlPreview = useMemo(() => {
    const privList = selectedPrivileges.length > 0 ? selectedPrivileges : (['SELECT'] as PrivilegeName[]);
    const targetObject =
      scope === 'global'
        ? '*.*'
        : scope === 'database'
          ? `\`${database}\`.*`
          : `\`${database}\`.\`${table}\``;

    const privClause =
      scope === 'column'
        ? privList.map((p) => `${p} (\`${column || 'id'}\`)`).join(', ')
        : privList.join(', ');

    const formattedGrantee = grantee.includes('@')
      ? grantee
          .split('@')
          .map((p) => `'${p}'`)
          .join('@')
      : `'${grantee}'`;

    return `GRANT ${privClause} ON ${targetObject} TO ${formattedGrantee}${
      withGrantOption ? ' WITH GRANT OPTION' : ''
    };`;
  }, [selectedPrivileges, scope, database, table, column, grantee, withGrantOption]);

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!grantee) {
      onNotify({ type: 'error', title: 'Қате', description: 'Пайдаланушыны немесе рөлді таңдаңыз.' });
      return;
    }
    if (selectedPrivileges.length === 0) {
      onNotify({ type: 'error', title: 'Қате', description: 'Кемінде бір құқық түрін белгілеңіз.' });
      return;
    }

    setSubmitting(true);
    try {
      await api.grantPrivileges({
        granteeType,
        grantee,
        scope,
        database: scope === 'global' ? '*' : database,
        table: scope === 'global' || scope === 'database' ? '*' : table,
        column: scope === 'column' ? column : '',
        privileges: selectedPrivileges,
        withGrantOption,
      });
      await onRefresh();
      onNotify({
        type: 'success',
        title: 'Қол жеткізу құқығы берілді',
        description: `${grantee} үшін таңдалған құқықтар тағайындалды.`,
      });
    } catch (err) {
      onNotify({
        type: 'error',
        title: 'Құқық беру қатесі',
        description: err instanceof Error ? err.message : 'Сұрауды орындау мүмкін болмады.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmRevoke = async () => {
    if (!revokeTarget) return;
    setSubmitting(true);
    try {
      await api.revokePrivilege(revokeTarget.id);
      await onRefresh();
      onNotify({
        type: 'warning',
        title: 'Құқық қайтарып алынды',
        description: `${revokeTarget.grantee} нысанынан құқықтар алынып тасталды.`,
      });
      setRevokeTarget(null);
    } catch (err) {
      onNotify({
        type: 'error',
        title: 'Қате',
        description: err instanceof Error ? err.message : 'Құқықты қайтарып алу сәтсіз аяқталды.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const filteredGrants = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.privileges.filter((g) => {
      if (scopeFilter !== 'all' && g.scope !== scopeFilter) return false;
      if (!q) return true;
      return (
        g.grantee.toLowerCase().includes(q) ||
        g.database.toLowerCase().includes(q) ||
        g.table.toLowerCase().includes(q) ||
        g.privileges.some((p) => p.toLowerCase().includes(q))
      );
    });
  }, [state.privileges, search, scopeFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-zinc-100">
          Қол жеткізу құқықтарын басқару
        </h2>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-zinc-400">
          Жаһандық, деректер қоры, кесте және баған деңгейіндегі GRANT / REVOKE операциялары
        </p>
      </div>

      {/* Grant Builder */}
      <form
        onSubmit={handleGrant}
        className="rounded-lg border border-slate-200 bg-white p-5 space-y-5 dark:border-zinc-800 dark:bg-zinc-900"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Жаңа құқық тағайындау (GRANT)
          </h3>

          <div className="inline-flex rounded-md bg-slate-100 p-0.5 dark:bg-zinc-800 self-start">
            <button
              type="button"
              onClick={() => handleGranteeTypeChange('user')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                granteeType === 'user'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                  : 'text-slate-600 dark:text-zinc-400'
              }`}
            >
              Пайдаланушыға
            </button>
            <button
              type="button"
              onClick={() => handleGranteeTypeChange('role')}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
                granteeType === 'role'
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                  : 'text-slate-600 dark:text-zinc-400'
              }`}
            >
              Рөлге
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
              {granteeType === 'user' ? 'Пайдаланушы (user@host)' : 'Рөл атауы'}
            </label>
            <select
              value={grantee}
              onChange={(e) => setGrantee(e.target.value)}
              className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {(granteeType === 'user' ? userGrantees : roleGrantees).map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Құқық деңгейі
            </label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as PrivilegeScope)}
              className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {Object.entries(SCOPE_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Деректер қоры
            </label>
            <select
              value={database}
              disabled={scope === 'global'}
              onChange={(e) => handleDatabaseChange(e.target.value)}
              className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 disabled:opacity-50 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {state.databases.map((db) => (
                <option key={db.name} value={db.name}>
                  {db.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Кесте
              </label>
              <select
                value={table}
                disabled={scope === 'global' || scope === 'database'}
                onChange={(e) => handleTableChange(e.target.value)}
                className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-900 disabled:opacity-50 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                {(currentDb?.tables || []).map((t) => (
                  <option key={t.name} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Баған
              </label>
              <select
                value={column}
                disabled={scope !== 'column'}
                onChange={(e) => setColumn(e.target.value)}
                className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-2.5 font-mono text-xs text-slate-900 disabled:opacity-50 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                {(currentTable?.columns || []).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Privilege Checkboxes */}
        <div>
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700 dark:text-zinc-300">
              Құқықтар жиынтығы
            </span>
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => setSelectedPrivileges([...ALL_PRIVILEGES])}
                className="font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400"
              >
                Барлығын таңдау
              </button>
              <button
                type="button"
                onClick={() => setSelectedPrivileges([])}
                className="font-medium text-slate-500 hover:text-slate-800 dark:text-zinc-400"
              >
                Тазалау
              </button>
            </div>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {ALL_PRIVILEGES.map((priv) => {
              const checked = selectedPrivileges.includes(priv);
              return (
                <label
                  key={priv}
                  className={`flex items-center gap-2 rounded-md border px-3 py-2 font-mono text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'border-blue-500 bg-blue-50/70 text-blue-800 dark:border-blue-600 dark:bg-blue-950/40 dark:text-blue-300'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-900'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => togglePrivilege(priv)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>{priv}</span>
                </label>
              );
            })}
          </div>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={withGrantOption}
            onChange={(e) => setWithGrantOption(e.target.checked)}
            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
          />
          <span>
            <code className="font-mono font-medium">WITH GRANT OPTION</code> (басқа пайдаланушыларға құқық беру мүмкіндігі)
          </span>
        </label>

        <SqlPreviewBox sql={sqlPreview} label="SQL пәрмені (динамикалық алдын ала қарау)" />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60 transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{submitting ? 'Тағайындалуда...' : 'Құқық беру (GRANT)'}</span>
          </button>
        </div>
      </form>

      {/* Assigned Privileges Table */}
      <div className="rounded-lg border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Тағайындалған қол жеткізу құқықтары
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Іздеу..."
                className="h-8 w-48 rounded-md border border-slate-200 bg-slate-50 pl-8 pr-2.5 text-xs text-slate-900 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <select
              value={scopeFilter}
              onChange={(e) => setScopeFilter(e.target.value as 'all' | PrivilegeScope)}
              className="h-8 rounded-md border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-200"
            >
              <option value="all">Барлық деңгейлер</option>
              <option value="global">Жаһандық</option>
              <option value="database">Деректер қоры</option>
              <option value="table">Кесте</option>
              <option value="column">Баған</option>
            </select>
          </div>
        </div>

        {filteredGrants.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <KeyRound className="h-8 w-8 text-slate-300 dark:text-zinc-600" />
            <p className="mt-2.5 text-sm font-medium text-slate-900 dark:text-zinc-100">
              Құқық жазбалары табылмады
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
              Жоғарыдағы пішін арқылы жаңа қол жеткізу құқығын тағайындаңыз.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <th className="px-4 py-2.5 font-medium">Алушы</th>
                  <th className="px-4 py-2.5 font-medium">Деңгей</th>
                  <th className="px-4 py-2.5 font-medium">Нысан</th>
                  <th className="px-4 py-2.5 font-medium">Құқықтар</th>
                  <th className="px-4 py-2.5 font-medium">Grant Option</th>
                  <th className="px-4 py-2.5 text-right font-medium">Әрекет</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {filteredGrants.map((g) => (
                  <tr
                    key={g.id}
                    className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <td className="px-4 py-2.5 font-mono font-medium text-slate-900 dark:text-zinc-100">
                      {g.grantee}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-zinc-300">
                      {SCOPE_LABELS[g.scope]}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-700 dark:text-zinc-300">
                      {g.scope === 'global'
                        ? '*.*'
                        : g.scope === 'database'
                          ? `${g.database}.*`
                          : g.scope === 'table'
                            ? `${g.database}.${g.table}`
                            : `${g.database}.${g.table}(${g.column})`}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-700 dark:text-zinc-300">
                      {g.privileges.join(', ')}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-600 dark:text-zinc-400">
                      {g.withGrantOption ? 'Иә' : 'Жоқ'}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setRevokeTarget(g)}
                        className="inline-flex items-center gap-1 rounded px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40 transition-colors"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Қайтарып алу</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        onConfirm={handleConfirmRevoke}
        loading={submitting}
        title="Құқықты қайтарып алу (REVOKE)"
        description={
          revokeTarget
            ? `${revokeTarget.grantee} тіркелгісінен ${revokeTarget.privileges.join(', ')} құқықтарын қайтарып алуға сенімдісіз бе?`
            : ''
        }
        confirmLabel="Қайтарып алу"
      />
    </div>
  );
}
