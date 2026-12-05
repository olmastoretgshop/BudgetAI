import { and, desc, eq, gt, lt } from 'drizzle-orm';
import { getDb } from '@/db';
import { botStates, categories, gaps, tgUpdates, users } from '@/db/schema';
import { addDays, dayKey, startOfDay } from '@/lib/dates';
import { formatMoney, formatMinor, type Currency } from '@/lib/money';
import { parseOperation, type ParseOk } from '@/lib/parser';
import { getSetting, putSetting } from './store';
import { isOwner, selfAuth, type UserRow } from './auth';
import { asLang, msg } from './messages';
import { createOperation, deleteOperation, listAccounts, ownOperation } from './money';
import { answerRecurring } from './plan';
import { answerPayFirst, answerWeek, answerWish } from './budgeting';
import { answerLoanPaid } from './loans';
import { replyFromBot } from './chat';
import { allowed } from './features';
import { replyFromTelegram, submitFeedback } from './feedback';
import { converter } from './rates';
import { downloadTgFile, esc, sendPhotoSafe, sendSafe, tg, TgError } from './telegram';
import { importForUser, undoImport } from './importer';
import { markGap } from './friends';
import { deleteVote } from './circles';
import { HttpError } from './router';
import { decideJoin, openAppKeyboard, redeemInvite, siteUrl, upsertTelegramUser } from './users';

/**
 * The bot: everything Telegram sends to /api/telegram (the webhook, protected by its secret token).
 * Each update is handled once (update_id is remembered). If handling fails, the id is forgotten and the
 * webhook answers 500, so Telegram retries (the error is in the hosting logs).
 */
interface TgFrom {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
  is_bot?: boolean;
}
interface TgChat {
  id: number;
  type: string;
  title?: string;
  username?: string;
  is_forum?: boolean;
}
interface TgMessage {
  message_id: number;
  message_thread_id?: number;
  from?: TgFrom;
  chat: TgChat;
  text?: string;
  caption?: string;
  document?: { file_id: string; file_name?: string; file_size?: number };
  photo?: { file_id: string; file_size?: number; width: number; height: number }[];
  reply_to_message?: { message_id: number };
}
export interface TgUpdate {
  update_id: number;
  message?: TgMessage;
  callback_query?: { id: string; from: TgFrom; data?: string; message?: TgMessage };
}

export async function handleUpdate(update: TgUpdate) {
  const { db } = await getDb();
  if (typeof update.update_id !== 'number') return;
  const fresh = await db.insert(tgUpdates).values({ updateId: update.update_id }).onConflictDoNothing().returning();
  if (!fresh.length) return; // already handled
  try {
    if (update.message) await onMessage(update.message);
    else if (update.callback_query) await onCallback(update.callback_query);
  } catch (err) {
    await db.delete(tgUpdates).where(eq(tgUpdates.updateId, update.update_id));
    const message = err instanceof TgError ? err.description : err instanceof Error ? err.message : String(err);
    console.error('[bot] update failed:', message);
    throw err;
  }
}

export async function purgeOldUpdates() {
  const { db } = await getDb();
  await db.delete(tgUpdates).where(lt(tgUpdates.receivedAt, new Date(Date.now() - 3 * 86400000)));
  await db.delete(botStates).where(lt(botStates.createdAt, new Date(Date.now() - 2 * 86400000)));
}

// ───────────────────────────── Messages ─────────────────────────────

