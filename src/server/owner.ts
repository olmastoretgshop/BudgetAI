import { count, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { getDb, rowsOf } from '@/db';
import { joinRequests, operations, users } from '@/db/schema';
import { LANGS } from '@/lib/brand';
import { putSetting } from './store';
import { settingsStatus } from './env';
import { BOT_PROFILE } from './messages';
import { webhookSecret } from './session';
import { tg, TgError } from './telegram';
import { displayName, siteUrl } from './users';

/**
 * The owner's panel: is the bot connected, join requests, the member list.
 * The owner sees names and how active people are — never anyone's money.
 */

/** Is everything working? (Values of secrets are never shown — only whether each one is set.) */
export async function ownerStatus() {
  const { db } = await getDb();
  const byStatus = rowsOf<{ status: string; n: number }>(await db.execute(sql`select status, count(*)::int as n from users group by status`));
  let bot: { username: string | null; webhookUrl: string | null; pending: number; lastError: string | null; ok: boolean; error?: string } = {
    username: null,
    webhookUrl: null,
    pending: 0,
    lastError: null,
    ok: false,
  };
  const site = await siteUrl();
  try {
    const me = await tg<{ username: string }>('getMe');
    const wh = await tg<{ url: string; pending_update_count: number; last_error_message?: string }>('getWebhookInfo');
    bot = {
      username: me.username,
      webhookUrl: wh.url || null,
      pending: wh.pending_update_count,
      lastError: wh.last_error_message ?? null,
      ok: Boolean(wh.url && site && wh.url === `${site}/api/telegram`),
    };
  } catch (err) {
    bot.error = err instanceof TgError ? err.description : 'unavailable';
  }
  return {
    settings: settingsStatus(),
    siteUrl: site,
    bot,
    people: Object.fromEntries(byStatus.map((r) => [r.status, Number(r.n)])),
  };
}

/**
 * "Connect bot": webhook (with secret), commands, name, descriptions in uz/ru/en, menu button.
 * The site address is taken from the address the owner is using right now (must be https).
 * Each step is reported separately; a failed cosmetic step (e.g. Telegram limits renaming) doesn't stop the rest.
 */
export async function connectBot(origin: string) {
  if (!origin.startsWith('https://')) throw new TgError(400, 'the site address must start with https://');
  const steps: { step: string; ok: boolean; error?: string }[] = [];
  const run = async (step: string, fn: () => Promise<unknown>) => {
    try {
      await fn();
      steps.push({ step, ok: true });
    } catch (err) {
      steps.push({ step, ok: false, error: err instanceof TgError ? err.description : err instanceof Error ? err.message : String(err) });
    }
  };
  await putSetting('app_url', origin);
  await run('webhook', () =>
    tg('setWebhook', {
      url: `${origin}/api/telegram`,
      secret_token: webhookSecret(),
      allowed_updates: ['message', 'callback_query'],
      max_connections: 20,
    }),
  );
  for (const lang of LANGS) {
    const p = BOT_PROFILE[lang];
    const code = lang === 'uz' ? undefined : lang;
    await run(`commands:${lang}`, () => tg('setMyCommands', { commands: p.commands, ...(code ? { language_code: code } : {}) }));
    if (lang === 'uz') await run('commands:uz-code', () => tg('setMyCommands', { commands: p.commands, language_code: 'uz' }));
    await run(`description:${lang}`, () => tg('setMyDescription', { description: p.description, ...(code ? { language_code: code } : {}) }));
    await run(`short:${lang}`, () => tg('setMyShortDescription', { short_description: p.short, ...(code ? { language_code: code } : {}) }));
    await run(`name:${lang}`, () => tg('setMyName', { name: p.name, ...(code ? { language_code: code } : {}) }));
  }
  await run('menu', () => tg('setChatMenuButton', { menu_button: { type: 'web_app', text: BOT_PROFILE.uz.menu, web_app: { url: origin } } }));
  const ok = steps.find((s) => s.step === 'webhook')?.ok ?? false;
  return { ok, steps };
}

/** Members for the owner: name, status, who invited whom, how many records (a count — never amounts). */
export async function peopleList() {
  const { db } = await getDb();
  const list = await db.select().from(users).orderBy(desc(users.createdAt)).limit(500);
  const counts = new Map(
    rowsOf<{ user_id: number; n: number }>(await db.execute(sql`select user_id, count(*)::int as n from operations where deleted_at is null group by user_id`)).map((r) => [
      Number(r.user_id),
      Number(r.n),
    ]),
  );
  const names = new Map(list.map((u) => [u.id, displayName(u)]));
  return list.map((u) => ({
    id: u.id,
    telegramId: u.telegramId,
    name: displayName(u),
    username: u.username,
    status: u.status,
    lang: u.lang,
    invitedBy: u.invitedBy,
    invitedByName: u.invitedBy ? (names.get(u.invitedBy) ?? null) : null,
    invited: list.filter((x) => x.invitedBy === u.id).length,
    activeFriend: Boolean(u.activeFriendAt),
    vip: u.vip,
    operations: counts.get(u.id) ?? 0,
    joinedAt: u.joinedAt?.toISOString() ?? null,
    lastSeenAt: u.lastSeenAt?.toISOString() ?? null,
    createdAt: u.createdAt.toISOString(),
  }));
}

export async function pendingRequests() {
  const { db } = await getDb();
  const reqs = await db.select().from(joinRequests).where(eq(joinRequests.status, 'pending')).orderBy(desc(joinRequests.id)).limit(100);
  if (!reqs.length) return [];
  const people = await db.select().from(users).where(inArray(users.id, reqs.map((r) => r.userId)));
  return reqs.map((r) => {
    const u = people.find((p) => p.id === r.userId);
    return { id: r.id, userId: r.userId, name: u ? displayName(u) : '—', username: u?.username ?? null, telegramId: u?.telegramId ?? null, note: r.note, createdAt: r.createdAt.toISOString() };
  });
}
