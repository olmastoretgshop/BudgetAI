import { and, desc, eq, gt, inArray, isNull, lt, lte, ne, or, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import * as S from '@/db/schema';
import { featuresOf } from '@/lib/circlePerms';
import { selfAuth, type Auth, type UserRow } from './auth';
import { access, activeMembers, need, needFeature, type MemberRow } from './circles';
import { msg } from './messages';
import { rateLimited } from './ratelimit';
import { bad, HttpError, notFound } from './router';
import { esc, sendSafe } from './telegram';
import { openAppKeyboard } from './users';
import * as v from './validate';

/**
 * Change 20: a chat in every family and friends group.
 * - Only members on Puldon write (names can't); the group's "send messages" right decides who may (on by default,
 *   children too); admins with "delete messages" (and the owner) remove anyone's message; everyone removes their own.
 * - The app asks for new messages every few seconds while the chat is open (no long-lived connections on the server).
 * - The bot nudges members who aren't reading: at most once per 10 minutes per group, until they open the chat.
 *   Answering that nudge in the bot (Telegram's "Reply") posts into the group chat.
 * - The owner can switch the chat off for the group (Group settings → features); each member can mute it.
 */

const MAX_LEN = 1000;
const PAGE = 50;
const NUDGE_MS = 10 * 60000;
const EDIT_MS = 24 * 3600000;

type MsgRow = typeof S.circleMessages.$inferSelect;

function shape(m: MsgRow, names: Map<number, string>, meId: number, byId: Map<number, MsgRow>) {
  const r = m.replyTo ? byId.get(m.replyTo) : undefined;
  return {
    id: m.id,
    memberId: m.memberId,
    name: names.get(m.memberId) ?? '—',
    text: m.deletedAt ? null : m.text,
    deleted: Boolean(m.deletedAt),
    edited: Boolean(m.editedAt),
    mine: m.memberId === meId,
    source: m.source,
    createdAt: m.createdAt.toISOString(),
    reply: r ? { id: r.id, name: names.get(r.memberId) ?? '—', text: r.deletedAt ? null : r.text.slice(0, 120) } : null,
  };
}

/** Messages: the latest page, or newer than `after` (polling), or older than `before` (scrolling up). */
export async function listMessages(auth: Auth, circleId: number, opts: { after?: number; before?: number } = {}) {
  const { circle, me } = await access(auth.userId, circleId);
  needFeature(circle, 'chat');
  const { db } = await getDb();
  const where = [eq(S.circleMessages.circleId, circle.id)];
  if (opts.after) where.push(gt(S.circleMessages.id, opts.after));
  if (opts.before) where.push(lt(S.circleMessages.id, opts.before));
  const rows = (await db.select().from(S.circleMessages).where(and(...where)).orderBy(desc(S.circleMessages.id)).limit(opts.after ? 200 : PAGE)).reverse();
  const replyIds = rows.map((r) => r.replyTo).filter((x): x is number => Boolean(x) && !rows.some((r) => r.id === x));
  const extra = replyIds.length ? await db.select().from(S.circleMessages).where(and(eq(S.circleMessages.circleId, circle.id), inArray(S.circleMessages.id, replyIds))) : [];
  const byId = new Map([...rows, ...extra].map((r) => [r.id, r]));
  const all = await db.select().from(S.circleMembers).where(eq(S.circleMembers.circleId, circle.id));
  const names = new Map(all.map((m) => [m.id, m.name]));
  return {
    messages: rows.map((r) => shape(r, names, me.id, byId)),
    readId: me.chatReadId,
    muted: me.chatMuted,
    canSend: Boolean(featuresOf(circle).chat) && canDo(circle, me, 'send_messages'),
    canDelete: canDo(circle, me, 'delete_messages'),
    more: !opts.after && rows.length === PAGE,
  };
}

function canDo(circle: typeof S.circles.$inferSelect, me: MemberRow, right: 'send_messages' | 'delete_messages') {
  try {
    need(circle, me, right);
    return true;
  } catch {
    return false;
  }
}

/** Write a message (from the app, or a reply to the bot's nudge). */
export async function sendMessage(auth: Auth, circleId: number, body: Record<string, unknown>, source: 'app' | 'bot' = 'app') {
  const { circle, me } = await access(auth.userId, circleId);
  needFeature(circle, 'chat');
  need(circle, me, 'send_messages');
  const text = v.reqStr(typeof body.text === 'string' ? body.text.trim() : body.text, 'text', MAX_LEN);
  if (rateLimited(`chat:${auth.userId}`, 20, 60000)) throw new HttpError(429, 'too_fast');
  const { db } = await getDb();
  let replyTo: number | null = null;
  if (body.replyTo !== undefined && body.replyTo !== null) {
    const [r] = await db.select({ id: S.circleMessages.id }).from(S.circleMessages).where(and(eq(S.circleMessages.id, v.id(body.replyTo, 'replyTo')), eq(S.circleMessages.circleId, circle.id))).limit(1);
    if (!r) throw bad('invalid', { field: 'replyTo' });
    replyTo = r.id;
  }
  const [m] = await db.insert(S.circleMessages).values({ circleId: circle.id, memberId: me.id, text, replyTo, source }).returning();
  // My own message counts as read.
  await db.update(S.circleMembers).set({ chatReadId: m.id, chatNotifiedAt: null }).where(eq(S.circleMembers.id, me.id));
  await nudge(circle, me, m);
  return { id: m.id };
}

/** Bot nudges: members who haven't read and weren't nudged in the last 10 minutes (and haven't muted the chat). */
async function nudge(circle: typeof S.circles.$inferSelect, author: MemberRow, m: MsgRow) {
  const { db } = await getDb();
  const since = new Date(Date.now() - NUDGE_MS);
  for (const mem of await activeMembers(circle.id)) {
    if (!mem.userId || mem.id === author.id || mem.chatMuted) continue;
    if (mem.chatNotifiedAt && mem.chatNotifiedAt > since) continue;
    // Claim the nudge first, so two messages at once never nudge twice.
    const claimed = await db
      .update(S.circleMembers)
      .set({ chatNotifiedAt: new Date() })
      .where(and(eq(S.circleMembers.id, mem.id), or(isNull(S.circleMembers.chatNotifiedAt), lte(S.circleMembers.chatNotifiedAt, since))))
      .returning({ id: S.circleMembers.id });
    if (!claimed.length) continue;
    const [u] = await db.select().from(S.users).where(eq(S.users.id, mem.userId)).limit(1);
    if (!u || u.status !== 'active' || !u.botStarted || !u.notifyGroups) continue;
    if (!(await (await import('./features')).allowed(u, 'group_chat'))) continue;
    const text = msg(u.lang, 'chat_new', { name: esc(author.name), group: esc(circle.name), text: esc(m.text.length > 200 ? `${m.text.slice(0, 200)}…` : m.text) });
    const sent = await sendSafe(u.telegramId, text, { reply_markup: await openAppKeyboard(u.lang, `gc_${circle.id}`) });
    // Remember which Telegram message this is, so a Telegram "Reply" to it lands in this group's chat (2 days).
    if (sent) await db.insert(S.botStates).values({ telegramId: u.telegramId, kind: 'chat', data: { circleId: circle.id, msg: sent } });
  }
}

/** Read up to here (opening the chat). Also clears the nudge, so the next new message nudges again. */
export async function markRead(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle, me } = await access(auth.userId, circleId);
  const upTo = v.id(body.id, 'id');
  const { db } = await getDb();
  const [last] = await db.select({ id: S.circleMessages.id }).from(S.circleMessages).where(eq(S.circleMessages.circleId, circle.id)).orderBy(desc(S.circleMessages.id)).limit(1);
  const id = Math.min(upTo, last?.id ?? 0);
  if (id > me.chatReadId) await db.update(S.circleMembers).set({ chatReadId: id, chatNotifiedAt: null }).where(eq(S.circleMembers.id, me.id));
  return { readId: Math.max(id, me.chatReadId) };
}

