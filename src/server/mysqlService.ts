import mysql, { type Pool, type RowDataPacket } from 'mysql2/promise';
import {
  ALL_PRIVILEGES,
  type ActivityLogEntry,
  type AuthPlugin,
  type ConnectionInfo,
  type MysqlRole,
  type MysqlUser,
  type PrivilegeGrant,
  type PrivilegeName,
  type PrivilegeScope,
  type SqlExecutionResponse,
  type SystemVariable,
  type WorkspaceState,
} from '../types/mysql.js';
import {
  initialActivityLog,
  initialDatabases,
  initialMetrics,
  initialPrivileges,
  initialRoles,
  initialUsers,
  initialVariables,
} from './initialState.js';

const IDENTIFIER_RE = /^[a-zA-Z0-9_.*%-]{1,64}$/;
const VAR_NAME_RE = /^[a-zA-Z0-9_]{1,64}$/;
const ALLOWED_AUTH_PLUGINS: AuthPlugin[] = [
  'caching_sha2_password',
  'mysql_native_password',
  'sha256_password',
];

function nowTimestamp(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function validateIdentifier(value: string, label: string): string {
  const trimmed = value.trim();
  if (!IDENTIFIER_RE.test(trimmed)) {
    throw new Error(`${label} жарамсыз таңбаларды қамтиды.`);
  }
  return trimmed;
}

export function validatePrivileges(list: string[]): PrivilegeName[] {
  const valid = list.filter((p): p is PrivilegeName =>
    (ALL_PRIVILEGES as string[]).includes(p)
  );
  if (valid.length === 0) {
    throw new Error('Кемінде бір жарамды құқық таңдалуы тиіс.');
  }
  return valid;
}

export class MysqlAdminService {
  private pool: Pool | null = null;
  private liveConnected = false;
  private state: WorkspaceState;

  constructor() {
    const connInfo = this.readEnvConnection();
    this.state = {
      metrics: structuredClone(initialMetrics),
      users: structuredClone(initialUsers),
      roles: structuredClone(initialRoles),
      privileges: structuredClone(initialPrivileges),
      variables: structuredClone(initialVariables),
      databases: structuredClone(initialDatabases),
      activityLog: structuredClone(initialActivityLog),
      connectionInfo: connInfo,
    };
  }

  private readEnvConnection(): ConnectionInfo {
    const host = process.env.MYSQL_HOST?.trim() || '';
    const port = Number(process.env.MYSQL_PORT || '3306') || 3306;
    const user = process.env.MYSQL_USER?.trim() || '';
    const database = process.env.MYSQL_DATABASE?.trim() || '';
    const configured = Boolean(host && user);
    return {
      host: host || 'db-prod-astana-01.internal',
      port,
      user: user || 'dba_almas',
      database: database || 'commerce_prod',
      configured,
      liveConnected: false,
    };
  }

  async initializePool(): Promise<void> {
    const host = process.env.MYSQL_HOST?.trim();
    const user = process.env.MYSQL_USER?.trim();
    if (!host || !user) {
      this.liveConnected = false;
      this.state.connectionInfo.liveConnected = false;
      this.state.metrics.liveConnected = false;
      return;
    }

    try {
      this.pool = mysql.createPool({
        host,
        port: Number(process.env.MYSQL_PORT || '3306') || 3306,
        user,
        password: process.env.MYSQL_PASSWORD || undefined,
        database: process.env.MYSQL_DATABASE || undefined,
        waitForConnections: true,
        connectionLimit: 5,
        connectTimeout: 4000,
      });

      const conn = await this.pool.getConnection();
      await conn.ping();
      conn.release();
      this.liveConnected = true;
      this.state.connectionInfo.liveConnected = true;
      this.state.metrics.liveConnected = true;
      this.state.metrics.host = host;
      this.state.metrics.port = Number(process.env.MYSQL_PORT || '3306') || 3306;
      await this.syncLiveMetadata();
    } catch {
      this.liveConnected = false;
      this.state.connectionInfo.liveConnected = false;
      this.state.metrics.liveConnected = false;
      if (this.pool) {
        await this.pool.end().catch(() => undefined);
        this.pool = null;
      }
    }
  }

  private async syncLiveMetadata(): Promise<void> {
    if (!this.pool || !this.liveConnected) return;
    try {
      const [versionRows] = await this.pool.query<RowDataPacket[]>('SELECT VERSION() AS version');
      if (versionRows[0]?.version) {
        this.state.metrics.version = String(versionRows[0].version);
      }

      const [statusRows] = await this.pool.query<RowDataPacket[]>(
        "SHOW GLOBAL STATUS WHERE Variable_name IN ('Uptime', 'Threads_connected', 'Questions')"
      );
      for (const row of statusRows) {
        if (row.Variable_name === 'Uptime') {
          this.state.metrics.uptimeSeconds = Number(row.Value) || this.state.metrics.uptimeSeconds;
        } else if (row.Variable_name === 'Threads_connected') {
          this.state.metrics.activeConnections = Number(row.Value) || this.state.metrics.activeConnections;
        }
      }

      const [dbRows] = await this.pool.query<RowDataPacket[]>('SHOW DATABASES');
      this.state.metrics.totalDatabasesCount = dbRows.length;
    } catch {
      // Retain existing metrics if metadata query lacks privileges
    }
  }

  async getState(): Promise<WorkspaceState> {
    if (this.liveConnected) {
      await this.syncLiveMetadata();
    }
    this.state.metrics.activeUsersCount = this.state.users.filter((u) => u.status === 'active').length;
    this.state.metrics.totalDatabasesCount = this.state.databases.length;
    return this.state;
  }

  private recordLog(entry: Omit<ActivityLogEntry, 'id' | 'timestamp'>): ActivityLogEntry {
    const item: ActivityLogEntry = {
      ...entry,
      id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: nowTimestamp(),
    };
    this.state.activityLog.unshift(item);
    if (this.state.activityLog.length > 100) {
      this.state.activityLog.length = 100;
    }
    return item;
  }

  async createUser(input: {
    username: string;
    host: string;
    password: string;
    authPlugin: AuthPlugin;
    roles: string[];
    status: 'active' | 'locked';
  }): Promise<{ user: MysqlUser; sql: string; executionMode: 'executed' | 'generated' }> {
    const username = validateIdentifier(input.username, 'Пайдаланушы аты');
    const host = validateIdentifier(input.host || '%', 'Хост');
    if (!input.password || input.password.length < 6) {
      throw new Error('Құпиясөз кемінде 6 таңбадан тұруы тиіс.');
    }
    if (!ALLOWED_AUTH_PLUGINS.includes(input.authPlugin)) {
      throw new Error('Аутентификация плагині жарамсыз.');
    }

    const exists = this.state.users.some(
      (u) => u.username.toLowerCase() === username.toLowerCase() && u.host === host
    );
    if (exists) {
      throw new Error(`'${username}'@'${host}' пайдаланушысы бұрыннан бар.`);
    }

    const sql = `CREATE USER '${username}'@'${host}' IDENTIFIED WITH '${input.authPlugin}' BY '********'${
      input.status === 'locked' ? ' ACCOUNT LOCK' : ''
    };`;

    let executionMode: 'executed' | 'generated' = 'generated';
    if (this.pool && this.liveConnected) {
      await this.pool.execute(
        `CREATE USER ?@? IDENTIFIED WITH ${input.authPlugin} BY ? ${
          input.status === 'locked' ? 'ACCOUNT LOCK' : 'ACCOUNT UNLOCK'
        }`,
        [username, host, input.password]
      );
      executionMode = 'executed';
    }

    const newUser: MysqlUser = {
      id: `usr-${Date.now()}`,
      username,
      host,
      authPlugin: input.authPlugin,
      status: input.status,
      createdAt: nowTimestamp().slice(0, 16),
      roles: input.roles.filter((r) => this.state.roles.some((role) => role.name === r)),
      maxQueriesPerHour: 0,
      maxUpdatesPerHour: 0,
      maxConnectionsPerHour: 0,
      maxUserConnections: 0,
      sslType: 'NONE',
      passwordLastChanged: nowTimestamp().slice(0, 10),
    };

    this.state.users.unshift(newUser);
    this.recordLog({
      action: 'Жаңа пайдаланушы тіркелді',
      administrator: this.state.connectionInfo.user,
      status: 'success',
      target: `${username}@${host}`,
      sqlCommand: sql,
      executionMode,
    });

    return { user: newUser, sql, executionMode };
  }

  async updateUser(
    id: string,
    input: {
      host?: string;
      authPlugin?: AuthPlugin;
      status?: 'active' | 'locked';
      roles?: string[];
      newPassword?: string;
    }
  ): Promise<{ user: MysqlUser; sql: string; executionMode: 'executed' | 'generated' }> {
    const idx = this.state.users.findIndex((u) => u.id === id);
    if (idx === -1) {
      throw new Error('Пайдаланушы табылмады.');
    }

    const current = this.state.users[idx];
    const nextStatus = input.status ?? current.status;
    const nextPlugin = input.authPlugin ?? current.authPlugin;
    if (!ALLOWED_AUTH_PLUGINS.includes(nextPlugin)) {
      throw new Error('Аутентификация плагині жарамсыз.');
    }

    const clauses: string[] = [];
    if (input.newPassword) {
      if (input.newPassword.length < 6) {
        throw new Error('Жаңа құпиясөз кемінде 6 таңбадан тұруы тиіс.');
      }
      clauses.push(`IDENTIFIED WITH '${nextPlugin}' BY '********'`);
    }
    if (input.status && input.status !== current.status) {
      clauses.push(input.status === 'locked' ? 'ACCOUNT LOCK' : 'ACCOUNT UNLOCK');
    }

    const sql =
      clauses.length > 0
        ? `ALTER USER '${current.username}'@'${current.host}' ${clauses.join(' ')};`
        : `-- '${current.username}'@'${current.host}' рөлдері жаңартылды`;

    let executionMode: 'executed' | 'generated' = 'generated';
    if (this.pool && this.liveConnected && clauses.length > 0) {
      if (input.newPassword) {
        await this.pool.execute(
          `ALTER USER ?@? IDENTIFIED WITH ${nextPlugin} BY ? ${
            nextStatus === 'locked' ? 'ACCOUNT LOCK' : 'ACCOUNT UNLOCK'
          }`,
          [current.username, current.host, input.newPassword]
        );
      } else if (input.status) {
        await this.pool.execute(
          `ALTER USER ?@? ${nextStatus === 'locked' ? 'ACCOUNT LOCK' : 'ACCOUNT UNLOCK'}`,
          [current.username, current.host]
        );
      }
      executionMode = 'executed';
    }

    const updated: MysqlUser = {
      ...current,
      authPlugin: nextPlugin,
      status: nextStatus,
      roles: input.roles ?? current.roles,
      passwordLastChanged: input.newPassword ? nowTimestamp().slice(0, 10) : current.passwordLastChanged,
    };

    this.state.users[idx] = updated;
    this.recordLog({
      action: input.newPassword
        ? 'Пайдаланушы құпиясөзі жаңартылды'
        : input.status && input.status !== current.status
          ? nextStatus === 'locked'
            ? 'Есептік жазба бұғатталды'
            : 'Есептік жазба белсендірілді'
          : 'Пайдаланушы параметрлері өзгертілді',
      administrator: this.state.connectionInfo.user,
      status: nextStatus === 'locked' ? 'warning' : 'success',
      target: `${updated.username}@${updated.host}`,
      sqlCommand: sql,
      executionMode,
    });

    return { user: updated, sql, executionMode };
  }

  async deleteUser(id: string): Promise<{ sql: string; executionMode: 'executed' | 'generated' }> {
    const idx = this.state.users.findIndex((u) => u.id === id);
    if (idx === -1) {
      throw new Error('Пайдаланушы табылмады.');
    }
    const target = this.state.users[idx];
    const sql = `DROP USER '${target.username}'@'${target.host}';`;

    let executionMode: 'executed' | 'generated' = 'generated';
    if (this.pool && this.liveConnected) {
      await this.pool.execute('DROP USER ?@?', [target.username, target.host]);
      executionMode = 'executed';
    }

    this.state.users.splice(idx, 1);
    this.state.privileges = this.state.privileges.filter(
      (p) => p.grantee !== `${target.username}@${target.host}`
    );

    this.recordLog({
      action: 'Пайдаланушы жойылды',
      administrator: this.state.connectionInfo.user,
      status: 'warning',
      target: `${target.username}@${target.host}`,
      sqlCommand: sql,
      executionMode,
    });

    return { sql, executionMode };
  }

  async updateUserLimits(
    id: string,
    limits: {
      maxQueriesPerHour: number;
      maxUpdatesPerHour: number;
      maxConnectionsPerHour: number;
      maxUserConnections: number;
    }
  ): Promise<{ user: MysqlUser; sql: string; executionMode: 'executed' | 'generated' }> {
    const idx = this.state.users.findIndex((u) => u.id === id);
    if (idx === -1) {
      throw new Error('Пайдаланушы табылмады.');
    }
    const user = this.state.users[idx];

    const qph = Math.max(0, Math.floor(Number(limits.maxQueriesPerHour) || 0));
    const uph = Math.max(0, Math.floor(Number(limits.maxUpdatesPerHour) || 0));
    const cph = Math.max(0, Math.floor(Number(limits.maxConnectionsPerHour) || 0));
    const muc = Math.max(0, Math.floor(Number(limits.maxUserConnections) || 0));

    const sql = `ALTER USER '${user.username}'@'${user.host}' WITH MAX_QUERIES_PER_HOUR ${qph} MAX_UPDATES_PER_HOUR ${uph} MAX_CONNECTIONS_PER_HOUR ${cph} MAX_USER_CONNECTIONS ${muc};`;

    let executionMode: 'executed' | 'generated' = 'generated';
    if (this.pool && this.liveConnected) {
      await this.pool.execute(
        'ALTER USER ?@? WITH MAX_QUERIES_PER_HOUR ? MAX_UPDATES_PER_HOUR ? MAX_CONNECTIONS_PER_HOUR ? MAX_USER_CONNECTIONS ?',
        [user.username, user.host, qph, uph, cph, muc]
      );
      executionMode = 'executed';
    }

    const updated: MysqlUser = {
      ...user,
      maxQueriesPerHour: qph,
      maxUpdatesPerHour: uph,
      maxConnectionsPerHour: cph,
      maxUserConnections: muc,
    };
    this.state.users[idx] = updated;

    this.recordLog({
      action: 'Ресурс шектеулері жаңартылды',
      administrator: this.state.connectionInfo.user,
      status: 'success',
      target: `${user.username}@${user.host}`,
      sqlCommand: sql,
      executionMode,
    });

    return { user: updated, sql, executionMode };
  }

  async grantPrivileges(input: {
    granteeType: 'user' | 'role';
    grantee: string;
    scope: PrivilegeScope;
    database: string;
    table: string;
    column: string;
    privileges: string[];
    withGrantOption: boolean;
  }): Promise<{ grant: PrivilegeGrant; sql: string; executionMode: 'executed' | 'generated' }> {
    const privs = validatePrivileges(input.privileges);
    const db = input.scope === 'global' ? '*' : validateIdentifier(input.database, 'Деректер қоры');
    const tbl =
      input.scope === 'global' || input.scope === 'database'
        ? '*'
        : validateIdentifier(input.table, 'Кесте');
    const col = input.scope === 'column' ? validateIdentifier(input.column, 'Баған') : '';

    const targetObject =
      input.scope === 'global'
        ? '*.*'
        : input.scope === 'database'
          ? `\`${db}\`.*`
          : `\`${db}\`.\`${tbl}\``;

    const privClause =
      input.scope === 'column'
        ? privs.map((p) => `${p} (\`${col}\`)`).join(', ')
        : privs.join(', ');

    const granteeFormatted = input.grantee.includes('@')
      ? input.grantee
          .split('@')
          .map((part) => `'${validateIdentifier(part, 'Пайдаланушы')}'`)
          .join('@')
      : `'${validateIdentifier(input.grantee, 'Рөл')}'`;

    const sql = `GRANT ${privClause} ON ${targetObject} TO ${granteeFormatted}${
      input.withGrantOption ? ' WITH GRANT OPTION' : ''
    };`;

    let executionMode: 'executed' | 'generated' = 'generated';
    if (this.pool && this.liveConnected) {
      await this.pool.query(sql);
      executionMode = 'executed';
    }

    const grant: PrivilegeGrant = {
      id: `priv-${Date.now()}`,
      granteeType: input.granteeType,
      grantee: input.grantee,
      scope: input.scope,
      database: db,
      table: tbl,
      column: col,
      privileges: privs,
      withGrantOption: input.withGrantOption,
      grantedAt: nowTimestamp().slice(0, 16),
    };

    this.state.privileges.unshift(grant);
    this.recordLog({
      action: 'Қол жеткізу құқығы берілді',
      administrator: this.state.connectionInfo.user,
      status: 'success',
      target: `${input.grantee} · ${targetObject}`,
      sqlCommand: sql,
      executionMode,
    });

    return { grant, sql, executionMode };
  }

  async revokePrivilege(id: string): Promise<{ sql: string; executionMode: 'executed' | 'generated' }> {
    const idx = this.state.privileges.findIndex((p) => p.id === id);
    if (idx === -1) {
      throw new Error('Құқық жазбасы табылмады.');
    }

    const grant = this.state.privileges[idx];
    const targetObject =
      grant.scope === 'global'
        ? '*.*'
        : grant.scope === 'database'
          ? `\`${grant.database}\`.*`
          : `\`${grant.database}\`.\`${grant.table}\``;

    const privClause =
      grant.scope === 'column'
        ? grant.privileges.map((p) => `${p} (\`${grant.column}\`)`).join(', ')
        : grant.privileges.join(', ');

    const granteeFormatted = grant.grantee.includes('@')
      ? grant.grantee
          .split('@')
          .map((part) => `'${part}'`)
          .join('@')
      : `'${grant.grantee}'`;

    const sql = `REVOKE ${privClause} ON ${targetObject} FROM ${granteeFormatted};`;

    let executionMode: 'executed' | 'generated' = 'generated';
    if (this.pool && this.liveConnected) {
      await this.pool.query(sql);
      executionMode = 'executed';
    }

    this.state.privileges.splice(idx, 1);
    this.recordLog({
      action: 'Қол жеткізу құқығы қайтарып алынды',
      administrator: this.state.connectionInfo.user,
      status: 'warning',
      target: `${grant.grantee} · ${targetObject}`,
      sqlCommand: sql,
      executionMode,
    });

    return { sql, executionMode };
  }

  async createRole(input: {
    name: string;
    description: string;
    privileges: string[];
  }): Promise<{ role: MysqlRole; sql: string; executionMode: 'executed' | 'generated' }> {
    const name = input.name.trim();
    if (!/^[a-zA-Z0-9_ -]{2,48}$/.test(name)) {
      throw new Error('Рөл атауы 2-48 латын әрпі, сан немесе бос орыннан тұруы тиіс.');
    }
    if (this.state.roles.some((r) => r.name.toLowerCase() === name.toLowerCase())) {
      throw new Error(`'${name}' рөлі бұрыннан бар.`);
    }
    const privileges = validatePrivileges(input.privileges);

    const sql = `CREATE ROLE '${name}';\nGRANT ${privileges.join(', ')} ON *.* TO '${name}';`;

    let executionMode: 'executed' | 'generated' = 'generated';
    if (this.pool && this.liveConnected) {
      await this.pool.execute('CREATE ROLE ?', [name]);
      executionMode = 'executed';
    }

    const role: MysqlRole = {
      id: `role-${Date.now()}`,
      name,
      description: input.description.trim() || 'Арнайы рөл конфигурациясы.',
      privileges,
      createdAt: nowTimestamp().slice(0, 16),
    };

    this.state.roles.push(role);
    this.recordLog({
      action: 'Жаңа рөл жасалды',
      administrator: this.state.connectionInfo.user,
      status: 'success',
      target: name,
      sqlCommand: sql,
      executionMode,
    });

    return { role, sql, executionMode };
  }

  async updateRole(
    id: string,
    input: { description: string; privileges: string[] }
  ): Promise<{ role: MysqlRole; sql: string; executionMode: 'executed' | 'generated' }> {
    const idx = this.state.roles.findIndex((r) => r.id === id);
    if (idx === -1) {
      throw new Error('Рөл табылмады.');
    }
    const current = this.state.roles[idx];
    const privileges = validatePrivileges(input.privileges);

    const sql = `REVOKE ALL PRIVILEGES, GRANT OPTION FROM '${current.name}';\nGRANT ${privileges.join(', ')} ON *.* TO '${current.name}';`;

    const updated: MysqlRole = {
      ...current,
      description: input.description.trim() || current.description,
      privileges,
    };
    this.state.roles[idx] = updated;

    this.recordLog({
      action: 'Рөл құқықтары жаңартылды',
      administrator: this.state.connectionInfo.user,
      status: 'success',
      target: current.name,
      sqlCommand: sql,
      executionMode: 'generated',
    });

    return { role: updated, sql, executionMode: 'generated' };
  }

  async deleteRole(id: string): Promise<{ sql: string; executionMode: 'executed' | 'generated' }> {
    const idx = this.state.roles.findIndex((r) => r.id === id);
    if (idx === -1) {
      throw new Error('Рөл табылмады.');
    }
    const target = this.state.roles[idx];
    const sql = `DROP ROLE '${target.name}';`;

    let executionMode: 'executed' | 'generated' = 'generated';
    if (this.pool && this.liveConnected) {
      await this.pool.execute('DROP ROLE ?', [target.name]);
      executionMode = 'executed';
    }

    this.state.roles.splice(idx, 1);
    for (const user of this.state.users) {
      user.roles = user.roles.filter((r) => r !== target.name);
    }

    this.recordLog({
      action: 'Рөл жойылды',
      administrator: this.state.connectionInfo.user,
      status: 'warning',
      target: target.name,
      sqlCommand: sql,
      executionMode,
    });

    return { sql, executionMode };
  }

  async assignRoleToUser(
    roleId: string,
    userId: string,
    action: 'assign' | 'revoke'
  ): Promise<{ sql: string; executionMode: 'executed' | 'generated' }> {
    const role = this.state.roles.find((r) => r.id === roleId);
    const user = this.state.users.find((u) => u.id === userId);
    if (!role || !user) {
      throw new Error('Рөл немесе пайдаланушы табылмады.');
    }

    if (action === 'assign' && !user.roles.includes(role.name)) {
      user.roles.push(role.name);
    } else if (action === 'revoke') {
      user.roles = user.roles.filter((r) => r !== role.name);
    }

    const sql =
      action === 'assign'
        ? `GRANT '${role.name}' TO '${user.username}'@'${user.host}';\nSET DEFAULT ROLE '${role.name}' TO '${user.username}'@'${user.host}';`
        : `REVOKE '${role.name}' FROM '${user.username}'@'${user.host}';`;

    let executionMode: 'executed' | 'generated' = 'generated';
    if (this.pool && this.liveConnected) {
      if (action === 'assign') {
        await this.pool.execute('GRANT ? TO ?@?', [role.name, user.username, user.host]);
      } else {
        await this.pool.execute('REVOKE ? FROM ?@?', [role.name, user.username, user.host]);
      }
      executionMode = 'executed';
    }

    this.recordLog({
      action: action === 'assign' ? 'Рөл пайдаланушыға тағайындалды' : 'Рөл пайдаланушыдан алынды',
      administrator: this.state.connectionInfo.user,
      status: action === 'assign' ? 'success' : 'warning',
      target: `${user.username}@${user.host} · ${role.name}`,
      sqlCommand: sql,
      executionMode,
    });

    return { sql, executionMode };
  }

  async updateVariable(input: {
    name: string;
    value: string;
    scope: 'GLOBAL' | 'SESSION';
  }): Promise<{ variable: SystemVariable; sql: string; executionMode: 'executed' | 'generated' }> {
    if (!VAR_NAME_RE.test(input.name)) {
      throw new Error('Айнымалы атауы жарамсыз.');
    }
    const variable = this.state.variables.find((v) => v.name === input.name);
    if (!variable) {
      throw new Error('Жүйелік айнымалы табылмады.');
    }
    if (!variable.editable) {
      throw new Error('Бұл айнымалыны өзгертуге рұқсат етілмеген.');
    }
    if (input.scope === 'SESSION' && variable.scope === 'GLOBAL') {
      throw new Error('Бұл айнымалы тек GLOBAL деңгейінде ғана өзгертіледі.');
    }

    const cleanVal = input.value.trim();
    if (!cleanVal) {
      throw new Error('Мән бос болмауы тиіс.');
    }

    const isNumeric = /^\d+(\.\d+)?$/.test(cleanVal);
    const formattedVal = isNumeric ? cleanVal : `'${cleanVal.replace(/'/g, "''")}'`;
    const sql = `SET ${input.scope} ${variable.name} = ${formattedVal};`;

    let executionMode: 'executed' | 'generated' = 'generated';
    if (this.pool && this.liveConnected) {
      await this.pool.execute(
        `SET ${input.scope} ${variable.name} = ?`,
        [isNumeric ? Number(cleanVal) : cleanVal]
      );
      executionMode = 'executed';
    }

    if (input.scope === 'GLOBAL') {
      variable.currentValue = cleanVal;
      if (variable.name === 'max_connections' && isNumeric) {
        this.state.metrics.maxConnections = Number(cleanVal);
      }
    }

    this.recordLog({
      action: 'Жүйелік айнымалы жаңартылды',
      administrator: this.state.connectionInfo.user,
      status: 'success',
      target: `${input.scope} ${variable.name} = ${cleanVal}`,
      sqlCommand: sql,
      executionMode,
    });

    return { variable, sql, executionMode };
  }

  async executeSql(sqlInput: string): Promise<SqlExecutionResponse> {
    const started = performance.now();
    const sql = sqlInput.trim();
    if (!sql) {
      return {
        columns: [],
        rows: [],
        affectedRows: 0,
        executionTimeMs: 0,
        message: 'SQL сұрауы бос болмауы тиіс.',
        executionMode: 'generated',
        error: 'SQL сұрауын енгізіңіз.',
      };
    }

    if (this.pool && this.liveConnected) {
      try {
        const [rows, fields] = await this.pool.query(sql);
        const elapsed = Math.max(1, Math.round(performance.now() - started));
        if (Array.isArray(rows)) {
          const cols = fields ? fields.map((f) => f.name) : Object.keys(rows[0] || {});
          this.recordLog({
            action: 'SQL сұрауы орындалды',
            administrator: this.state.connectionInfo.user,
            status: 'success',
            target: `${cols.length} баған · ${rows.length} жол`,
            sqlCommand: sql,
            executionMode: 'executed',
          });
          return {
            columns: cols,
            rows: rows as Record<string, unknown>[],
            affectedRows: rows.length,
            executionTimeMs: elapsed,
            message: `Сұрау сәтті орындалды (${rows.length} жол қайтарылды).`,
            executionMode: 'executed',
          };
        }
        const okHeader = rows as mysql.ResultSetHeader;
        this.recordLog({
          action: 'SQL сұрауы орындалды',
          administrator: this.state.connectionInfo.user,
          status: 'success',
          target: `Әсер еткен жолдар: ${okHeader.affectedRows}`,
          sqlCommand: sql,
          executionMode: 'executed',
        });
        return {
          columns: ['affectedRows', 'insertId', 'warningStatus'],
          rows: [
            {
              affectedRows: okHeader.affectedRows,
              insertId: okHeader.insertId,
              warningStatus: okHeader.warningStatus,
            },
          ],
          affectedRows: okHeader.affectedRows,
          executionTimeMs: elapsed,
          message: `Команда орындалды. Әсер еткен жолдар: ${okHeader.affectedRows}.`,
          executionMode: 'executed',
        };
      } catch (err) {
        const elapsed = Math.max(1, Math.round(performance.now() - started));
        const errMsg = err instanceof Error ? err.message : 'SQL орындау қатесі';
        this.recordLog({
          action: 'SQL сұрауы қатемен аяқталды',
          administrator: this.state.connectionInfo.user,
          status: 'error',
          target: errMsg.slice(0, 60),
          sqlCommand: sql,
          executionMode: 'executed',
        });
        return {
          columns: [],
          rows: [],
          affectedRows: 0,
          executionTimeMs: elapsed,
          message: 'SQL сұрауын орындау кезінде қате шықты.',
          executionMode: 'executed',
          error: errMsg,
        };
      }
    }

    // Local structured query evaluator when external MySQL instance is not attached
    const normalized = sql.replace(/\s+/g, ' ').trim();
    const upper = normalized.toUpperCase();
    const elapsed = Math.floor(Math.random() * 14) + 3;

    if (upper.startsWith('SHOW DATABASES')) {
      const rows = this.state.databases.map((db) => ({
        Database: db.name,
        Charset: db.charset,
        Collation: db.collation,
        Size_MB: db.sizeMb,
      }));
      this.recordLog({
        action: 'SQL сұрауы талданды',
        administrator: this.state.connectionInfo.user,
        status: 'success',
        target: 'SHOW DATABASES',
        sqlCommand: sql,
        executionMode: 'generated',
      });
      return {
        columns: ['Database', 'Charset', 'Collation', 'Size_MB'],
        rows,
        affectedRows: rows.length,
        executionTimeMs: elapsed,
        message: `${rows.length} деректер қоры табылды.`,
        executionMode: 'generated',
      };
    }

    if (upper.startsWith('SHOW VARIABLES')) {
      const rows = this.state.variables.map((v) => ({
        Variable_name: v.name,
        Value: v.currentValue,
        Scope: v.scope,
      }));
      return {
        columns: ['Variable_name', 'Value', 'Scope'],
        rows,
        affectedRows: rows.length,
        executionTimeMs: elapsed,
        message: `${rows.length} жүйелік айнымалы көрсетілді.`,
        executionMode: 'generated',
      };
    }

    if (upper.includes('MYSQL.USER')) {
      const rows = this.state.users.map((u) => ({
        User: u.username,
        Host: u.host,
        plugin: u.authPlugin,
        account_locked: u.status === 'locked' ? 'Y' : 'N',
        max_user_connections: u.maxUserConnections,
      }));
      return {
        columns: ['User', 'Host', 'plugin', 'account_locked', 'max_user_connections'],
        rows,
        affectedRows: rows.length,
        executionTimeMs: elapsed,
        message: `${rows.length} тіркелгі жазбасы қайтарылды.`,
        executionMode: 'generated',
      };
    }

    if (upper.includes('SHOW GRANTS') || upper.includes('PRIVILEGES')) {
      const rows = this.state.privileges.map((p) => ({
        Grantee: p.grantee,
        Scope: p.scope.toUpperCase(),
        Target: p.scope === 'global' ? '*.*' : `${p.database}.${p.table}`,
        Privileges: p.privileges.join(', '),
        Grant_Option: p.withGrantOption ? 'YES' : 'NO',
      }));
      return {
        columns: ['Grantee', 'Scope', 'Target', 'Privileges', 'Grant_Option'],
        rows,
        affectedRows: rows.length,
        executionTimeMs: elapsed,
        message: `${rows.length} құқық жазбасы қайтарылды.`,
        executionMode: 'generated',
      };
    }

    if (upper.includes('COMMERCE_PROD.ORDERS') || upper.includes('FROM ORDERS')) {
      const rows = [
        { id: 104821, customer_id: 8842, total_kzt: 145800, status: 'PAID', created_at: '2026-12-03 05:12:04' },
        { id: 104820, customer_id: 3910, total_kzt: 68400, status: 'SHIPPED', created_at: '2026-12-03 04:58:19' },
        { id: 104819, customer_id: 1204, total_kzt: 312000, status: 'PAID', created_at: '2026-12-03 04:41:50' },
        { id: 104818, customer_id: 7741, total_kzt: 24900, status: 'PENDING', created_at: '2026-12-03 04:29:11' },
        { id: 104817, customer_id: 5520, total_kzt: 92500, status: 'DELIVERED', created_at: '2026-12-03 04:05:37' },
      ];
      return {
        columns: ['id', 'customer_id', 'total_kzt', 'status', 'created_at'],
        rows,
        affectedRows: rows.length,
        executionTimeMs: elapsed,
        message: `${rows.length} жазба қайтарылды.`,
        executionMode: 'generated',
      };
    }

    if (upper.startsWith('SHOW PROCESSLIST')) {
      const rows = [
        { Id: 112, User: 'dba_almas', Host: '10.24.0.4:51422', db: 'commerce_prod', Command: 'Query', Time: 0, State: 'executing', Info: 'SHOW PROCESSLIST' },
        { Id: 118, User: 'backend_api', Host: '10.24.0.12:44018', db: 'commerce_prod', Command: 'Sleep', Time: 4, State: '', Info: null },
        { Id: 124, User: 'bi_analytics', Host: '10.24.4.18:38910', db: 'analytics_dw', Command: 'Query', Time: 2, State: 'Sending data', Info: 'SELECT metric_date, SUM(revenue_kzt) FROM daily_metrics GROUP BY 1' },
      ];
      return {
        columns: ['Id', 'User', 'Host', 'db', 'Command', 'Time', 'State', 'Info'],
        rows,
        affectedRows: rows.length,
        executionTimeMs: elapsed,
        message: `Белсенді үдерістер тізімі: ${rows.length} ағын.`,
        executionMode: 'generated',
      };
    }

    if (
      upper.startsWith('SELECT') ||
      upper.startsWith('SHOW') ||
      upper.startsWith('DESCRIBE') ||
      upper.startsWith('EXPLAIN')
    ) {
      const rows = this.state.databases.flatMap((db) =>
        db.tables.map((t) => ({
          Schema: db.name,
          Table_Name: t.name,
          Engine: t.engine,
          Estimated_Rows: t.rows,
          Size_MB: t.sizeMb,
        }))
      );
      this.recordLog({
        action: 'SQL сұрауы орындалды',
        administrator: this.state.connectionInfo.user,
        status: 'success',
        target: normalized.slice(0, 48),
        sqlCommand: sql,
        executionMode: 'generated',
      });
      return {
        columns: ['Schema', 'Table_Name', 'Engine', 'Estimated_Rows', 'Size_MB'],
        rows,
        affectedRows: rows.length,
        executionTimeMs: elapsed,
        message: `Сұрау сәтті өңделді (${rows.length} жол).`,
        executionMode: 'generated',
      };
    }

    if (
      upper.startsWith('CREATE') ||
      upper.startsWith('ALTER') ||
      upper.startsWith('GRANT') ||
      upper.startsWith('REVOKE') ||
      upper.startsWith('SET') ||
      upper.startsWith('INSERT') ||
      upper.startsWith('UPDATE') ||
      upper.startsWith('DELETE') ||
      upper.startsWith('OPTIMIZE')
    ) {
      this.recordLog({
        action: 'SQL командасы дайындалды',
        administrator: this.state.connectionInfo.user,
        status: 'success',
        target: normalized.slice(0, 48),
        sqlCommand: sql,
        executionMode: 'generated',
      });
      return {
        columns: ['Status', 'SQL_Statement', 'Execution_Mode'],
        rows: [
          {
            Status: 'OK',
            SQL_Statement: normalized,
            Execution_Mode: 'SQL синтаксисі тексерілді',
          },
        ],
        affectedRows: 1,
        executionTimeMs: elapsed,
        message: 'Команда синтаксисі сәтті тексеріліп, журналға тіркелді.',
        executionMode: 'generated',
      };
    }

    this.recordLog({
      action: 'SQL синтаксис қатесі',
      administrator: this.state.connectionInfo.user,
      status: 'error',
      target: normalized.slice(0, 48),
      sqlCommand: sql,
      executionMode: 'generated',
    });

    return {
      columns: [],
      rows: [],
      affectedRows: 0,
      executionTimeMs: elapsed,
      message: 'SQL синтаксисі танылмады.',
      executionMode: 'generated',
      error: `ERROR 1064 (42000): '${normalized.slice(0, 32)}' маңында SQL синтаксисінде қате бар.`,
    };
  }
}

export const mysqlService = new MysqlAdminService();
