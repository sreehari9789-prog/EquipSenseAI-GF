import mysql, { Pool } from 'mysql2/promise';
import { config } from '../config.js';

export const pool: Pool = mysql.createPool({
  host: config.mysql.host,
  port: config.mysql.port,
  user: config.mysql.user,
  password: config.mysql.password,
  database: config.mysql.database,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  connectTimeout: 2500,
  dateStrings: true,
  decimalNumbers: true,
});

export let mysqlReady = false;
export let mysqlError: string | null = null;

export function setMysqlStatus(ready: boolean, error: string | null = null): void {
  mysqlReady = ready;
  mysqlError = error;
}

export function getDbMode(): {
  mode: 'mysql' | 'memory-demo';
  type: 'mysql' | 'memory-demo';
  connected: boolean;
  configuredDatabase: string;
  error?: string;
} {
  return {
    mode: mysqlReady ? 'mysql' : 'memory-demo',
    type: mysqlReady ? 'mysql' : 'memory-demo',
    connected: mysqlReady,
    configuredDatabase: config.mysql.database,
    ...(mysqlError ? { error: mysqlError } : {}),
  };
}

export async function closePool(): Promise<void> {
  await pool.end();
}