export async function setMuted(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { me } = await access(auth.userId, circleId);
  const muted = v.bool(body.muted, 'muted');
  const { db } = await getDb();
  await db.update(S.circleMembers).set({ chatMuted: muted }).where(eq(S.circleMembers.id, me.id));
  return { muted };
}

async function ownMessage(circleId: number, id: number) {
  const { db } = await getDb();
  const [m] = await db.select().from(S.circleMessages).where(and(eq(S.circleMessages.id, id), eq(S.circleMessages.circleId, circleId))).limit(1);
  if (!m || m.deletedAt) throw notFound();
  return m;
}

/** Edit my own message (within a day). */
export async function editMessage(auth: Auth, circleId: number, id: number, body: Record<string, unknown>) {
  const { circle, me } = await access(auth.userId, circleId);
  needFeature(circle, 'chat');
  const m = await ownMessage(circle.id, id);
  if (m.memberId !== me.id) throw new HttpError(403, 'not_yours');
  if (Date.now() - m.createdAt.getTime() > EDIT_MS) throw new HttpError(409, 'too_old');
  const text = v.reqStr(typeof body.text === 'string' ? body.text.trim() : body.text, 'text', MAX_LEN);
  const { db } = await getDb();
  await db.update(S.circleMessages).set({ text, editedAt: new Date() }).where(eq(S.circleMessages.id, m.id));
  return { id: m.id };
}

