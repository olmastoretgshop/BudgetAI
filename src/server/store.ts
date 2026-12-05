import { eq, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import { sentKeys, settings } from '@/db/schema';

/**
 * Small app-wide values kept in the database (the site address, cached rates, the bot's welcome picture id…),
 * and one-time keys so a reminder or message is never sent twice.
 */

export async function getSetting<T>(key: string): Promise<T | null> {
  const { db } = await getDb();
  const [row] = await db.select().from(settings).where(eq(settings.key, key)).limit(1);
  return row ? (row.value as T) : null;
}

export async function putSetting(key: string, value: unknown) {
  const { db } = await getDb();
  await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({ target: settings.key, set: { value, updatedAt: sql`now()` } });
}

/** A short, stable tag for a person in the owner's messages and lists (#u0012). */
export const userTag = (id: number) => `#u${String(id).padStart(4, '0')}`;

/** Atomic claim: true only for the first caller with this key (never sends twice). */
export async function claim(key: string): Promise<boolean> {
  const { db } = await getDb();
  const r = await db.insert(sentKeys).values({ key }).onConflictDoNothing().returning({ key: sentKeys.key });
  return r.length > 0;
}
