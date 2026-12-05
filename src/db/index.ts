import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import * as schema from './schema';

export type DB = PgDatabase<PgQueryResultHKT, typeof schema>;
export type DbKind = 'supabase' | 'local';

let cached: { db: DB; kind: DbKind } | null = null;

/**
 * The database connection.
 * - DATABASE_URL set (Vercel): Supabase through the transaction pooler (port 6543).
 *   prepare:false is required by the pooler; max:3 keeps each serverless instance small.
 * - Not set (your computer, tests): a local test database (PGlite) in .data/pg, or in memory for tests.
 *   On Vercel a missing DATABASE_URL is an error, never a silent local database.
 */
export async function getDb(): Promise<{ db: DB; kind: DbKind }> {
  if (cached) return cached;
  const url = process.env.DATABASE_URL?.trim();
  if (url) {
    const postgres = (await import('postgres')).default;
    const { drizzle } = await import('drizzle-orm/postgres-js');
    const { dbSsl } = await import('@/server/env');
    const client = postgres(url, { prepare: false, max: 3, idle_timeout: 20, connect_timeout: 10, ssl: dbSsl(url) });
    cached = { db: drizzle(client, { schema }) as unknown as DB, kind: 'supabase' };
    return cached;
  }
  if (process.env.VERCEL) throw new Error('Setting DATABASE_URL is not set');
  const { openLocalDb } = await import('./local');
  cached = { db: await openLocalDb(), kind: 'local' };
  return cached;
}

/** Rows from db.execute(): postgres.js returns an array, PGlite returns { rows }. */
export function rowsOf<T = Record<string, unknown>>(result: unknown): T[] {
  if (Array.isArray(result)) return result as T[];
  const r = (result as { rows?: T[] } | null)?.rows;
  return Array.isArray(r) ? r : [];
}

/** Tests only: forget the connection so the next getDb() starts fresh. */
export function resetDbForTests() {
  cached = null;
}
