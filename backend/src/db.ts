import mysql, { Pool, PoolConnection, ResultSetHeader } from 'mysql2/promise';
import { config } from './config';

export const pool: Pool = mysql.createPool({
  uri: config.DATABASE_URL,
  allowPublicKeyRetrieval: config.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true',
  connectionLimit: 10,
  timezone: 'Z', // DATETIME armazenado em UTC
  dateStrings: ['DATE'], // colunas DATE chegam como 'YYYY-MM-DD'
});

export type Queryable = Pool | PoolConnection;

export async function q<T = any>(sql: string, params: unknown[] = [], db: Queryable = pool): Promise<T[]> {
  const [rows] = await db.query(sql, params);
  return rows as T[];
}

export async function exec(sql: string, params: unknown[] = [], db: Queryable = pool): Promise<ResultSetHeader> {
  const [res] = await db.query(sql, params);
  return res as ResultSetHeader;
}

export async function withTx<T>(fn: (conn: PoolConnection) => Promise<T>): Promise<T> {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await fn(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
