import { desc, eq, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import * as S from '@/db/schema';
import { FEATURE_KEYS, NEEDS, featureState, type FeatureFlags, type FeatureKey, type FeaturePerson, type FeatureState } from '@/lib/features';
import { getSetting, putSetting, userTag } from './store';
import { isOwner, type UserRow } from './auth';
import { msg, type MsgKey } from './messages';
import { bad, notFound } from './router';
import { sendSafe } from './telegram';
import { openAppKeyboard } from './users';
import * as v from './validate';

/**
 * feature switches (see lib/features.ts).
 * - The switches live in app settings ('features'); every feature starts ON.
 * - A person has a switched-off feature if they are a tester, were given it by name, or are the owner.
 * - The server enforces it: API routes of a hidden feature answer "not found", Home skips its widgets,
 *   other features stop using its data, and the bot stops sending its reminders.
 * - The switches are read at most every 30 seconds per server instance (a change made here applies at once here).
 */

let cache: { flags: FeatureFlags; at: number } | null = null;
const TTL = 30_000;

export async function featureFlags(): Promise<FeatureFlags> {
  if (cache && Date.now() - cache.at < TTL) return cache.flags;
  const flags = (await getSetting<FeatureFlags>('features')) ?? {};
  cache = { flags, at: Date.now() };
  return flags;
}

/** Tests only. */
export function resetFeatureCache() {
  cache = null;
}

export const personOf = (u: Pick<UserRow, 'telegramId' | 'earlyTester' | 'earlyFeatures'>): FeaturePerson => ({
  isOwner: isOwner(u.telegramId),
  earlyTester: Boolean(u.earlyTester),
  earlyFeatures: Array.isArray(u.earlyFeatures) ? (u.earlyFeatures as string[]) : [],
});

/** Does this person have the feature (and what it needs, e.g. group chat needs groups)? */
export async function allowed(u: Pick<UserRow, 'telegramId' | 'earlyTester' | 'earlyFeatures'>, key: FeatureKey): Promise<boolean> {
  const flags = await featureFlags();
  const p = personOf(u);
  return [key, ...(NEEDS[key] ?? [])].every((k) => featureState(flags, p, k) !== 'off');
}

/** Every feature's state for this person — the app hides "off" and marks "early" with β. */
export async function featureMap(u: Pick<UserRow, 'telegramId' | 'earlyTester' | 'earlyFeatures'>): Promise<Record<FeatureKey, FeatureState>> {
  const flags = await featureFlags();
  const p = personOf(u);
  const out = {} as Record<FeatureKey, FeatureState>;
  for (const k of FEATURE_KEYS) out[k] = featureState(flags, p, k);
  for (const k of FEATURE_KEYS) if ((NEEDS[k] ?? []).some((n) => out[n] === 'off')) out[k] = 'off';
  return out;
}

/** A synchronous checker for loops (one read of the switches). */
export async function checker() {
  const flags = await featureFlags();
  return (u: Pick<UserRow, 'telegramId' | 'earlyTester' | 'earlyFeatures'>, key: FeatureKey) => {
    const p = personOf(u);
    return [key, ...(NEEDS[key] ?? [])].every((k) => featureState(flags, p, k) !== 'off');
  };
}

// ───────────────────────────── The owner's controls (Owner panel → Features) ─────────────────────────────

const key = (k: unknown) => v.oneOf(k, FEATURE_KEYS, 'feature');
const person = (u: typeof S.users.$inferSelect) => ({ id: u.id, tag: userTag(u.id), name: [u.firstName, u.lastName].filter(Boolean).join(' '), username: u.username });

export async function featuresOverview() {
  const flags = await featureFlags();
  const { db } = await getDb();
  const early = await db
    .select()
    .from(S.users)
    .where(sql`${S.users.earlyTester} = true or (${S.users.earlyFeatures} is not null and jsonb_array_length(${S.users.earlyFeatures}) > 0)`)
    .orderBy(desc(S.users.id));
  return {
    features: FEATURE_KEYS.map((k) => ({
      key: k,
      everyone: flags[k] !== false,
      people: early.filter((u) => Array.isArray(u.earlyFeatures) && (u.earlyFeatures as string[]).includes(k)).map(person),
    })),
    testers: early.filter((u) => u.earlyTester).map(person),
  };
}

export async function setEveryone(k: unknown, on: unknown) {
  const f = key(k);
  const flags = { ...(await featureFlags()) };
  if (v.bool(on, 'everyone')) delete flags[f];
  else flags[f] = false;
  await putSetting('features', flags);
  cache = { flags, at: Date.now() };
  return featuresOverview();
}

async function notify(u: typeof S.users.$inferSelect, k: MsgKey, vars: Record<string, string> = {}) {
  if (!u.botStarted || u.status !== 'active') return;
  await sendSafe(u.telegramId, msg(u.lang, k, vars), { reply_markup: await openAppKeyboard(u.lang) });
}

/** Give or take back one feature for one person. Getting it brings a short bot message ("you were chosen"). */
export async function setPersonFeature(k: unknown, userId: unknown, on: unknown) {
  const f = key(k);
  const give = v.bool(on, 'on');
  const { db } = await getDb();
  const [u] = await db.select().from(S.users).where(eq(S.users.id, v.id(userId, 'userId'))).limit(1);
  if (!u) throw notFound();
  const list = new Set(Array.isArray(u.earlyFeatures) ? (u.earlyFeatures as string[]) : []);
  const had = list.has(f);
  if (give) list.add(f);
  else list.delete(f);
  await db.update(S.users).set({ earlyFeatures: [...list] }).where(eq(S.users.id, u.id));
  const flags = await featureFlags();
  if (give && !had && flags[f] === false && !u.earlyTester) await notify(u, 'early_given', { feature: msg(u.lang, `feat_${f}` as MsgKey) });
  return featuresOverview();
}

/** Make someone a tester (every switched-off feature) or not. */
export async function setTester(userId: unknown, on: unknown) {
  const give = v.bool(on, 'on');
  const { db } = await getDb();
  const [u] = await db.select().from(S.users).where(eq(S.users.id, v.id(userId, 'userId'))).limit(1);
  if (!u) throw notFound();
  if (isOwner(u.telegramId)) throw bad('invalid', { field: 'userId' });
  await db.update(S.users).set({ earlyTester: give }).where(eq(S.users.id, u.id));
  if (give && !u.earlyTester) await notify(u, 'early_tester');
  return featuresOverview();
}
