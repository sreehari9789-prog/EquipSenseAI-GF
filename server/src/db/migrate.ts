import { RowDataPacket } from 'mysql2/promise';
import { pool, setMysqlStatus } from './pool.js';
import { SCHEMA_STATEMENTS } from './schema.sql.js';

export async function runMigrations(): Promise<boolean> {
  try {
    await pool.query('SELECT 1');
    for (const stmt of SCHEMA_STATEMENTS) {
      await pool.query(stmt);
    }
    setMysqlStatus(true, null);
    return true;
  } catch (err: any) {
    const message = err?.message || 'MySQL unreachable';
    setMysqlStatus(false, message);
    return false;
  }
}

export async function isDatabaseEmpty(): Promise<boolean> {
  try {
    const [rows] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS cnt FROM equipment');
    const count = Number(rows[0]?.cnt || 0);
    return count === 0;
  } catch {
    return true;
  }
}
