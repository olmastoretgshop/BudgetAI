import path from 'node:path';
import { mkdirSync } from 'node:fs';
import { sql } from 'drizzle-orm';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import * as schema from './schema';
import { LOCKDOWN_SQL } from './lockdown';
import type { DB } from './index';

/**
 * Local test database (PGlite = real Postgres running inside Node).
 * Used by `npm run dev` without DATABASE_URL, and by the tests (PGLITE_DIR=memory).
 * Never used on Vercel: next.config.ts keeps PGlite out of the deployed code.
 */
export async function openLocalDb(): Promise<DB> {
  const dir = process.env.PGLITE_DIR ?? '.data/pg';
  let client: PGlite;
  if (dir === 'memory') {
    client = new PGlite();
  } else {
    mkdirSync(dir, { recursive: true });
    client = new PGlite(dir);
  }
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), 'drizzle') });
  await db.execute(sql.raw(LOCKDOWN_SQL));
  return db as unknown as DB;
}
