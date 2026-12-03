import {
  CheckCircle2,
  Edit3,
  Eye,
  Key,
  Lock,
  Plus,
  Search,
  Trash2,
  Unlock,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../lib/api';
import type { AuthPlugin, MysqlUser, WorkspaceState } from '../../types/mysql';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Modal } from '../ui/Modal';
import { SqlPreviewBox } from '../ui/SqlPreviewBox';
import type { ToastMessage } from '../ui/Toast';

interface UsersViewProps {
  state: WorkspaceState;
  onRefresh: () => Promise<void>;
  onNotify: (msg: Omit<ToastMessage, 'id'>) => void;
  externalCreateTrigger?: number;
}

export function UsersView({
  state,
  onRefresh,
  onNotify,
  externalCreateTrigger = 0,
}: UsersViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'locked'>('all');

  const [createOpen, setCreateOpen] = useState(false);
  const [editUser, setEditUser] = useState<MysqlUser | null>(null);
  const [passwordUser, setPasswordUser] = useState<MysqlUser | null>(null);
  const [detailUser, setDetailUser] = useState<MysqlUser | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MysqlUser | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Create form state
  const [username, setUsername] = useState('');
  const [host, setHost] = useState('%');
  const [password, setPassword] = useState('');
  const [authPlugin, setAuthPlugin] = useState<AuthPlugin>('caching_sha2_password');
  const [selectedRoles, setSelectedRoles] = useState<string[]>(['Read Only']);
  const [accountStatus, setAccountStatus] = useState<'active' | 'locked'>('active');
  const [formError, setFormError] = useState('');

  // Edit form state
  const [editPlugin, setEditPlugin] = useState<AuthPlugin>('caching_sha2_password');
  const [editRoles, setEditRoles] = useState<string[]>([]);
  const [editStatus, setEditStatus] = useState<'active' | 'locked'>('active');

  // Password change state
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwError, setPwError] = useState('');

  useEffect(() => {
    if (externalCreateTrigger > 0) {
      resetCreateForm();
      setCreateOpen(true);
    }
  }, [externalCreateTrigger]);

  const resetCreateForm = () => {
    setUsername('');
    setHost('%');
    setPassword('');
    setAuthPlugin('caching_sha2_password');
    setSelectedRoles(['Read Only']);
    setAccountStatus('active');
    setFormError('');
  };

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.username.toLowerCase().includes(q) ||
        u.host.toLowerCase().includes(q) ||
        u.roles.some((r) => r.toLowerCase().includes(q)) ||
        u.authPlugin.toLowerCase().includes(q)
      );
    });
  }, [state.users, search, statusFilter]);

  const createSqlPreview = useMemo(() => {
    const u = username.trim() || 'new_user';
    const h = host.trim() || '%';
    const lockClause = accountStatus === 'locked' ? ' ACCOUNT LOCK' : '';
    const roleGrants = selectedRoles
      .map((r) => `GRANT '${r}' TO '${u}'@'${h}';`)
      .join('\n');
    return `CREATE USER '${u}'@'${h}' IDENTIFIED WITH '${authPlugin}' BY '********'${lockClause};${
      roleGrants ? `\n${roleGrants}` : ''
    }`;
  }, [username, host, authPlugin, accountStatus, selectedRoles]);

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!/^[a-zA-Z0-9_.-]{2,32}$/.test(username.trim())) {
      setFormError('Пайдаланушы аты 2-32 латын әрпі, сан немесе _ . - таңбасынан тұруы тиіс.');
      return;
    }
    if (!host.trim()) {
      setFormError('Хост өрісін толтырыңыз (мысалы: % немесе localhost).');
      return;
    }
    if (password.length < 6) {
      setFormError('Құпиясөз кемінде 6 таңбадан тұруы тиіс.');
      return;
    }

    setSubmitting(true);
    try {
      await api.createUser({
        username: username.trim(),
        host: host.trim(),
        password,
        authPlugin,
        roles: selectedRoles,
        status: accountStatus,
      });
      await onRefresh();
      setCreateOpen(false);
      resetCreateForm();
      onNotify({
        type: 'success',
        title: 'Пайдаланушы қосылды',
        description: `'${username.trim()}'@'${host.trim()}' есептік жазбасы сәтті жасалды.`,
      });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Қате орын алды.');
    } finally {
      setSubmitting(false);
    }
  };

  const openEditModal = (user: MysqlUser) => {
    setEditUser(user);
    setEditPlugin(user.authPlugin);
    setEditRoles(user.roles);
    setEditStatus(user.status);
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editUser) return;
    setSubmitting(true);
    try {
      await api.updateUser(editUser.id, {
        authPlugin: editPlugin,
        roles: editRoles,
        status: editStatus,
      });
      await onRefresh();
      setEditUser(null);
      onNotify({
        type: 'success',
        title: 'Пайдаланушы жаңартылды',
        description: `'${editUser.username}'@'${editUser.host}' параметрлері сақталды.`,
      });
    } catch (err) {
      onNotify({
        type: 'error',
        title: 'Сақтау қатесі',
        description: err instanceof Error ? err.message : 'Өзгерісті сақтау мүмкін болмады.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleLock = async (user: MysqlUser) => {
    const nextStatus = user.status === 'active' ? 'locked' : 'active';
    try {
      await api.updateUser(user.id, { status: nextStatus });
      await onRefresh();
      onNotify({
        type: nextStatus === 'active' ? 'success' : 'warning',
        title:
          nextStatus === 'active'
            ? 'Есептік жазба белсендірілді'
            : 'Есептік жазба бұғатталды',
        description: `'${user.username}'@'${user.host}' күйі өзгертілді.`,
      });
    } catch (err) {
      onNotify({
        type: 'error',
        title: 'Қате',
        description: err instanceof Error ? err.message : 'Күйді өзгерту мүмкін болмады.',
      });
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!passwordUser) return;
    setPwError('');
    if (newPassword.length < 6) {
      setPwError('Жаңа құпиясөз кемінде 6 таңбадан тұруы тиіс.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Құпиясөздер сәйкес келмейді.');
      return;
    }

    setSubmitting(true);
    try {
      await api.updateUser(passwordUser.id, { newPassword });
      await onRefresh();
      setPasswordUser(null);
      setNewPassword('');
      setConfirmPassword('');
      onNotify({
        type: 'success',
        title: 'Құпиясөз өзгертілді',
        description: `'${passwordUser.username}'@'${passwordUser.host}' құпиясөзі сәтті жаңартылды.`,
      });
    } catch (err) {
      setPwError(err instanceof Error ? err.message : 'Құпиясөзді жаңарту сәтсіз аяқталды.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await api.deleteUser(deleteTarget.id);
      await onRefresh();
      onNotify({
        type: 'warning',
        title: 'Пайдаланушы жойылды',
        description: `'${deleteTarget.username}'@'${deleteTarget.host}' есептік жазбасы өшірілді.`,
      });
      setDeleteTarget(null);
    } catch (err) {
      onNotify({
        type: 'error',
        title: 'Жою қатесі',
        description: err instanceof Error ? err.message : 'Пайдаланушыны жою мүмкін болмады.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const toggleRoleInList = (roleName: string, current: string[], setter: (v: string[]) => void) => {
    setter(
      current.includes(roleName)
        ? current.filter((r) => r !== roleName)
        : [...current, roleName]
    );
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-semibold text-slate-900 dark:text-zinc-100">
            MySQL пайдаланушыларын басқару
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-zinc-400">
            Барлық деректер қоры тіркелгілері, аутентификация плагиндері және рөлдер тізімі
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            resetCreateForm();
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 transition-colors whitespace-nowrap self-start"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Жаңа пайдаланушы қосу</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-lg border border-slate-200 bg-white p-3.5 dark:border-zinc-800 dark:bg-zinc-900">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Пайдаланушы, хост немесе рөл бойынша іздеу..."
            className="h-9 w-full rounded-md border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100 dark:placeholder:text-zinc-500"
          />
        </div>

        <div className="inline-flex rounded-md bg-slate-100 p-0.5 dark:bg-zinc-800 self-start">
          {(
            [
              { id: 'all', label: `Барлығы (${state.users.length})` },
              {
                id: 'active',
                label: `Белсенді (${state.users.filter((u) => u.status === 'active').length})`,
              },
              {
                id: 'locked',
                label: `Бұғатталған (${state.users.filter((u) => u.status === 'locked').length})`,
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs dark:bg-zinc-950 dark:text-zinc-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Users Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
        {filteredUsers.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
            <Users className="h-9 w-9 text-slate-300 dark:text-zinc-600" />
            <p className="mt-3 text-sm font-medium text-slate-900 dark:text-zinc-100">
              Сәйкес пайдаланушылар табылмады
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-zinc-400">
              Іздеу сөзін өзгертіңіз немесе жаңа MySQL есептік жазбасын қосыңыз.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-zinc-800 dark:bg-zinc-950/60 dark:text-zinc-400">
                  <th className="px-4 py-3 font-medium">Пайдаланушы аты</th>
                  <th className="px-4 py-3 font-medium">Хост</th>
                  <th className="px-4 py-3 font-medium">Аутентификация плагині</th>
                  <th className="px-4 py-3 font-medium">Күйі</th>
                  <th className="px-4 py-3 font-medium">Тағайындалған рөлдер</th>
                  <th className="px-4 py-3 font-medium">Құрылған күні</th>
                  <th className="px-4 py-3 text-right font-medium">Әрекеттер</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {filteredUsers.map((user) => (
                  <tr
                    key={user.id}
                    className="hover:bg-slate-50/80 dark:hover:bg-zinc-800/40 transition-colors"
                  >
                    <td className="px-4 py-3 font-mono font-semibold text-slate-900 dark:text-zinc-100">
                      {user.username}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600 dark:text-zinc-300">
                      {user.host}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600 dark:text-zinc-300">
                      {user.authPlugin}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1.5 font-medium ${
                          user.status === 'active'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {user.status === 'active' ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <Lock className="h-3.5 w-3.5" />
                        )}
                        <span>{user.status === 'active' ? 'Белсенді' : 'Бұғатталған'}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700 dark:text-zinc-300">
                      {user.roles.length > 0 ? user.roles.join(', ') : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                      {user.createdAt}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setDetailUser(user)}
                          title="Толық мәліметтерді көру"
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 transition-colors"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(user)}
                          title="Өңдеу"
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 transition-colors"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPasswordUser(user);
                            setNewPassword('');
                            setConfirmPassword('');
                            setPwError('');
                          }}
                          title="Құпиясөзді өзгерту"
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100 transition-colors"
                        >
                          <Key className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleLock(user)}
                          title={user.status === 'active' ? 'Бұғаттау' : 'Белсендіру'}
                          className="rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-amber-600 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-amber-400 transition-colors"
                        >
                          {user.status === 'active' ? (
                            <Lock className="h-3.5 w-3.5" />
                          ) : (
                            <Unlock className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(user)}
                          title="Жою"
                          className="rounded p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/50 dark:hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create User Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Жаңа MySQL пайдаланушысын қосу"
        subtitle="Тіркелгі деректерін енгізіп, тиісті рөлдерді белгілеңіз"
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {formError && (
            <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Пайдаланушы аты
              </label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="мысалы: app_service"
                className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Хост
              </label>
              <input
                type="text"
                required
                value={host}
                onChange={(e) => setHost(e.target.value)}
                placeholder="% немесе 10.24.0.%"
                className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Құпиясөз
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Кемінде 6 таңба"
                className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Аутентификация плагині
              </label>
              <select
                value={authPlugin}
                onChange={(e) => setAuthPlugin(e.target.value as AuthPlugin)}
                className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="caching_sha2_password">caching_sha2_password</option>
                <option value="mysql_native_password">mysql_native_password</option>
                <option value="sha256_password">sha256_password</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Бастапқы күйі
              </label>
              <select
                value={accountStatus}
                onChange={(e) => setAccountStatus(e.target.value as 'active' | 'locked')}
                className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="active">Белсенді (UNLOCK)</option>
                <option value="locked">Бұғатталған (LOCK)</option>
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Рөлдерді тағайындау
              </span>
              <div className="mt-2 flex flex-wrap gap-3">
                {state.roles.map((role) => (
                  <label
                    key={role.id}
                    className="inline-flex items-center gap-1.5 text-xs text-slate-700 dark:text-zinc-300 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={selectedRoles.includes(role.name)}
                      onChange={() =>
                        toggleRoleInList(role.name, selectedRoles, setSelectedRoles)
                      }
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="font-mono">{role.name}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          <SqlPreviewBox sql={createSqlPreview} label="Генерацияланған SQL командасы" />

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
            >
              Бас тарту
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting ? 'Сақталуда...' : 'Пайдаланушыны құру'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Edit User Modal */}
      <Modal
        open={Boolean(editUser)}
        onClose={() => setEditUser(null)}
        title="Пайдаланушыны өңдеу"
        subtitle={editUser ? `'${editUser.username}'@'${editUser.host}'` : ''}
      >
        {editUser && (
          <form onSubmit={handleEditSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Аутентификация плагині
              </label>
              <select
                value={editPlugin}
                onChange={(e) => setEditPlugin(e.target.value as AuthPlugin)}
                className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 font-mono text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="caching_sha2_password">caching_sha2_password</option>
                <option value="mysql_native_password">mysql_native_password</option>
                <option value="sha256_password">sha256_password</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Есептік жазба күйі
              </label>
              <select
                value={editStatus}
                onChange={(e) => setEditStatus(e.target.value as 'active' | 'locked')}
                className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="active">Белсенді</option>
                <option value="locked">Бұғатталған</option>
              </select>
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Тағайындалған рөлдер
              </span>
              <div className="mt-2 grid grid-cols-2 gap-2">
                {state.roles.map((role) => (
                  <label
                    key={role.id}
                    className="flex items-center gap-2 rounded-md border border-slate-200 px-3 py-2 text-xs dark:border-zinc-800 cursor-pointer"
                  >
                    <input
                      type="checkbox"
                      checked={editRoles.includes(role.name)}
                      onChange={() =>
                        toggleRoleInList(role.name, editRoles, setEditRoles)
                      }
                      className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                    />
                    <span className="font-mono text-slate-800 dark:text-zinc-200">
                      {role.name}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <SqlPreviewBox
              sql={`ALTER USER '${editUser.username}'@'${editUser.host}' ${
                editStatus === 'locked' ? 'ACCOUNT LOCK' : 'ACCOUNT UNLOCK'
              };`}
            />

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditUser(null)}
                className="rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                Бас тарту
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? 'Сақталуда...' : 'Өзгерістерді сақтау'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Change Password Modal */}
      <Modal
        open={Boolean(passwordUser)}
        onClose={() => setPasswordUser(null)}
        title="Құпиясөзді өзгерту"
        subtitle={passwordUser ? `'${passwordUser.username}'@'${passwordUser.host}'` : ''}
        maxWidthClass="max-w-md"
      >
        {passwordUser && (
          <form onSubmit={handlePasswordSubmit} className="space-y-4">
            {pwError && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                {pwError}
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Жаңа құпиясөз
              </label>
              <input
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Кемінде 6 таңба"
                className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-zinc-300">
                Құпиясөзді растау
              </label>
              <input
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Құпиясөзді қайта енгізіңіз"
                className="mt-1.5 h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-100"
              />
            </div>
            <SqlPreviewBox
              sql={`ALTER USER '${passwordUser.username}'@'${passwordUser.host}' IDENTIFIED WITH '${passwordUser.authPlugin}' BY '********';`}
            />
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPasswordUser(null)}
                className="rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                Бас тарту
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-md bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {submitting ? 'Жаңартылуда...' : 'Құпиясөзді сақтау'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* User Details Modal */}
      <Modal
        open={Boolean(detailUser)}
        onClose={() => setDetailUser(null)}
        title="Пайдаланушы туралы толық мәлімет"
        subtitle={detailUser ? `'${detailUser.username}'@'${detailUser.host}'` : ''}
      >
        {detailUser && (
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-md border border-slate-200 p-3 dark:border-zinc-800">
                <dt className="text-slate-500 dark:text-zinc-400">Аутентификация</dt>
                <dd className="mt-1 font-mono font-medium text-slate-900 dark:text-zinc-100">
                  {detailUser.authPlugin}
                </dd>
              </div>
              <div className="rounded-md border border-slate-200 p-3 dark:border-zinc-800">
                <dt className="text-slate-500 dark:text-zinc-400">SSL талабы</dt>
                <dd className="mt-1 font-mono font-medium text-slate-900 dark:text-zinc-100">
                  {detailUser.sslType}
                </dd>
              </div>
              <div className="rounded-md border border-slate-200 p-3 dark:border-zinc-800">
                <dt className="text-slate-500 dark:text-zinc-400">Құрылған уақыты</dt>
                <dd className="mt-1 font-mono tabular-nums text-slate-900 dark:text-zinc-100">
                  {detailUser.createdAt}
                </dd>
              </div>
              <div className="rounded-md border border-slate-200 p-3 dark:border-zinc-800">
                <dt className="text-slate-500 dark:text-zinc-400">Соңғы құпиясөз жаңартуы</dt>
                <dd className="mt-1 font-mono tabular-nums text-slate-900 dark:text-zinc-100">
                  {detailUser.passwordLastChanged}
                </dd>
              </div>
            </dl>

            <div className="rounded-md border border-slate-200 p-3 text-xs dark:border-zinc-800">
              <p className="font-medium text-slate-700 dark:text-zinc-300">
                Ресурс шектеулері
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 font-mono tabular-nums text-slate-600 dark:text-zinc-400">
                <span>MAX_QUERIES_PER_HOUR: {detailUser.maxQueriesPerHour}</span>
                <span>MAX_UPDATES_PER_HOUR: {detailUser.maxUpdatesPerHour}</span>
                <span>MAX_CONNECTIONS_PER_HOUR: {detailUser.maxConnectionsPerHour}</span>
                <span>MAX_USER_CONNECTIONS: {detailUser.maxUserConnections}</span>
              </div>
            </div>

            <div className="rounded-md border border-slate-200 p-3 text-xs dark:border-zinc-800">
              <p className="font-medium text-slate-700 dark:text-zinc-300">
                Тағайындалған рөлдер
              </p>
              <p className="mt-1 font-mono text-slate-600 dark:text-zinc-400">
                {detailUser.roles.length > 0 ? detailUser.roles.join(', ') : 'Рөлдер жоқ'}
              </p>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setDetailUser(null)}
                className="rounded-md border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              >
                Жабу
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirm */}
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        loading={submitting}
        title="Пайдаланушыны жоюды растау"
        description={
          deleteTarget
            ? `'${deleteTarget.username}'@'${deleteTarget.host}' пайдаланушысын және оған байланысты барлық құқықтарды жоюға сенімдісіз бе? Бұл әрекетті кері қайтару мүмкін емес.`
            : ''
        }
        confirmLabel="Жою"
      />
    </div>
  );
}