async function onMessage(m: TgMessage) {
  if (!m.from || m.from.is_bot) return;
  if (m.chat.type !== 'private') return; // the bot only talks in private chats

  // The very first time someone starts the bot (even if they opened the app before): the welcome picture.
  const firstStart = /^\/start(@\w+)?(\s|$)/i.test((m.text ?? '').trim()) && !(await hasStartedBot(m.from.id));
  const user = await upsertTelegramUser(m.from, { fromBot: true });
  const text = (m.text ?? '').trim();
  const [cmdRaw, ...args] = text.split(/\s+/);
  const cmd = cmdRaw.split('@')[0].toLowerCase();
  // Feedback the person is writing after /feedback (text, or a screenshot with a caption).
  if (user.status === 'active' && cmd !== '/start' && (await feedbackInProgress(user, m, cmd))) return;
  // The owner answering feedback that came to their own chat with the bot.
  if (m.reply_to_message && text && !text.startsWith('/') && isOwner(m.from.id)) {
    if (await replyFromTelegram(m.chat.id, m.reply_to_message.message_id, text)) return;
  }
  // A Telegram "Reply" to the bot's group-chat notice: it goes into that group's chat.
  if (m.reply_to_message && text && !text.startsWith('/') && user.status === 'active') {
    if (await replyFromBot(user, m.reply_to_message.message_id, text)) return;
  }
  if (m.document && user.status === 'active' && (await allowed(user, 'import'))) return onDocument(user, m.document);
  if (!text) return;

  if (cmd === '/start') return onStart(user, args[0] ?? '', firstStart);
  if (cmd === '/help') return void (await sendSafe(user.telegramId, msg(user.lang, 'help')));
  if (user.status === 'blocked') return void (await sendSafe(user.telegramId, msg(user.lang, 'blocked')));
  if (user.status !== 'active') {
    return void (await sendSafe(user.telegramId, msg(user.lang, user.status === 'pending' ? 'pending_short' : 'not_member'), { reply_markup: await openAppKeyboard(user.lang) }));
  }
  if (cmd === '/balance') return onBalance(user);
  if (cmd === '/feedback') return startFeedback(user, args.join(' '));
  if (text.startsWith('/')) return void (await sendSafe(user.telegramId, msg(user.lang, 'help')));
  return quickEntry(user, text);
}

// ───────────────────────────── /feedback ─────────────────────────────

const FB_KINDS = ['idea', 'problem', 'praise', 'question'] as const;

/** /feedback: with text right after it, sent at once; otherwise the bot asks what it's about, then for the text. */
async function startFeedback(user: UserRow, rest: string) {
  if (rest.trim()) return saveBotFeedback(user, 'other', rest.trim(), null);
  const rows = [FB_KINDS.slice(0, 2), FB_KINDS.slice(2)].map((pair) => pair.map((k) => ({ text: msg(user.lang, `fb_b_${k}`), callback_data: `fbk:${k}` })));
  await sendSafe(user.telegramId, msg(user.lang, 'fb_ask_kind'), { reply_markup: { inline_keyboard: rows } });
}

async function saveBotFeedback(user: UserRow, kind: string, text: string, image: Buffer | null) {
  try {
    await submitFeedback(user, { kind, text }, 'bot', image);
    await sendSafe(user.telegramId, msg(user.lang, 'fb_thanks'));
  } catch (err) {
    if (err instanceof HttpError && err.code === 'too_many') return void (await sendSafe(user.telegramId, msg(user.lang, 'fb_too_many')));
    throw err;
  }
}

/** The next message after choosing a kind (within 30 minutes) is the feedback. /cancel stops. */
async function feedbackInProgress(user: UserRow, m: TgMessage, cmd: string): Promise<boolean> {
  const { db } = await getDb();
  const [st] = await db
    .select()
    .from(botStates)
    .where(and(eq(botStates.telegramId, user.telegramId), eq(botStates.kind, 'fb'), gt(botStates.createdAt, new Date(Date.now() - 30 * 60000))))
    .orderBy(desc(botStates.id))
    .limit(1);
  if (!st) return false;
  if (cmd === '/cancel') {
    await db.delete(botStates).where(and(eq(botStates.telegramId, user.telegramId), eq(botStates.kind, 'fb')));
    await sendSafe(user.telegramId, msg(user.lang, 'fb_cancelled'));
    return true;
  }
  if (cmd.startsWith('/')) return false;
  const text = (m.text ?? m.caption ?? '').trim();
  let image: Buffer | null = null;
  if (m.photo?.length) {
    // The largest size Telegram offers that is under 3 MB.
    const pick = [...m.photo].sort((a, b) => b.width - a.width).find((p) => (p.file_size ?? 0) <= 3_000_000);
    if (pick) image = await downloadTgFile(pick.file_id).catch(() => null);
  }
  if (!text && !image) return false;
  await db.delete(botStates).where(and(eq(botStates.telegramId, user.telegramId), eq(botStates.kind, 'fb')));
  await saveBotFeedback(user, String((st.data as { kind?: string }).kind ?? 'other'), text || '📷', image);
  return true;
}

