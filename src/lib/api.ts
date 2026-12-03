import type {
  AuthPlugin,
  MysqlRole,
  MysqlUser,
  PrivilegeGrant,
  PrivilegeScope,
  SqlExecutionResponse,
  SystemVariable,
  WorkspaceState,
} from '../types/mysql';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
      ...(options?.headers || {}),
    },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Сервермен байланыс орнату мүмкін болмады.');
  }
  return data as T;
}

export const api = {
  getState: () => request<WorkspaceState>('/api/state'),

  createUser: (payload: {
    username: string;
    host: string;
    password: string;
    authPlugin: AuthPlugin;
    roles: string[];
    status: 'active' | 'locked';
  }) =>
    request<{ user: MysqlUser; sql: string; executionMode: 'executed' | 'generated' }>(
      '/api/users',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  updateUser: (
    id: string,
    payload: {
      authPlugin?: AuthPlugin;
      status?: 'active' | 'locked';
      roles?: string[];
      newPassword?: string;
    }
  ) =>
    request<{ user: MysqlUser; sql: string; executionMode: 'executed' | 'generated' }>(
      `/api/users/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  deleteUser: (id: string) =>
    request<{ sql: string; executionMode: 'executed' | 'generated' }>(
      `/api/users/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
      }
    ),

  updateUserLimits: (
    id: string,
    payload: {
      maxQueriesPerHour: number;
      maxUpdatesPerHour: number;
      maxConnectionsPerHour: number;
      maxUserConnections: number;
    }
  ) =>
    request<{ user: MysqlUser; sql: string; executionMode: 'executed' | 'generated' }>(
      `/api/users/${encodeURIComponent(id)}/limits`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),

  grantPrivileges: (payload: {
    granteeType: 'user' | 'role';
    grantee: string;
    scope: PrivilegeScope;
    database: string;
    table: string;
    column: string;
    privileges: string[];
    withGrantOption: boolean;
  }) =>
    request<{ grant: PrivilegeGrant; sql: string; executionMode: 'executed' | 'generated' }>(
      '/api/privileges/grant',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  revokePrivilege: (id: string) =>
    request<{ sql: string; executionMode: 'executed' | 'generated' }>(
      `/api/privileges/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
      }
    ),

  createRole: (payload: { name: string; description: string; privileges: string[] }) =>
    request<{ role: MysqlRole; sql: string; executionMode: 'executed' | 'generated' }>(
      '/api/roles',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  updateRole: (id: string, payload: { description: string; privileges: string[] }) =>
    request<{ role: MysqlRole; sql: string; executionMode: 'executed' | 'generated' }>(
      `/api/roles/${encodeURIComponent(id)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  deleteRole: (id: string) =>
    request<{ sql: string; executionMode: 'executed' | 'generated' }>(
      `/api/roles/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
      }
    ),

  assignRoleMember: (roleId: string, userId: string, action: 'assign' | 'revoke') =>
    request<{ sql: string; executionMode: 'executed' | 'generated' }>(
      `/api/roles/${encodeURIComponent(roleId)}/members`,
      {
        method: 'POST',
        body: JSON.stringify({ userId, action }),
      }
    ),

  updateVariable: (payload: { name: string; value: string; scope: 'GLOBAL' | 'SESSION' }) =>
    request<{ variable: SystemVariable; sql: string; executionMode: 'executed' | 'generated' }>(
      '/api/variables',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),

  executeSql: (sql: string) =>
    request<SqlExecutionResponse>('/api/sql/execute', {
      method: 'POST',
      body: JSON.stringify({ sql }),
    }),
};
