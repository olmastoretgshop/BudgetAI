import { randomBytes } from 'node:crypto';
import { and, count, desc, eq, gte, isNull, lt, sql } from 'drizzle-orm';
import { getDb, type DB } from '@/db';
import { accounts, categories, joinRequests, operations, users } from '@/db/schema';
import type { Lang } from '@/lib/brand';
import { DEFAULT_CATEGORIES, defaultCategoryName } from '@/lib/categories';
import { formatDateTime } from '@/lib/dates';
import { ACTIVE_FRIEND_DAYS, ACTIVE_FRIEND_OPS, DEFAULT_INVITE_LIMIT, REWARD_LEVELS, rewardsFor } from '@/lib/rewards';
import { getSetting } from './store';
import { isOwner, type UserRow } from './auth';
import { asLang, msg } from './messages';
import { HttpError } from './router';
import { botUsername, esc, ownerTelegramId, sendSafe, siteUrlFromEnv, tg } from './telegram';
import type { TgUser } from './initdata';

export const displayName = (u: Pick<UserRow, 'firstName' | 'lastName'>) => [u.firstName, u.lastName].filter(Boolean).join(' ').trim() || '—';
const at = (u: Pick<UserRow, 'username'>) => (u.username ? ` @${u.username}` : '');

function newInviteCode(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  const bytes = randomBytes(10);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

export function langFromTelegram(code: string | undefined): Lang {
  const c = (code ?? '').toLowerCase().slice(0, 2);
  if (c === 'ru' || c === 'be' || c === 'uk' || c === 'kk') return 'ru';
  if (c === 'en') return 'en';
  return 'uz';
}


/**
 * Finds the person by Telegram id, creating them on first contact (app or bot).
 * Names are refreshed every time. The owner is always active.
 */
export async function upsertTelegramUser(t: TgUser, opts: { fromBot?: boolean } = {}): Promise<UserRow> {
  const { db } = await getDb();
  const [existing] = await db.select().from(users).where(eq(users.telegramId, t.id)).limit(1);
  const owner = isOwner(t.id);
  if (existing) {
    const patch: Partial<typeof users.$inferInsert> = {
      firstName: (t.first_name ?? existing.firstName).slice(0, 64),
      lastName: t.last_name?.slice(0, 64) ?? null,
      username: t.username?.slice(0, 64) ?? null,
    };
    if (opts.fromBot) patch.botStarted = true;
    if (owner && existing.status !== 'active') {
      patch.status = 'active';
      patch.joinedAt = existing.joinedAt ?? new Date();
    }
    const [u] = await db.update(users).set(patch).where(eq(users.id, existing.id)).returning();
    return u;
  }
  const lang = langFromTelegram(t.language_code);
  const [u] = await db
    .insert(users)
    .values({
      telegramId: t.id,
      firstName: (t.first_name ?? '').slice(0, 64),
      lastName: t.last_name?.slice(0, 64) ?? null,
      username: t.username?.slice(0, 64) ?? null,
      lang,
      inviteCode: newInviteCode(),
      status: owner ? 'active' : 'new',
      joinedAt: owner ? new Date() : null,
      botStarted: Boolean(opts.fromBot),
    })
    .onConflictDoNothing()
    .returning();
  if (u) return u;
  // Two first requests at the same moment: the other one created the row.
  const [again] = await db.select().from(users).where(eq(users.telegramId, t.id)).limit(1);
  return again;
}

/** Creates the default categories and a cash account (once, when someone first becomes active). */
export async function ensureDefaults(outer: DB, user: UserRow) {
  // One at a time per person (approval in the bot and the app's first load can happen together).
  await outer.transaction(async (tx) => {
    const db = tx as unknown as DB;
    await db.execute(sql`select pg_advisory_xact_lock(${700000000 + user.id})`);
    await createDefaults(db, user);
  });
}

async function createDefaults(db: DB, user: UserRow) {
  const [c] = await db.select({ n: count() }).from(categories).where(eq(categories.userId, user.id));
  if (Number(c.n) === 0) {
    const lang = asLang(user.lang);
    await db.insert(categories).values(
      DEFAULT_CATEGORIES.map((d, i) => ({ userId: user.id, kind: d.kind, key: d.key, name: defaultCategoryName(d, lang), icon: d.icon, color: d.color, sort: i })),
    );
  }
  const [a] = await db.select({ n: count() }).from(accounts).where(eq(accounts.userId, user.id));
  if (Number(a.n) === 0) {
    const name = { uz: 'Naqd pul', ru: 'Наличные', en: 'Cash' }[asLang(user.lang)];
    await db.insert(accounts).values({ userId: user.id, name, kind: 'cash', currency: user.mainCurrency, sort: 0 });
  }
}


export async function inviteStats(user: UserRow) {
  const { db } = await getDb();
  return inviteStatsWith(db, user);
}

/** Uses only the given connection (safe inside a transaction). */
async function inviteStatsWith(db: DB, user: UserRow) {
  // People who came through a family / friends group link count for rewards, but don't use up personal invites.
  const [used] = await db.select({ n: count() }).from(users).where(and(eq(users.invitedBy, user.id), sql`${users.joinedVia} is distinct from 'circle'`));
  const [active] = await db.select({ n: count() }).from(users).where(and(eq(users.invitedBy, user.id), sql`${users.activeFriendAt} is not null`));
  // The owner has every reward, like a VIP.
  const rewards = rewardsFor(Number(active.n), user.vip || isOwner(user.telegramId));
  const base = DEFAULT_INVITE_LIMIT;
  const limit = base + rewards.extraInvites;
  const usedN = Number(used.n);
  return {
    code: user.inviteCode,
    link: `https://t.me/${botUsername()}?start=inv_${user.inviteCode}`,
    limit,
    used: usedN,
    left: Math.max(0, limit - usedN),
    rewards,
  };
}

/**
 * The people this person brought in, and how close each is to counting as an "active friend":
 * records in their first 14 days (capped at 10). Only a count is shown — never what or how much.
 */
export async function invitedFriends(user: UserRow, now = new Date()) {
  const { db } = await getDb();
  const rows = await db
    .select({ id: users.id, firstName: users.firstName, lastName: users.lastName, joinedAt: users.joinedAt, activeFriendAt: users.activeFriendAt, status: users.status })
    .from(users)
    .where(and(eq(users.invitedBy, user.id), sql`${users.joinedAt} is not null`))
    .orderBy(desc(users.joinedAt))
    .limit(50);
  const out = [];
  for (const r of rows) {
    const windowEnd = new Date(r.joinedAt!.getTime() + ACTIVE_FRIEND_DAYS * 86400000);
    let records = ACTIVE_FRIEND_OPS;
    if (!r.activeFriendAt) {
      const [c] = await db
        .select({ n: count() })
        .from(operations)
        .where(and(eq(operations.userId, r.id), isNull(operations.deletedAt), gte(operations.createdAt, r.joinedAt!), lt(operations.createdAt, windowEnd)));
      records = Math.min(ACTIVE_FRIEND_OPS, Number(c.n));
    }
    const expired = !r.activeFriendAt && now.getTime() > windowEnd.getTime();
    out.push({
      name: [r.firstName, r.lastName ? `${r.lastName.slice(0, 1)}.` : ''].filter(Boolean).join(' ') || '—',
      joinedAt: r.joinedAt!.toISOString(),
      active: Boolean(r.activeFriendAt),
      records,
      needed: ACTIVE_FRIEND_OPS,
      daysLeft: r.activeFriendAt || expired ? null : Math.max(0, Math.ceil((windowEnd.getTime() - now.getTime()) / 86400000)),
      expired,
    });
  }
  return out;
}

/** Tells the inviter that someone joined with their link (by personal invite or through a group). */
export async function notifyInviterJoined(newUserId: number) {
  const { db } = await getDb();
  const [u] = await db.select().from(users).where(eq(users.id, newUserId)).limit(1);
  if (!u?.invitedBy) return;
  const [inviter] = await db.select().from(users).where(eq(users.id, u.invitedBy)).limit(1);
  if (!inviter || inviter.status !== 'active' || !inviter.botStarted) return;
  await sendSafe(inviter.telegramId, msg(inviter.lang, 'friend_joined', { name: esc(displayName(u)), ops: ACTIVE_FRIEND_OPS, days: ACTIVE_FRIEND_DAYS }), {
    reply_markup: await openAppKeyboard(inviter.lang, 'rewards'),
  });
}

export type RedeemResult = 'ok' | 'full' | 'bad' | 'already';

/** Uses an invite code. Returns 'ok' when the person is now active. */
export async function redeemInvite(user: UserRow, code: string): Promise<RedeemResult> {
  if (user.status === 'active') return 'already';
  if (user.status === 'blocked') return 'bad';
  const { db } = await getDb();
  const [inviter] = await db.select().from(users).where(eq(users.inviteCode, code.trim().toLowerCase())).limit(1);
  if (!inviter || inviter.id === user.id) return 'bad';
  if (inviter.status !== 'active' && !isOwner(inviter.telegramId)) return 'bad';
  // The limit check and the join happen under a lock on the inviter, so two people
  // can never both take the last invite.
  const result = await db.transaction(async (tx) => {
    const t = tx as unknown as DB;
    await t.execute(sql`select pg_advisory_xact_lock(${inviter.id})`);
    const stats = await inviteStatsWith(t, inviter);
    if (stats.left <= 0) return { r: 'full' as const };
    const [row] = await t
      .update(users)
      .set({ status: 'active', invitedBy: inviter.id, joinedAt: new Date() })
      .where(and(eq(users.id, user.id), sql`${users.status} in ('new','pending')`))
      .returning();
    return row ? { r: 'ok' as const, u: row } : { r: 'already' as const };
  });
  if (result.r !== 'ok') return result.r;
  const u = result.u;
  await ensureDefaults(db, u);
  // A pending request is no longer needed.
  const pending = await db.select().from(joinRequests).where(and(eq(joinRequests.userId, u.id), eq(joinRequests.status, 'pending')));
  for (const r of pending) await closeRequestMessages(r, 'approved');
  await db.update(joinRequests).set({ status: 'approved', decidedAt: new Date(), decidedBy: inviter.id }).where(and(eq(joinRequests.userId, u.id), eq(joinRequests.status, 'pending')));

  await notifyInviterJoined(u.id);
  return 'ok';
}

/** "Ask to join": saves the request and sends it to the owner (bot chat + 🙋 topic). */
export async function requestJoin(user: UserRow, note: string | null): Promise<'sent' | 'already' | 'declined_recently' | 'active'> {
  if (user.status === 'active') return 'active';
  if (user.status === 'blocked') throw new HttpError(403, 'blocked');
  const { db } = await getDb();
  const [last] = await db.select().from(joinRequests).where(eq(joinRequests.userId, user.id)).orderBy(desc(joinRequests.id)).limit(1);
  if (last?.status === 'pending') return 'already';
  if (last?.status === 'declined' && last.decidedAt && Date.now() - last.decidedAt.getTime() < 7 * 86400000) return 'declined_recently';

  const [req] = await db.insert(joinRequests).values({ userId: user.id, note }).returning();
  await db.update(users).set({ status: 'pending' }).where(eq(users.id, user.id));

  // The request goes to the owner's own bot chat, with Approve / Decline buttons.
  const owner = ownerTelegramId();
  if (owner) {
    const lang = await ownerLang();
    const keyboard = {
      inline_keyboard: [
        [
          { text: msg(lang, 'own_approve'), callback_data: `ja:${req.id}` },
          { text: msg(lang, 'own_decline'), callback_data: `jd:${req.id}` },
        ],
      ],
    };
    const m = await sendSafe(owner, requestText(lang, user, note), { reply_markup: keyboard });
    if (m) await db.update(joinRequests).set({ msgs: [{ chat: owner, msg: m }] }).where(eq(joinRequests.id, req.id));
  }
  return 'sent';
}

/** The owner's language (for the join requests sent to them). */
export async function ownerLang(): Promise<Lang> {
  const owner = ownerTelegramId();
  if (!owner) return 'uz';
  const { db } = await getDb();
  const [u] = await db.select({ lang: users.lang }).from(users).where(eq(users.telegramId, owner)).limit(1);
  return asLang(u?.lang);
}

function requestText(lang: Lang, u: UserRow, note: string | null) {
  return msg(lang, 'own_join_request', { name: esc(displayName(u)), username: esc(at(u)), note: note ? msg(lang, 'own_join_note', { note: esc(note) }) : '' });
}

/** After a decision, the request message in the owner's chat shows the result and loses its buttons. */
async function closeRequestMessages(r: typeof joinRequests.$inferSelect, result: 'approved' | 'declined') {
  const lang = await ownerLang();
  const { db } = await getDb();
  const [u] = await db.select().from(users).where(eq(users.id, r.userId)).limit(1);
  if (!u) return;
  const text = requestText(lang, u, r.note) + msg(lang, result === 'approved' ? 'own_decided_approved' : 'own_decided_declined', { time: formatDateTime(new Date()) });
  for (const m of (r.msgs as { chat: number; msg: number }[]) ?? []) {
    try {
      await tg('editMessageText', { chat_id: m.chat, message_id: m.msg, text, parse_mode: 'HTML' });
    } catch {
      /* message may be gone; nothing else to do */
    }
  }
}

/** Approve or decline a join request (owner only — from the app or the buttons in their bot chat). */
export async function decideJoin(requestId: number, approve: boolean, by: UserRow): Promise<'done' | 'already' | 'not_found'> {
  const { db } = await getDb();
  const [r] = await db
    .update(joinRequests)
    .set({ status: approve ? 'approved' : 'declined', decidedAt: new Date(), decidedBy: by.id })
    .where(and(eq(joinRequests.id, requestId), eq(joinRequests.status, 'pending')))
    .returning();
  if (!r) {
    const [exists] = await db.select({ id: joinRequests.id }).from(joinRequests).where(eq(joinRequests.id, requestId)).limit(1);
    return exists ? 'already' : 'not_found';
  }
  const [u] = await db
    .update(users)
    .set(approve ? { status: 'active', joinedAt: new Date() } : { status: 'new' })
    .where(and(eq(users.id, r.userId), sql`${users.status} in ('new','pending')`))
    .returning();
  await closeRequestMessages(r, approve ? 'approved' : 'declined');
  if (u) {
    if (approve) await ensureDefaults(db, u);
    await sendSafe(u.telegramId, msg(u.lang, approve ? 'approved' : 'declined'), approve ? { reply_markup: await openAppKeyboard(u.lang) } : {});
  }
  return 'done';
}

/** The owner blocks someone (or lets them back in). A blocked person can't open the app or use the bot. */
export async function setBlocked(target: UserRow, blocked: boolean) {
  if (isOwner(target.telegramId)) throw new HttpError(400, 'cannot_block_owner');
  const { db } = await getDb();
  const status = blocked ? 'blocked' : target.joinedAt ? 'active' : 'new';
  await db.update(users).set({ status }).where(eq(users.id, target.id));
  if (blocked) await sendSafe(target.telegramId, msg(target.lang, 'blocked'));
}

/** The owner makes someone VIP (or not): every reward and +15 invites. The person is told when they become VIP. */
export async function setVip(target: UserRow, vip: boolean) {
  if (target.vip === vip) return;
  const { db } = await getDb();
  await db.update(users).set({ vip, vipSince: vip ? new Date() : null }).where(eq(users.id, target.id));
  if (vip) await sendSafe(target.telegramId, msg(target.lang, 'vip_granted'));
}

/** The site address saved by "Connect bot" (or Vercel's production address). */
export async function siteUrl(): Promise<string | null> {
  const saved = await getSetting<string>('app_url');
  return saved ?? siteUrlFromEnv();
}

/**
 * "Open Puldon" button. In a private chat a web_app button opens the Mini App directly;
 * before the site address is known, a t.me link to the bot's main Mini App is used.
 */
export async function openAppKeyboard(lang: string | null | undefined, startParam?: string) {
  const site = await siteUrl();
  const text = msg(lang, 'open');
  if (site) {
    const url = startParam ? `${site}/?startapp=${encodeURIComponent(startParam)}` : site;
    return { inline_keyboard: [[{ text, web_app: { url } }]] };
  }
  return { inline_keyboard: [[{ text, url: `https://t.me/${botUsername()}?startapp${startParam ? '=' + encodeURIComponent(startParam) : ''}` }]] };
}

/**
 * After someone's operation is saved: an invited person becomes an "active friend" once they have
 * 10 operations within their first 14 days. The inviter is told; rewards update automatically.
 */
export async function checkActiveFriend(userId: number) {
  const { db } = await getDb();
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!u || !u.invitedBy || u.activeFriendAt || !u.joinedAt) return;
  const windowEnd = new Date(u.joinedAt.getTime() + ACTIVE_FRIEND_DAYS * 86400000);
  if (Date.now() > windowEnd.getTime() + 86400000) return;
  const [c] = await db
    .select({ n: count() })
    .from(operations)
    .where(and(eq(operations.userId, u.id), isNull(operations.deletedAt), gte(operations.createdAt, u.joinedAt), lt(operations.createdAt, windowEnd)));
  if (Number(c.n) < ACTIVE_FRIEND_OPS) return;
  const [marked] = await db.update(users).set({ activeFriendAt: new Date() }).where(and(eq(users.id, u.id), isNull(users.activeFriendAt))).returning();
  if (!marked) return;
  const [inviter] = await db.select().from(users).where(eq(users.id, u.invitedBy)).limit(1);
  if (!inviter) return;
  const stats = await inviteStats(inviter);
  const n = stats.rewards.activeFriends;
  let text = msg(inviter.lang, 'friend_active', { name: esc(displayName(u)), count: n });
  // Which reward just opened, said plainly; otherwise how many more until the next one.
  const level = REWARD_LEVELS.indexOf(n as (typeof REWARD_LEVELS)[number]);
  if (level >= 0 && !stats.rewards.vip) text += '\n\n' + msg(inviter.lang, `reward_unlocked_${level + 1}` as 'reward_unlocked_1');
  else if (stats.rewards.next) text += '\n' + msg(inviter.lang, 'reward_next', { left: stats.rewards.next.left });
  await sendSafe(inviter.telegramId, text, { reply_markup: await openAppKeyboard(inviter.lang, 'rewards') });
}