/** A file sent to the bot: the person's own Puldon export → import it (add, skip duplicates), with an Undo button. */
async function onDocument(user: UserRow, doc: NonNullable<TgMessage['document']>) {
  const lang = user.lang;
  const name = doc.file_name ?? '';
  if (!/\.json(\.gz)?$/i.test(name)) return void (await sendSafe(user.telegramId, msg(lang, 'import_unreadable')));
  if ((doc.file_size ?? 0) > 20 * 1024 * 1024) return void (await sendSafe(user.telegramId, msg(lang, 'import_too_big')));
  const self = selfAuth(user);
  try {
    const r = await importForUser(self, await downloadTgFile(doc.file_id), name);
    const c = r.counts;
    const plan = c.budgets + c.recurring + c.goals + c.debts + c.templates;
    const extra = c.accounts || c.categories || plan ? msg(lang, 'import_extra', { accounts: c.accounts, categories: c.categories, plan }) : '';
    const text = msg(lang, 'import_done', { ops: c.operations, skipped: c.skipped, extra });
    const added = c.operations + c.accounts + c.categories + plan > 0;
    await sendSafe(user.telegramId, text, added ? { reply_markup: { inline_keyboard: [[{ text: msg(lang, 'import_undo_btn'), callback_data: `iu:${r.id}` }]] } } : undefined);
  } catch (err) {
    if (err instanceof HttpError && (err.code === 'import_unreadable' || err.code === 'import_too_big')) return void (await sendSafe(user.telegramId, msg(lang, err.code)));
    throw err;
  }
}

async function hasStartedBot(telegramId: number) {
  const { db } = await getDb();
  const [u] = await db.select({ started: users.botStarted }).from(users).where(eq(users.telegramId, telegramId)).limit(1);
  return Boolean(u?.started);
}

/** Bump when the pictures in public/welcome change, so Telegram's cached copies are not reused. */
const WELCOME_VERSION = 1;

/**
 * The first answer as a picture in the person's language (public/welcome/welcome-uz|ru|en.png) with the
 * text as its caption. Telegram's file_id is saved after the first send, so later sends are instant.
 * No site address yet, or Telegram refuses the picture: the plain text message, as before.
 */
async function sendWelcome(user: UserRow, text: string, extra: Record<string, unknown>) {
  const lang = asLang(user.lang);
  const key = `welcome_photo:${WELCOME_VERSION}:${lang}`;
  const cached = await getSetting<string>(key);
  const site = await siteUrl();
  const photo = cached ?? (site ? `${site}/welcome/welcome-${lang}.png?v=${WELCOME_VERSION}` : null);
  if (photo && text.length <= 1024) {
    const sent = await sendPhotoSafe(user.telegramId, photo, text, extra);
    if (sent) {
      if (!cached && sent.fileId) await putSetting(key, sent.fileId);
      return;
    }
    if (cached) {
      // A saved file_id that stopped working: try the picture from the site once more.
      const again = site ? await sendPhotoSafe(user.telegramId, `${site}/welcome/welcome-${lang}.png?v=${WELCOME_VERSION}`, text, extra) : null;
      if (again) {
        if (again.fileId) await putSetting(key, again.fileId);
        return;
      }
    }
  }
  await sendSafe(user.telegramId, text, extra);
}

async function onStart(user: UserRow, param: string, firstStart = false) {
  const lang = user.lang;
  // The first answer of all carries the welcome picture; every later one is plain text.
  const reply = async (text: string, extra: Record<string, unknown> = {}) => {
    if (firstStart) return sendWelcome(user, text, extra);
    await sendSafe(user.telegramId, text, extra);
  };
  if (param.startsWith('inv_')) {
    const r = await redeemInvite(user, param.slice(4));
    if (r === 'ok') {
      const { db } = await getDb();
      const [me] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
      const [inviter] = me?.invitedBy ? await db.select().from(users).where(eq(users.id, me.invitedBy)).limit(1) : [];
      return void (await reply(msg(lang, 'start_invite_ok', { inviter: esc(inviter ? [inviter.firstName, inviter.lastName].filter(Boolean).join(' ') : '') }), { reply_markup: await openAppKeyboard(lang) }));
    }
    if (r === 'full' || r === 'bad') {
      return void (await reply(msg(lang, r === 'full' ? 'start_invite_full' : 'start_invite_bad'), { reply_markup: await openAppKeyboard(lang) }));
    }
  }
  const name = esc(user.firstName || user.username || '');
  if (user.status === 'active') return void (await reply(msg(lang, 'start_active', { name }), { reply_markup: await openAppKeyboard(lang) }));
  if (user.status === 'pending') return void (await reply(msg(lang, 'pending')));
  if (user.status === 'blocked') return void (await reply(msg(lang, 'blocked')));
  await reply(msg(lang, 'start_new', { name }), { reply_markup: await openAppKeyboard(lang) });
}

