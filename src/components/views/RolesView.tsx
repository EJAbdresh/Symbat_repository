import { Check, Edit3, Minus, Plus, Shield, Trash2, UserMinus, UserPlus } from 'lucide-react';
import { useMemo, useState } from 'react';
import { api } from '../../lib/api';
import { ALL_PRIVILEGES, type MysqlRole, type PrivilegeName, type WorkspaceState } from '../../types/mysql';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Modal } from '../ui/Modal';
import { SqlPreviewBox } from '../ui/SqlPreviewBox';
import type { ToastMessage } from '../ui/Toast';

interface RolesViewProps {
  state: WorkspaceState;
  onRefresh: () => Promise<void>;
  onNotify: (msg: Omit<ToastMessage, 'id'>) => void;
}

export function RolesView({ state, onRefresh, onNotify }: RolesViewProps) {
  const [createOpen, setCreateOpen] = useState(false);
  const [editRole, setEditRole] = useState<MysqlRole | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MysqlRole | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Create/Edit role state
  const [roleName, setRoleName] = useState('');
  const [roleDesc, setRoleDesc] = useState('');
  const [rolePrivs, setRolePrivs] = useState<PrivilegeName[]>(['SELECT']);
  const [formError, setFormError] = useState('');

  // Assign role to user state
  const [selectedRoleId, setSelectedRoleId] = useState<string>(state.roles[0]?.id || '');
  const [selectedUserId, setSelectedUserId] = useState<string>(state.users[0]?.id || '');

  const activeAssignRole = useMemo(
    () => state.roles.find((r) => r.id === selectedRoleId) || state.roles[0],
    [state.roles, selectedRoleId]
  );
  const activeAssignUser = useMemo(
    () => state.users.find((u) => u.id === selectedUserId) || state.users[0],
    [state.users, selectedUserId]
  );

  const userAlreadyHasRole = Boolean(
    activeAssignRole && activeAssignUser?.roles.includes(activeAssignRole.name)
  );

  const assignSqlPreview = useMemo(() => {
    if (!activeAssignRole || !activeAssignUser) return '';
    if (userAlreadyHasRole) {
      return `REVOKE '${activeAssignRole.name}' FROM '${activeAssignUser.username}'@'${activeAssignUser.host}';`;
    }
    return `GRANT '${activeAssignRole.name}' TO '${activeAssignUser.username}'@'${activeAssignUser.host}';\nSET DEFAULT ROLE '${activeAssignRole.name}' TO '${activeAssignUser.username}'@'${activeAssignUser.host}';`;
  }, [activeAssignRole, activeAssignUser, userAlreadyHasRole]);

  const togglePriv = (priv: PrivilegeName) => {
    setRolePrivs((prev) =>
      prev.includes(priv) ? prev.filter((p) => p !== priv) : [...prev, priv]
    );
  };

  const handleOpenCreate = () => {
    setRoleName('');
    setRoleDesc('');
    setRolePrivs(['SELECT']);
    setFormError('');
    setCreateOpen(true);
  };

  const handleOpenEdit = (role: MysqlRole) => {
    setEditRole(role);
    setRoleName(role.name);
    setRoleDesc(role.description);
    setRolePrivs(role.privileges);
    setFormError('');
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!/^[a-zA-Z0-9_ -]{2,48}$/.test(roleName.trim())) {
      setFormError('Рөл атауы 2-48 латын әрпі, сан немесе бос орыннан тұруы тиіс.');
      return;
    }
    if (rolePrivs.length === 0) {
      setFormError('Кемінде бір құқық таңдаңыз.');
      return;
    }

    setSubmitting(true);
    try {
      await api.createRole({
        name: roleName.trim(),
        description: roleDesc.trim(),
        privileges: rolePrivs,
      });
      await onRefresh();
      setCreateOpen(false);
      onNotify({
        type: 'success',
        title: 'Рөл жасалды',
        description: `'${roleName.trim()}' рөлі сәтті қосылды.`,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Рөл жасау қатесі.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editRole) return;
    if (rolePrivs.length === 0) {
      setFormError('Кемінде бір құқық таңдаңыз.');
      return;
    }
    setSubmitting(true);
    try {
      await api.updateRole(editRole.id, {
        description: roleDesc.trim(),
        privileges: rolePrivs,
      });
      await onRefresh();
      setEditRole(null);
      onNotify({
        type: 'success',
        title: 'Рөл жаңартылды',
        description: `'${editRole.name}' рөлінің құқықтары сақталды.`,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Рөлді жаңарту қатесі.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await api.deleteRole(deleteTarget.id);
      await onRefresh();
      onNotify({
        type: 'warning',
        title: 'Рөл жойылды',
        description: `'${deleteTarget.name}' рөлі өшірілді.`,
      });
      setDeleteTarget(null);
    } catch (err) {
      onNotify({
        type: 'error',
        title: 'Қате',
        description: err instanceof Error ? err.message : 'Рөлді жою мүмкін болмады.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleAssign = async () => {
    if (!activeAssignRole || !activeAssignUser) return;
    setSubmitting(true);
    try {
      const action = userAlreadyHasRole ? 'revoke' : 'assign';
      await api.assignRoleMember(activeAssignRole.id, activeAssignUser.id, action);
      await onRefresh();
      onNotify({
        type: action === 'assign' ? 'success' : 'warning',
        title: action === 'assign' ? 'Рөл тағайындалды' : 'Рөл алынды',
        description: `'${activeAssignUser.username}'@'${activeAssignUser.host}' · ${activeAssignRole.name}`,
      });
    } catch (err) {
      onNotify({
        type: 'error',
        title: 'Қате',
        description: err instanceof Error ? err.message : 'Операция орындалмады.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-zinc-100">
            Рөлдер және құқықтар матрицасы
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-zinc-400">
            MySQL рөлдерін құру, өңдеу, пайдаланушыларға тағайындау және рұқсаттарды салыстыру
          </p>
        </div>
        <button
          type="button"
          onClick={handleOpenCreate}
          className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 transition-colors self-start whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Жаңа рөл құру</span>
        </button>
      </div>

      {/* Role Cards Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {state.roles.map((role) => {
          const members = state.users.filter((u) => u.roles.includes(role.name));
          return (
            <div
              key={role.id}
              className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-100 text-slate-700 dark:bg-zinc-800 dark:text-zinc-200">
                      <Shield className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-mono text-sm font-semibold text-slate-900 dark:text-zinc-100">
                        {role.name}
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-zinc-400 tabular-nums">
                        {members.length} пайдаланушы · {role.privileges.length} құқық
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(role)}
                      title="Рөлді өңдеу"
                      className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(role)}
                      title="Рөлді жою"
                      className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="mt-3 text-xs leading-relaxed text-slate-600 dark:text-zinc-300">
                  {role.description}
                </p>

                <p className="mt-3 font-mono text-[11px] text-slate-500 dark:text-zinc-400">
                  Құқықтар: {role.privileges.join(', ')}
                </p>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-zinc-800 dark:text-zinc-400">
                Қатысушылар:{' '}
                <span className="font-mono text-slate-700 dark:text-zinc-300">
                  {members.length > 0 ? members.map((m) => m.username).join(', ') : 'Тағайындалмаған'}
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Role Permission Matrix */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-zinc-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
            Рөлдердің құқықтар матрицасы
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                <th className="px-4 py-3 font-medium">Рөл атауы</th>
                {ALL_PRIVILEGES.map((priv) => (
                  <th key={priv} className="px-2.5 py-3 text-center font-mono font-medium">
                    {priv}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
              {state.roles.map((role) => (
                <tr
                  key={role.id}
                  className="hover:bg-slate-50/70 dark:hover:bg-zinc-800/40 transition-colors"
                >
                  <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-zinc-100 whitespace-nowrap">
                    {role.name}
                  </td>
                  {ALL_PRIVILEGES.map((priv) => {
                    const hasPriv = role.privileges.includes(priv);
                    return (
                      <td key={priv} className="px-2.5 py-3 text-center">
                        {hasPriv ? (
                          <span
                            className="inline-flex h-5 w-5 items-center justify-center rounded bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-400"
                            title={`${role.name}: ${priv} бар`}
                          >
                            <Check className="h-3.5 w-3.5" />
                          </span>
                        ) : (
                          <span
                            className="inline-flex h-5 w-5 items-center justify-center text-slate-300 dark:text-zinc-700"
                            title={`${role.name}: ${priv} жоқ`}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Assign / Revoke Role to User */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4 dark:border-zinc-800 dark:bg-zinc-900">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-zinc-100">
          Пайдаланушыға рөл тағайындау немесе қайтарып алу
        </h3>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Рөлді таңдау
            </label>
            <select
              value={activeAssignRole?.id || ''}
              onChange={(e) => setSelectedRoleId(e.target.value)}
              className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {state.roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Пайдаланушыны таңдау
            </label>
            <select
              value={activeAssignUser?.id || ''}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            >
              {state.users.map((u) => (
                <option key={u.id} value={u.id}>
                  '{u.username}'@'{u.host}'
                </option>
              ))}
            </select>
          </div>

          <div>
            <button
              type="button"
              disabled={submitting || !activeAssignRole || !activeAssignUser}
              onClick={handleToggleAssign}
              className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-md px-4 text-xs font-medium text-white transition-colors disabled:opacity-60 ${
                userAlreadyHasRole
                  ? 'bg-amber-600 hover:bg-amber-700'
                  : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {userAlreadyHasRole ? (
                <>
                  <UserMinus className="h-3.5 w-3.5" />
                  <span>Рөлді қайтарып алу</span>
                </>
              ) : (
                <>
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Рөлді тағайындау</span>
                </>
              )}
            </button>
          </div>
        </div>

        {assignSqlPreview && <SqlPreviewBox sql={assignSqlPreview} />}
      </div>

      {/* Create / Edit Role Modal */}
      <Modal
        open={createOpen || Boolean(editRole)}
        onClose={() => {
          setCreateOpen(false);
          setEditRole(null);
        }}
        title={editRole ? `Рөлді өңдеу: ${editRole.name}` : 'Жаңа рөл құру'}
        maxWidthClass="max-w-xl"
      >
        <form
          onSubmit={editRole ? handleEditSubmit : handleCreateSubmit}
          className="space-y-4"
        >
          {formError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {formError}
            </div>
          )}

          {!editRole && (
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Рөл атауы
              </label>
              <input
                type="text"
                required
                value={roleName}
                onChange={(e) => setRoleName(e.target.value)}
                placeholder="мысалы: Auditor"
                className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Сипаттама (қазақша)
            </label>
            <textarea
              rows={2}
              value={roleDesc}
              onChange={(e) => setRoleDesc(e.target.value)}
              placeholder="Рөлдің негізгі мақсаты мен жауапкершілігі..."
              className="mt-1.5 w-full rounded-md border border-slate-200 bg-white p-2.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
              Рөл құқықтары
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-5">
              {ALL_PRIVILEGES.map((priv) => (
                <label
                  key={priv}
                  className="flex items-center gap-1.5 rounded-md border border-slate-200 px-2.5 py-1.5 font-mono text-xs dark:border-zinc-800 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={rolePrivs.includes(priv)}
                    onChange={() => togglePriv(priv)}
                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>{priv}</span>
                </label>
              ))}
            </div>
          </div>

          <SqlPreviewBox
            sql={
              editRole
                ? `REVOKE ALL PRIVILEGES, GRANT OPTION FROM '${editRole.name}';\nGRANT ${
                    rolePrivs.join(', ') || 'SELECT'
                  } ON *.* TO '${editRole.name}';`
                : `CREATE ROLE '${roleName.trim() || 'new_role'}';\nGRANT ${
                    rolePrivs.join(', ') || 'SELECT'
                  } ON *.* TO '${roleName.trim() || 'new_role'}';`
            }
          />

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                setCreateOpen(false);
                setEditRole(null);
              }}
              className="rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
            >
              Бас тарту
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting ? 'Сақталуда...' : editRole ? 'Сақтау' : 'Рөлді құру'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        loading={submitting}
        title="Рөлді жою"
        description={
          deleteTarget
            ? `'${deleteTarget.name}' рөлін жоюға сенімдісіз бе? Ол барлық пайдаланушылардан алынады.`
            : ''
        }
        confirmLabel="Рөлді жою"
      />
    </div>
  );
}
