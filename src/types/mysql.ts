export type NavSection =
  | 'overview'
  | 'users'
  | 'privileges'
  | 'roles'
  | 'limits'
  | 'variables'
  | 'sql-editor'
  | 'utilities'
  | 'settings';

export type PrivilegeName =
  | 'SELECT'
  | 'INSERT'
  | 'UPDATE'
  | 'DELETE'
  | 'CREATE'
  | 'DROP'
  | 'ALTER'
  | 'INDEX'
  | 'EXECUTE'
  | 'REFERENCES';

export const ALL_PRIVILEGES: PrivilegeName[] = [
  'SELECT',
  'INSERT',
  'UPDATE',
  'DELETE',
  'CREATE',
  'DROP',
  'ALTER',
  'INDEX',
  'EXECUTE',
  'REFERENCES',
];

export type AuthPlugin =
  | 'caching_sha2_password'
  | 'mysql_native_password'
  | 'sha256_password';

export type AccountStatus = 'active' | 'locked';

export type PrivilegeScope = 'global' | 'database' | 'table' | 'column';

export type VariableScope = 'GLOBAL' | 'SESSION' | 'BOTH';

export type VariableCategory =
  | 'Қосылымдар'
  | 'Жад және кэш'
  | 'InnoDB қозғалтқышы'
  | 'Қауіпсіздік және SQL'
  | 'Журналдау';

export interface ActivityPoint {
  time: string;
  queries: number;
  connections: number;
  slowQueries: number;
}

export interface ServerMetrics {
  status: 'online' | 'degraded';
  version: string;
  uptimeSeconds: number;
  activeUsersCount: number;
  totalDatabasesCount: number;
  activeConnections: number;
  maxConnections: number;
  memoryUsedMb: number;
  memoryTotalMb: number;
  cpuPercent: number;
  queriesPerSecond: number;
  host: string;
  port: number;
  characterSet: string;
  engine: string;
  liveConnected: boolean;
  activitySeries: ActivityPoint[];
}

export interface MysqlUser {
  id: string;
  username: string;
  host: string;
  authPlugin: AuthPlugin;
  status: AccountStatus;
  createdAt: string;
  roles: string[];
  maxQueriesPerHour: number;
  maxUpdatesPerHour: number;
  maxConnectionsPerHour: number;
  maxUserConnections: number;
  sslType: 'NONE' | 'ANY' | 'X509';
  passwordLastChanged: string;
}

export interface MysqlRole {
  id: string;
  name: string;
  description: string;
  privileges: PrivilegeName[];
  createdAt: string;
}

export interface PrivilegeGrant {
  id: string;
  granteeType: 'user' | 'role';
  grantee: string;
  scope: PrivilegeScope;
  database: string;
  table: string;
  column: string;
  privileges: PrivilegeName[];
  withGrantOption: boolean;
  grantedAt: string;
}

export interface SystemVariable {
  name: string;
  currentValue: string;
  defaultValue: string;
  category: VariableCategory;
  scope: VariableScope;
  editable: boolean;
  description: string;
}

export interface TableSchema {
  name: string;
  rows: number;
  engine: string;
  sizeMb: number;
  columns: string[];
}

export interface DatabaseSchema {
  name: string;
  charset: string;
  collation: string;
  sizeMb: number;
  tables: TableSchema[];
}

export interface ActivityLogEntry {
  id: string;
  action: string;
  administrator: string;
  timestamp: string;
  status: 'success' | 'error' | 'warning';
  target: string;
  sqlCommand: string;
  executionMode: 'executed' | 'generated';
}

export interface SqlHistoryItem {
  id: string;
  sql: string;
  executedAt: string;
  executionTimeMs: number;
  status: 'success' | 'error';
  rowCount: number;
}

export interface SqlExecutionResponse {
  columns: string[];
  rows: Record<string, unknown>[];
  affectedRows: number;
  executionTimeMs: number;
  message: string;
  executionMode: 'executed' | 'generated';
  error?: string;
}

export interface ConnectionInfo {
  host: string;
  port: number;
  user: string;
  database: string;
  configured: boolean;
  liveConnected: boolean;
}

export interface WorkspaceState {
  metrics: ServerMetrics;
  users: MysqlUser[];
  roles: MysqlRole[];
  privileges: PrivilegeGrant[];
  variables: SystemVariable[];
  databases: DatabaseSchema[];
  activityLog: ActivityLogEntry[];
  connectionInfo: ConnectionInfo;
}
