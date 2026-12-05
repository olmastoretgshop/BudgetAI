import { createHmac } from 'node:crypto';
import { sameSecret } from './secret';

/**
 * Checks Telegram's signed launch data (initData) — the ONLY proof of who opened the Mini App.
 * Telegram docs, "Validating data received via the Mini App":
 *   data_check_string = every field except "hash", as "key=value", sorted by key, joined by "\n"
 *   secret_key        = HMAC_SHA256(key = "WebAppData", data = bot token)
 *   valid             = hex(HMAC_SHA256(key = secret_key, data = data_check_string)) == hash
 * Keys are sorted by plain code-unit order (not localeCompare, which differs between systems).
 */
export interface TgUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}

export interface InitData {
  user: TgUser;
  authDate: number;
  startParam: string | null;
}

export type InitDataError = 'missing' | 'no_hash' | 'bad_hash' | 'expired' | 'no_user';

export const INIT_DATA_MAX_AGE_SECONDS = 24 * 60 * 60;

export function checkInitData(raw: string, botToken: string, nowSeconds = Math.floor(Date.now() / 1000)): InitData | InitDataError {
  if (!raw || typeof raw !== 'string') return 'missing';
  const params = new URLSearchParams(raw);
  const hash = params.get('hash');
  if (!hash) return 'no_hash';
  const pairs: string[] = [];
  for (const [k, v] of params) if (k !== 'hash') pairs.push(`${k}=${v}`);
  pairs.sort((a, b) => {
    const ka = a.slice(0, a.indexOf('='));
    const kb = b.slice(0, b.indexOf('='));
    return ka < kb ? -1 : ka > kb ? 1 : 0;
  });
  const secretKey = createHmac('sha256', 'WebAppData').update(botToken).digest();
  const expected = createHmac('sha256', secretKey).update(pairs.join('\n')).digest('hex');
  if (!sameSecret(hash.toLowerCase(), expected)) return 'bad_hash';

  const authDate = Number(params.get('auth_date'));
  if (!Number.isFinite(authDate) || nowSeconds - authDate > INIT_DATA_MAX_AGE_SECONDS || authDate - nowSeconds > 300) return 'expired';

  let user: TgUser;
  try {
    user = JSON.parse(params.get('user') ?? '');
  } catch {
    return 'no_user';
  }
  if (!user || typeof user.id !== 'number') return 'no_user';
  return { user, authDate, startParam: params.get('start_param') };
}

/** Builds a correctly signed initData string (tests and local checks only). */
export function signInitData(user: TgUser, botToken: string, opts: { authDate?: number; startParam?: string } = {}): string {
  const params = new URLSearchParams();
  params.set('auth_date', String(opts.authDate ?? Math.floor(Date.now() / 1000)));
  params.set('query_id', 'AAH' + Math.random().toString(36).slice(2, 12));
  params.set('user', JSON.stringify(user));
  if (opts.startParam) params.set('start_param', opts.startParam);
  const pairs = [...params].map(([k, v]) => `${k}=${v}`).sort();
  const secretKey = createHmac('sha256', 'WebAppData').update(botToken).digest();
  params.set('hash', createHmac('sha256', secretKey).update(pairs.join('\n')).digest('hex'));
  return params.toString();
}