async function onBalance(user: UserRow) {
  const accts = (await listAccounts(user.id)).filter((a) => !a.archived);
  const lang = asLang(user.lang);
  if (!accts.length) return void (await sendSafe(user.telegramId, msg(lang, 'balance_empty')));
  const { convert, day } = await converter(user);
  const main = user.mainCurrency as Currency;
  let total = 0;
  const lines = accts.map((a) => {
    total += convert(a.balanceMinor, a.currency as Currency, main) ?? 0;
    return `• ${esc(a.name)}: <b>${esc(formatMoney(a.balanceMinor, a.currency as Currency, lang))}</b>`;
  });
  const date = day ? day.split('-').reverse().join('.') : '—';
  const multi = new Set(accts.map((a) => a.currency)).size > 1 || accts.some((a) => a.currency !== main);
  const footer = multi ? '\n\n' + msg(lang, 'balance_total', { total: esc(formatMoney(total, main, lang)), date }) : '';
  await sendSafe(user.telegramId, `${msg(lang, 'balance_title')}\n\n${lines.join('\n')}${footer}`);
}

// ───────────────────────────── Quick entry: "кофе 25к" ─────────────────────────────

async function quickEntry(user: UserRow, text: string) {
  const lang = user.lang;
  const accts = (await listAccounts(user.id)).filter((a) => !a.archived);
  if (!accts.length) return void (await sendSafe(user.telegramId, msg(lang, 'no_account')));
  const parsed = parseOperation(text.slice(0, 300), { defaultCurrency: user.mainCurrency as Currency, accountNames: accts.map((a) => a.name) });
  if (!parsed.ok) {
    if (parsed.error === 'ambiguous' && parsed.candidates?.length) {
      const { db } = await getDb();
      const [st] = await db.insert(botStates).values({ telegramId: user.telegramId, kind: 'amb', data: { text, candidates: parsed.candidates.slice(0, 4) } }).returning();
      const buttons = parsed.candidates.slice(0, 4).map((c, i) => ({ text: formatMinor(c, user.mainCurrency as Currency), callback_data: `qa:${st.id}:${i}` }));
      return void (await sendSafe(user.telegramId, msg(lang, 'which_amount'), { reply_markup: { inline_keyboard: [buttons] } }));
    }
    const key = parsed.error === 'unknown_currency' ? 'unknown_currency' : parsed.error === 'zero' ? 'zero' : parsed.error === 'too_large' ? 'too_large' : 'no_amount';
    return void (await sendSafe(user.telegramId, msg(lang, key, { c: esc(parsed.unknownCurrency ?? '') })));
  }
  await saveParsed(user, parsed, null);
}

async function saveParsed(user: UserRow, p: ParseOk, editMessage: { chat: number; msg: number } | null) {
  const lang = asLang(user.lang);
  const accts = (await listAccounts(user.id)).filter((a) => !a.archived);
  const { db } = await getDb();
  let account = p.accountName ? accts.find((a) => a.name === p.accountName) : undefined;
  if (!account && p.currencyExplicit) account = accts.find((a) => a.currency === p.currency);
  if (!account && !p.currencyExplicit) account = accts.find((a) => a.currency === user.mainCurrency) ?? accts[0];
  if (!account) {
    const t = msg(lang, 'no_account_currency', { c: p.currency });
    return editMessage ? void (await tg('editMessageText', { chat_id: editMessage.chat, message_id: editMessage.msg, text: t, parse_mode: 'HTML' }).catch(() => null)) : void (await sendSafe(user.telegramId, t));
  }
  const incomeKeys = new Set(['salary', 'freelance', 'business', 'bonus', 'gift_income', 'refund', 'investment', 'other_income']);
  const type: 'expense' | 'income' = p.type ?? (p.categoryKey && incomeKeys.has(p.categoryKey) ? 'income' : 'expense');
  let key = p.categoryKey;
  if (key === 'gifts' && type === 'income') key = 'gift_income';
  if (key === 'gift_income' && type === 'expense') key = 'gifts';
  const cats = await db.select().from(categories).where(and(eq(categories.userId, user.id), eq(categories.kind, type)));
  const cat = (key ? cats.find((c) => c.key === key && !c.hidden) : undefined) ?? cats.find((c) => c.key === (type === 'income' ? 'other_income' : 'other_expense')) ?? null;
  const occurredAt = p.dayOffset < 0 ? new Date(addDays(startOfDay(new Date()), p.dayOffset).getTime() + 12 * 3600000) : new Date();

  const op = await createOperation(
    user.id,
    { type, amountMinor: p.amountMinor, accountId: account.id, categoryId: cat?.id ?? null, note: p.description, occurredAt: occurredAt.toISOString() },
    { source: 'bot' },
  );
  const datePart = p.dayOffset < 0 ? ` · ${dayKey(occurredAt).split('-').reverse().join('.')}` : '';
  const text = msg(lang, type === 'income' ? 'saved_income' : 'saved', {
    amount: esc(formatMoney(op.amountMinor, account.currency as Currency, lang)),
    category: esc(cat?.name ?? '—'),
    account: esc(account.name) + datePart,
    note: p.description ? `\n${esc(p.description)}` : '',
  });
  const keyboard = { inline_keyboard: [[{ text: msg(lang, 'undo'), callback_data: `qu:${op.id}` }]] };
  if (editMessage) await tg('editMessageText', { chat_id: editMessage.chat, message_id: editMessage.msg, text, parse_mode: 'HTML', reply_markup: keyboard }).catch(() => null);
  else await sendSafe(user.telegramId, text, { reply_markup: keyboard });
}

