import { and, desc, eq, gte, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import * as S from '@/db/schema';
import { formatDateTime } from '@/lib/dates';
import type { Auth, UserRow } from './auth';
import { msg } from './messages';
import { bad, HttpError, notFound } from './router';
import { APP_VERSION } from './status';
import { userTag } from './store';
import { esc, ownerTelegramId, sendSafe, tg } from './telegram';
import { ownerLang } from './users';
import * as v from './validate';

/**
 * feedback to the owner.
 * - Sent from the app (About → Feedback, or "Feedback about this screen" in a screen's help) or the bot (/feedback).
 * - Saved, and sent to the owner's own chat with the bot with who sent it and from where: their name,
 *   @username and #u tag, the screen, the app version, the phone's platform and the language; a screenshot if attached.
 * - The owner answers by replying to that message in Telegram, or in the Owner panel → Feedback. The answer reaches the
 *   person in the bot, and they see it under About → My feedback.
 */

export const KINDS = ['idea', 'problem', 'praise', 'question', 'other'] as const;
export type FbKind = (typeof KINDS)[number];
const ICON: Record<FbKind, string> = { idea: '💡', problem: '🐞', praise: '❤️', question: '❓', other: '💬' };
const MAX_TEXT = 1500;
const PER_DAY = 10;
const MAX_IMAGE = 3_000_000;

type FbRow = typeof S.feedback.$inferSelect;

/** A picture sent with feedback, as a data URL (the app makes it a JPEG). */
function imageOf(raw: unknown): Buffer | null {
  if (raw === undefined || raw === null || raw === '') return null;
  if (typeof raw !== 'string') throw bad('invalid', { field: 'image' });
  const m = /^data:image\/(jpeg|png);base64,([A-Za-z0-9+/=]+)$/.exec(raw);
  if (!m) throw bad('invalid', { field: 'image' });
  const bytes = Buffer.from(m[2], 'base64');
  if (bytes.length > MAX_IMAGE) throw bad('too_large');
  const jpeg = bytes[0] === 0xff && bytes[1] === 0xd8;
  const png = bytes[0] === 0x89 && bytes[1] === 0x50;
  if (!jpeg && !png) throw bad('invalid', { field: 'image' });
  return bytes;
}

/** "tab:analytics" → "analytics (tab)"; a pushed screen keeps its name. */
export const screenName = (s: string | null) => (!s ? '—' : s.startsWith('tab:') ? `${s.slice(4)} (tab)` : s);

const short = (s: unknown, max: number) => (typeof s === 'string' && s.trim() ? s.trim().slice(0, max) : null);

/** Save and post one piece of feedback. */
export async function submitFeedback(
  user: UserRow,
  body: Record<string, unknown>,
  source: 'app' | 'bot' = 'app',
  imageBytes: Buffer | null = null,
): Promise<FbRow> {
  const kind = v.oneOf(body.kind ?? 'other', KINDS, 'kind');
  const text = v.reqStr(typeof body.text === 'string' ? body.text.trim() : body.text, 'text', MAX_TEXT);
  if (text.length < 2) throw bad('invalid', { field: 'text' });
  const image = imageBytes ?? imageOf(body.image);
  const { db } = await getDb();
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(S.feedback)
    .where(and(eq(S.feedback.userId, user.id), gte(S.feedback.createdAt, new Date(Date.now() - 86400000))));
  if (Number(n) >= PER_DAY) throw new HttpError(429, 'too_many');
  const [row] = await db
    .insert(S.feedback)
    .values({
      userId: user.id,
      kind,
      text,
      source,
      screen: short(body.screen, 60),
      appVersion: short(body.version, 20) ?? APP_VERSION,
      platform: short(body.platform, 20),
      tgVersion: short(body.tgVersion, 10),
      lang: user.lang,
      hasImage: Boolean(image),
    })
    .returning();
  await postToOwner(user, row, image);
  return row;
}

async function postToOwner(user: UserRow, f: FbRow, image: Buffer | null) {
  const lang = await ownerLang();
  const kind = f.kind as FbKind;
  const where =
    f.source === 'bot'
      ? msg(lang, 'own_fb_where_bot', { version: f.appVersion ?? APP_VERSION, lang: f.lang ?? '' })
      : msg(lang, 'own_fb_where_app', { screen: esc(screenName(f.screen)), version: esc(f.appVersion ?? APP_VERSION), platform: esc(f.platform ?? '—'), lang: f.lang ?? '' });
  // A photo caption holds at most 1024 characters: the text is shortened there (the full text is in the Owner panel → Feedback).
  const room = image ? 520 : MAX_TEXT;
  const body = f.text.length > room ? `${f.text.slice(0, room)}…` : f.text;
  const text = msg(lang, 'own_fb_post', {
    icon: ICON[kind],
    kind: msg(lang, `own_fb_k_${kind}`),
    name: esc([user.firstName, user.lastName].filter(Boolean).join(' ')),
    username: user.username ? ` (@${esc(user.username)})` : '',
    tag: userTag(user.id),
    text: esc(body),
    where,
    time: formatDateTime(f.createdAt),
    kindTag: kind,
  });
  // Straight to the owner's own chat with the bot; the owner answers with Telegram "Reply".
  const dev = ownerTelegramId();
  if (!dev) return;
  let sentId: number | null = null;
  try {
    const m = image
      ? await tg<{ message_id: number }>('sendPhoto', { chat_id: dev, caption: text, parse_mode: 'HTML' }, { field: 'photo', name: `feedback-${f.id}.jpg`, bytes: image, mime: 'image/jpeg' })
      : await tg<{ message_id: number }>('sendMessage', { chat_id: dev, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
    sentId = m.message_id;
  } catch {
    sentId = null;
  }
  if (sentId) {
    const { db } = await getDb();
    await db.update(S.feedback).set({ archiveMsg: { chat: dev, msg: sentId } }).where(eq(S.feedback.id, f.id));
  }
}

const view = (f: FbRow) => ({ id: f.id, kind: f.kind, text: f.text, source: f.source, screen: f.screen, status: f.status, reply: f.reply, repliedAt: f.repliedAt?.toISOString() ?? null, hasImage: f.hasImage, createdAt: f.createdAt.toISOString() });

/** The person's own feedback, newest first (About → My feedback). */
export async function myFeedback(userId: number) {
  const { db } = await getDb();
  const rows = await db.select().from(S.feedback).where(eq(S.feedback.userId, userId)).orderBy(desc(S.feedback.id)).limit(30);
  return rows.map(view);
}

/** Owner panel → Feedback: everyone's, with who and from where. */
export async function listFeedback(status: 'new' | 'all') {
  const { db } = await getDb();
  const rows = await db
    .select({ f: S.feedback, u: S.users })
    .from(S.feedback)
    .leftJoin(S.users, eq(S.users.id, S.feedback.userId))
    .where(status === 'new' ? eq(S.feedback.status, 'new') : undefined)
    .orderBy(desc(S.feedback.id))
    .limit(100);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(S.feedback).where(eq(S.feedback.status, 'new'));
  return {
    newCount: Number(n),
    items: rows.map(({ f, u }) => ({
      ...view(f),
      appVersion: f.appVersion,
      platform: f.platform,
      tgVersion: f.tgVersion,
      lang: f.lang,
      user: u ? { id: u.id, tag: userTag(u.id), name: [u.firstName, u.lastName].filter(Boolean).join(' '), username: u.username } : null,
    })),
  };
}

export async function setFeedbackStatus(id: number, status: 'new' | 'seen' | 'done') {
  const { db } = await getDb();
  const [r] = await db.update(S.feedback).set({ status }).where(eq(S.feedback.id, id)).returning();
  if (!r) throw notFound();
  return view(r);
}

/** The owner's answer: to the person in the bot, saved on the feedback (it's then "done"). */
export async function replyFeedback(auth: Auth | null, id: number, raw: unknown): Promise<{ sent: boolean; name: string }> {
  const text = v.reqStr(typeof raw === 'string' ? raw.trim() : raw, 'reply', 1500);
  const { db } = await getDb();
  const [f] = await db.select().from(S.feedback).where(eq(S.feedback.id, id)).limit(1);
  if (!f) throw notFound();
  const [u] = await db.select().from(S.users).where(eq(S.users.id, f.userId)).limit(1);
  void auth;
  await db.update(S.feedback).set({ reply: text, repliedAt: new Date(), status: 'done' }).where(eq(S.feedback.id, f.id));
  const name = u ? [u.firstName, u.lastName].filter(Boolean).join(' ') : '—';
  if (!u || !u.botStarted) return { sent: false, name };
  const quote = f.text.length > 200 ? `${f.text.slice(0, 200)}…` : f.text;
  const sent = await sendSafe(u.telegramId, msg(u.lang, 'fb_reply', { quote: esc(quote), reply: esc(text) }));
  return { sent: sent !== null, name };
}

/**
 * The owner replied (Telegram "Reply") to a feedback post in their own chat with the bot.
 * Returns true when it was a feedback post (the answer was handled).
 */
export async function replyFromTelegram(chatId: number, replyToMsg: number, text: string, threadId?: number): Promise<boolean> {
  const { db } = await getDb();
  const [f] = await db
    .select()
    .from(S.feedback)
    .where(and(sql`(${S.feedback.archiveMsg}->>'chat')::bigint = ${chatId}`, sql`(${S.feedback.archiveMsg}->>'msg')::bigint = ${replyToMsg}`))
    .limit(1);
  if (!f) return false;
  const r = await replyFeedback(null, f.id, text.slice(0, 1500));
  const lang = await ownerLang();
  await sendSafe(chatId, msg(lang, r.sent ? 'own_fb_replied' : 'own_fb_reply_failed', { name: esc(r.name) }), { reply_parameters: { message_id: replyToMsg, allow_sending_without_reply: true }, ...(threadId ? { message_thread_id: threadId } : {}) });
  return true;
}
