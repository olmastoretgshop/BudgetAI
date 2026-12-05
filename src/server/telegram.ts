import { requireSetting } from './env';

/**
 * Telegram Bot API client. The token never appears in errors or logs.
 * Tests replace the transport with a fake Telegram (setTelegramTransport).
 */
export class TgError extends Error {
  constructor(
    public code: number,
    public description: string,
    public retryAfter?: number,
  ) {
    super(`Telegram ${code}: ${description}`);
  }
}

export type TgFile = { field: string; name: string; bytes: Buffer; mime: string };
export type Transport = (method: string, params: Record<string, unknown>, file?: TgFile) => Promise<unknown>;

let transport: Transport | null = null;

/** Tests only. */
export function setTelegramTransport(t: Transport | null) {
  transport = t;
}

async function realTransport(method: string, params: Record<string, unknown>, file?: TgFile): Promise<unknown> {
  const token = requireSetting('TELEGRAM_BOT_TOKEN');
  const url = `https://api.telegram.org/bot${token}/${method}`;
  let body: string | FormData;
  const headers: Record<string, string> = {};
  if (file) {
    const fd = new FormData();
    for (const [k, v] of Object.entries(params)) {
      if (v === undefined || v === null) continue;
      fd.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
    }
    fd.append(file.field, new Blob([new Uint8Array(file.bytes)], { type: file.mime }), file.name);
    body = fd;
  } else {
    body = JSON.stringify(params);
    headers['content-type'] = 'application/json';
  }
  let res: Response;
  try {
    res = await fetch(url, { method: 'POST', headers, body, signal: AbortSignal.timeout(20000) });
  } catch (err) {
    throw new TgError(0, 'network error' + (err instanceof Error ? `: ${err.name}` : ''));
  }
  let json: { ok: boolean; result?: unknown; error_code?: number; description?: string; parameters?: { retry_after?: number } };
  try {
    json = await res.json();
  } catch {
    throw new TgError(res.status, 'bad response');
  }
  if (!json.ok) throw new TgError(json.error_code ?? res.status, json.description ?? 'error', json.parameters?.retry_after);
  return json.result;
}

export async function tg<T = unknown>(method: string, params: Record<string, unknown> = {}, file?: TgFile): Promise<T> {
  const t = transport ?? realTransport;
  return (await t(method, params, file)) as T;
}

/** Downloads a file the bot can see (max 20 MB on the Bot API). */
export async function downloadTgFile(fileId: string): Promise<Buffer> {
  if (transport) return (await transport('__download', { file_id: fileId })) as Buffer;
  const f = await tg<{ file_path?: string }>('getFile', { file_id: fileId });
  if (!f.file_path) throw new TgError(400, 'file is not available');
  const token = requireSetting('TELEGRAM_BOT_TOKEN');
  let res: Response;
  try {
    res = await fetch(`https://api.telegram.org/file/bot${token}/${f.file_path}`, { signal: AbortSignal.timeout(30000) });
  } catch (err) {
    throw new TgError(0, 'network error' + (err instanceof Error ? `: ${err.name}` : ''));
  }
  if (!res.ok) throw new TgError(res.status, 'download failed');
  return Buffer.from(await res.arrayBuffer());
}

/** Sends a private message; never throws (people may have blocked the bot). Returns the message id or null. */
export async function sendSafe(chatId: number, text: string, extra: Record<string, unknown> = {}): Promise<number | null> {
  try {
    const m = await tg<{ message_id: number }>('sendMessage', { chat_id: chatId, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...extra });
    return m.message_id;
  } catch {
    return null;
  }
}

/**
 * Sends a photo (a URL Telegram downloads, or a file_id it already has) with an HTML caption; never throws.
 * Returns the message id and the photo's file_id (to reuse next time), or null.
 */
export async function sendPhotoSafe(chatId: number, photo: string, caption: string, extra: Record<string, unknown> = {}): Promise<{ messageId: number; fileId: string | null } | null> {
  try {
    const m = await tg<{ message_id: number; photo?: { file_id: string; width: number }[] }>('sendPhoto', { chat_id: chatId, photo, caption, parse_mode: 'HTML', ...extra });
    const sizes = m.photo ?? [];
    const biggest = sizes.reduce<{ file_id: string; width: number } | null>((a, b) => (!a || b.width > a.width ? b : a), null);
    return { messageId: m.message_id, fileId: biggest?.file_id ?? null };
  } catch {
    return null;
  }
}

/** Escapes text for Telegram HTML messages. */
export function esc(s: string | null | undefined): string {
  return (s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function botUsername(): string {
  return (process.env.TELEGRAM_BOT_USERNAME ?? '').trim().replace(/^@/, '');
}

export function ownerTelegramId(): number | null {
  const v = Number(process.env.OWNER_TELEGRAM_ID);
  return Number.isSafeInteger(v) && v > 0 ? v : null;
}

/** The site address: saved by "Connect bot", else Vercel's production address. */
export function siteUrlFromEnv(): string | null {
  const v = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  return v ? `https://${v}` : null;
}
