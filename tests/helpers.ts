/**
 * Test harness: an in-memory database and a fake Telegram that records every call.
 * Nothing here ever touches a real database or the real Telegram.
 */
export const BOT_TOKEN = '1234567890:' + 'T'.repeat(35);
export const OWNER_TG = 1000;

process.env.PGLITE_DIR = 'memory';
// TEST_DATABASE_URL (optional): run the same tests against a real, empty, throwaway Postgres.
if (process.env.TEST_DATABASE_URL) process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
else delete process.env.DATABASE_URL;
delete process.env.VERCEL;
process.env.TELEGRAM_BOT_TOKEN = BOT_TOKEN;
process.env.TELEGRAM_BOT_USERNAME = 'test_money_bot';
process.env.OWNER_TELEGRAM_ID = String(OWNER_TG);
process.env.SESSION_SECRET = 's'.repeat(64);
process.env.CRON_SECRET = 'c'.repeat(64);

const { handle } = await import('../src/server/api');
const { setTelegramTransport } = await import('../src/server/telegram');
const { signInitData } = await import('../src/server/initdata');
const { setRatesFetcher, setGlobalRatesFetcher } = await import('../src/server/rates');
const { webhookSecret } = await import('../src/server/session');
const { resetRateLimitsForTests } = await import('../src/server/ratelimit');

export interface Call {
  method: string;
  params: Record<string, unknown>;
  file?: { name: string; bytes: Buffer };
}

export const tgCalls: Call[] = [];
const files = new Map<string, Buffer>();
/** Puts a file "in Telegram" so the bot can download it (tests of forwarding a file to the bot). */
export function putTgFile(id: string, bytes: Buffer) {
  files.set(id, bytes);
}
let nextId = 100;
export const fakeTg = { failSendDocument: false, failSendPhoto: false, failAll: false };

setTelegramTransport(async (method, params, file) => {
  if (method === '__download') {
    const b = files.get(String(params.file_id));
    if (!b) throw new Error('no such file');
    return b;
  }
  tgCalls.push({ method, params, file: file ? { name: file.name, bytes: file.bytes } : undefined });
  const { TgError } = await import('../src/server/telegram');
  if (fakeTg.failAll) throw new TgError(500, 'Internal Server Error');
  switch (method) {
    case 'getMe':
      return { id: 999, is_bot: true, username: 'test_money_bot' };
    case 'getChat':
      return { id: params.chat_id, type: 'supergroup', title: 'Puldon · Archive', is_forum: true };
    case 'getChatMember':
      return { status: 'administrator', can_manage_topics: true, can_delete_messages: true, can_pin_messages: true };
    case 'createForumTopic':
      return { message_thread_id: nextId++, name: params.name };
    case 'sendMessage':
      return { message_id: nextId++ };
    case 'sendPhoto': {
      if (fakeTg.failSendPhoto) throw new TgError(400, 'Bad Request: wrong file identifier/HTTP URL specified');
      const id = nextId++;
      return { message_id: id, photo: [{ file_id: 'PHs' + id, width: 320 }, { file_id: 'PHb' + id, width: 1280 }] };
    }
    case 'sendDocument': {
      if (fakeTg.failSendDocument) throw new TgError(400, 'Bad Request: chat not found');
      const fileId = 'FILE' + nextId;
      if (file) files.set(fileId, file.bytes);
      return { message_id: nextId++, document: { file_id: fileId } };
    }
    case 'getWebhookInfo':
      return { url: '', pending_update_count: 0 };
    default:
      return true;
  }
});

// The global feed, offline: 1 USD = 12 900 so'm, 0.9 EUR, 80 RUB.
setGlobalRatesFetcher(async () => ({ result: 'success', time_last_update_unix: Date.parse('2026-11-15T00:00:00Z') / 1000, rates: { UZS: 12900, EUR: 0.9, RUB: 80 } }));
setRatesFetcher(async () => [
  { Ccy: 'USD', Rate: '12800.00', Nominal: '1', Date: '15.11.2026' },
  { Ccy: 'EUR', Rate: '13900.50', Nominal: '1', Date: '15.11.2026' },
  { Ccy: 'RUB', Rate: '158.20', Nominal: '1', Date: '15.11.2026' },
]);

export function callsOf(method: string) {
  return tgCalls.filter((c) => c.method === method);
}

export function resetCalls() {
  tgCalls.length = 0;
  resetRateLimitsForTests();
}

export async function api(method: string, path: string, token?: string | null, body?: unknown, headers: Record<string, string> = {}) {
  const url = 'http://localhost/api' + path;
  const res = await handle(
    new Request(url, {
      method,
      headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    }),
    new URL(url).pathname.replace(/^\/api\//, '').split('/').filter(Boolean),
  );
  const json = await res.json();
  return { status: res.status, body: json as Record<string, any> };
}

export async function login(tgId: number, opts: { first?: string; lang?: string; startParam?: string } = {}) {
  const initData = signInitData({ id: tgId, first_name: opts.first ?? `User${tgId}`, language_code: opts.lang ?? 'ru' }, BOT_TOKEN, { startParam: opts.startParam });
  const r = await api('POST', '/auth/telegram', null, { initData });
  if (r.status !== 200) throw new Error('login failed: ' + JSON.stringify(r.body));
  return { token: r.body.token as string, me: r.body.me, invite: r.body.invite };
}

let updateId = 1;
export async function botUpdate(update: Record<string, unknown>, secret = webhookSecret()) {
  return api('POST', '/telegram', null, { update_id: updateId++, ...update }, { 'x-telegram-bot-api-secret-token': secret });
}

export function privateMessage(tgId: number, text: string, first = `User${tgId}`) {
  return { message: { message_id: updateId, from: { id: tgId, first_name: first, language_code: 'ru' }, chat: { id: tgId, type: 'private' }, text } };
}

export function callback(tgId: number, data: string, chatId = tgId, messageId = 1) {
  return { callback_query: { id: 'cb' + updateId, from: { id: tgId, first_name: 'X' }, data, message: { message_id: messageId, chat: { id: chatId, type: 'private' }, text: 'old' } } };
}

export const cronAuth = { authorization: 'Bearer ' + 'c'.repeat(64) };
