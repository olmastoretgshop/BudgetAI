import { sql } from 'drizzle-orm';
import { getDb, type DbKind } from '@/db';
import { settings } from '@/db/schema';
import { settingsStatus } from './env';

export type DbState = 'ok' | 'local' | 'error';

export interface PublicStatus {
  ok: boolean;
  app: 'puldon';
  version: string;
  database: DbState;
  settings: { ok: number; total: number };
  region: string | null;
  environment: string;
  bot: string;
}

export const APP_VERSION = '2.0.0'; // owner edition 2 (the same features as Puldon change 21)

/**
 * The public health check. It says IF things work, never details:
 * no setting names, no values, no error messages (the owner's panel shows which setting is missing).
 */
export async function publicStatus(): Promise<PublicStatus> {
  const s = settingsStatus();
  let database: DbState = 'error';
  let kind: DbKind | null = null;
  try {
    const conn = await getDb();
    kind = conn.kind;
    await conn.db.execute(sql`select 1`);
    database = kind === 'local' ? 'local' : 'ok';
  } catch {
    database = 'error';
  }
  return {
    ok: database !== 'error' && (kind === 'local' || s.problems.length === 0),
    app: 'puldon',
    version: APP_VERSION,
    database,
    settings: { ok: s.ok, total: s.total },
    region: process.env.VERCEL_REGION ?? null,
    environment: process.env.VERCEL_ENV ?? 'local',
    bot: (process.env.TELEGRAM_BOT_USERNAME ?? '').trim().replace(/^@/, ''),
  };
}

/**
 * Keep-alive: free Supabase pauses a project after 7 days without activity.
 * Every scheduled run writes a timestamp, which counts as activity.
 */
export async function touchHeartbeat(source: 'daily' | 'tick'): Promise<string> {
  const { db } = await getDb();
  const at = new Date().toISOString();
  await db
    .insert(settings)
    .values({ key: 'heartbeat', value: { [source]: at } })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value: sql`${settings.value} || ${JSON.stringify({ [source]: at })}::jsonb`, updatedAt: sql`now()` },
    });
  return at;
}