// ───────────────────────────── Buttons ─────────────────────────────

async function onCallback(q: NonNullable<TgUpdate['callback_query']>) {
  const data = q.data ?? '';
  const answer = (text?: string) => tg('answerCallbackQuery', { callback_query_id: q.id, ...(text ? { text } : {}) }).catch(() => null);
  const chatMsg = q.message ? { chat: q.message.chat.id, msg: q.message.message_id } : null;
  const { db } = await getDb();

  // Join requests: only the owner may decide (with the buttons in their bot chat).
  const join = /^j([ad]):(\d+)$/.exec(data);
  if (join) {
    if (!isOwner(q.from.id)) return void (await answer('⛔'));
    const [owner] = await db.select().from(users).where(eq(users.telegramId, q.from.id)).limit(1);
    const by = owner ?? (await upsertTelegramUser(q.from));
    const r = await decideJoin(Number(join[2]), join[1] === 'a', by);
    return void (await answer(r === 'done' ? '✓' : r === 'already' ? '…' : '?'));
  }

  const user = (await db.select().from(users).where(eq(users.telegramId, q.from.id)).limit(1))[0];
  if (!user || (user.status !== 'active' && !isOwner(user.telegramId))) return void (await answer('⛔'));
  const lang = user.lang;
  // Change 21: a button of a feature this person no longer has does nothing.
  const featureOfButton = /^pf:/.test(data) ? 'methods' : /^w[bsw]:|^wk:/.test(data) ? 'tools' : /^lp:/.test(data) ? 'loans' : /^(gp|cd):/.test(data) ? 'together' : null;
  if (featureOfButton && !(await allowed(user, featureOfButton))) return void (await answer('⛔'));

  const fbk = /^fbk:(idea|problem|praise|question)$/.exec(data);
  if (fbk) {
    await db.delete(botStates).where(and(eq(botStates.telegramId, user.telegramId), eq(botStates.kind, 'fb')));
    await db.insert(botStates).values({ telegramId: user.telegramId, kind: 'fb', data: { kind: fbk[1] } });
    if (chatMsg) await tg('editMessageReplyMarkup', { chat_id: chatMsg.chat, message_id: chatMsg.msg, reply_markup: { inline_keyboard: [] } }).catch(() => null);
    await sendSafe(user.telegramId, msg(lang, 'fb_ask_text'));
    return void (await answer());
  }

  const delVote = /^cd:(\d+):([ar])$/.exec(data);
  if (delVote) {
    try {
      await deleteVote(selfAuth(user), Number(delVote[1]), delVote[2] === 'a' ? 'approve' : 'reject');
      if (chatMsg) await tg('editMessageReplyMarkup', { chat_id: chatMsg.chat, message_id: chatMsg.msg, reply_markup: { inline_keyboard: [] } }).catch(() => null);
      return void (await answer(msg(lang, 'grp_delete_voted')));
    } catch {
      return void (await answer('⛔'));
    }
  }

  const gapPay = /^gp:(\d+):(\d+)$/.exec(data);
  if (gapPay) {
    try {
      const { db: d2 } = await getDb();
      const [g] = await d2.select().from(gaps).where(eq(gaps.id, Number(gapPay[1]))).limit(1);
      if (!g) return void (await answer('?'));
      await markGap(selfAuth(user), g.circleId, g.id, { round: Number(gapPay[2]) }, true);
      if (chatMsg) await tg('editMessageReplyMarkup', { chat_id: chatMsg.chat, message_id: chatMsg.msg, reply_markup: { inline_keyboard: [] } }).catch(() => null);
      return void (await answer(msg(lang, 'gap_marked')));
    } catch {
      return void (await answer('⛔'));
    }
  }

  const undoImp = /^iu:(\d+)$/.exec(data);
  if (undoImp) {
    try {
      await undoImport(selfAuth(user), Number(undoImp[1]));
      if (chatMsg) await tg('editMessageText', { chat_id: chatMsg.chat, message_id: chatMsg.msg, text: msg(lang, 'import_undone') }).catch(() => null);
    } catch {
      /* already undone */
    }
    return void (await answer());
  }

  const undo = /^qu:(\d+)$/.exec(data);
  if (undo) {
    try {
      const op = await ownOperation(user.id, Number(undo[1]));
      await deleteOperation(selfAuth(user), op.id);
      if (chatMsg) await tg('editMessageText', { chat_id: chatMsg.chat, message_id: chatMsg.msg, text: msg(lang, 'undone') }).catch(() => null);
    } catch {
      /* already undone */
    }
    return void (await answer());
  }

  const amb = /^qa:(\d+):(\d)$/.exec(data);
  if (amb) {
    // Delete-and-return in one step: a double press can't save twice.
    const [st] = await db.delete(botStates).where(and(eq(botStates.id, Number(amb[1])), eq(botStates.telegramId, user.telegramId))).returning();
    if (!st) return void (await answer('…'));
    const { text, candidates } = st.data as { text: string; candidates: number[] };
    const chosen = candidates[Number(amb[2])];
    const accts = (await listAccounts(user.id)).filter((a) => !a.archived);
    const parsed = parseOperation(text, { defaultCurrency: user.mainCurrency as Currency, accountNames: accts.map((a) => a.name) });
    // Re-parse for currency/category/description; the person chose the amount.
    const base: ParseOk = parsed.ok
      ? parsed
      : { ok: true, amountMinor: chosen, currency: user.mainCurrency as Currency, currencyExplicit: false, type: null, categoryKey: null, description: text.replace(/[\d.,\s]+/g, ' ').trim() || null, dayOffset: 0, accountName: null };
    await saveParsed(user, { ...base, amountMinor: chosen }, chatMsg);
    return void (await answer());
  }

  // Stage H: pay yourself first, the wish list and the 52-week challenge answer in the same message.
  const replyInPlace = async (text: string) => {
    if (chatMsg) {
      const original = q.message?.text ?? '';
      await tg('editMessageText', { chat_id: chatMsg.chat, message_id: chatMsg.msg, text: `${esc(original)}\n\n${text}`, parse_mode: 'HTML' }).catch(() => null);
    }
    return void (await answer());
  };
  const pf = /^pf:([yn]):(\d+)$/.exec(data);
  if (pf) return replyInPlace(await answerPayFirst(user, Number(pf[2]), pf[1] === 'y'));
  const wish = /^w([bsw]):(\d+)$/.exec(data);
  if (wish) return replyInPlace(await answerWish(user, Number(wish[2]), wish[1] === 'b' ? 'buy' : wish[1] === 's' ? 'skip' : 'wait'));
  const lp = /^lp:(\d+):(\d+)$/.exec(data);
  if (lp) return replyInPlace(await answerLoanPaid(user, Number(lp[1]), Number(lp[2])));
  const wk = /^wk:(\d+):(\d+)$/.exec(data);
  if (wk) return replyInPlace(await answerWeek(user, Number(wk[1]), Number(wk[2])));

  const rec = /^r([cs]):(\d+):(\d{4}-\d{2}-\d{2})$/.exec(data);
  if (rec) {
    const r = await answerRecurring(user, Number(rec[2]), rec[3], rec[1] === 'c');
    if (chatMsg && (r === 'recorded' || r === 'skipped')) {
      const original = q.message?.text ?? '';
      await tg('editMessageText', { chat_id: chatMsg.chat, message_id: chatMsg.msg, text: `${esc(original)}\n\n${msg(lang, r)}`, parse_mode: 'HTML' }).catch(() => null);
    }
    return void (await answer());
  }
  await answer();
}

/** Used by tests and System to check the bot without Telegram. */
export const _internal = { quickEntry, onStart };