/** Delete: my own message, or anyone's with the "delete messages" right (owner, chosen admins). */
export async function deleteMessage(auth: Auth, circleId: number, id: number) {
  const { circle, me } = await access(auth.userId, circleId);
  const m = await ownMessage(circle.id, id);
  if (m.memberId !== me.id) need(circle, me, 'delete_messages');
  const { db } = await getDb();
  await db.update(S.circleMessages).set({ deletedAt: new Date(), deletedBy: me.id }).where(eq(S.circleMessages.id, m.id));
  return { deleted: true };
}

/** Unread messages per group, for the group list and the Chat tab's badge (others' messages, not deleted). */
export async function unreadCounts(userId: number): Promise<Map<number, number>> {
  const { db } = await getDb();
  const [u] = await db.select().from(S.users).where(eq(S.users.id, userId)).limit(1);
  if (!u || !(await (await import('./features')).allowed(u, 'group_chat'))) return new Map(); // chat hidden for this person
  const mine = await db
    .select()
    .from(S.circleMembers)
    .where(and(eq(S.circleMembers.userId, userId), isNull(S.circleMembers.leftAt)));
  const out = new Map<number, number>();
  for (const me of mine) {
    const [r] = await db
      .select({ n: sql<number>`count(*)::int` })
      .from(S.circleMessages)
      .where(and(eq(S.circleMessages.circleId, me.circleId), gt(S.circleMessages.id, me.chatReadId), ne(S.circleMessages.memberId, me.id), isNull(S.circleMessages.deletedAt)));
    out.set(me.circleId, Number(r?.n ?? 0));
  }
  return out;
}

/**
 * A Telegram "Reply" to the bot's chat nudge: posted into that group's chat as the person.
 * Returns false when the message wasn't a reply to a nudge (the bot handles it as usual then).
 */
export async function replyFromBot(user: UserRow, replyToTgMsg: number, text: string): Promise<boolean> {
  const { db } = await getDb();
  const [st] = await db
    .select()
    .from(S.botStates)
    .where(and(eq(S.botStates.telegramId, user.telegramId), eq(S.botStates.kind, 'chat'), sql`(${S.botStates.data}->>'msg')::bigint = ${replyToTgMsg}`))
    .limit(1);
  if (!st) return false;
  const circleId = Number((st.data as { circleId: number }).circleId);
  const self: Auth = selfAuth(user);
  try {
    await sendMessage(self, circleId, { text: text.slice(0, MAX_LEN) }, 'bot');
    await sendSafe(user.telegramId, msg(user.lang, 'chat_sent'));
  } catch {
    await sendSafe(user.telegramId, msg(user.lang, 'chat_not_sent'));
  }
  return true;
}
