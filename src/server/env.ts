import { createHash } from 'node:crypto';
/**
 * Settings (environment variables).
 *
 * Rules:
 * - Values are read from Vercel → Settings → Environment Variables. Never from code.
 * - There are NO fallback values for secrets. A missing secret is an error, never a default
 *   (a default secret would let anyone forge a login).
 * - Status reports only say WHICH setting is missing or malformed, never its value.
 */

export const REQUIRED_SETTINGS = [
  'TELEGRAM_BOT_TOKEN',
  'TELEGRAM_BOT_USERNAME',
  'OWNER_TELEGRAM_ID',
  'DATABASE_URL',
  'DATABASE_URL_DIRECT',
  'SESSION_SECRET',
  'CRON_SECRET',
] as const;

export type SettingName = (typeof REQUIRED_SETTINGS)[number];

export type SettingProblem =
  | 'missing'
  | 'placeholder' // "[YOUR-PASSWORD]" left in the database string
  | 'quotes_or_spaces' // pasted with quotes, spaces or "KEY="
  | 'bad_format'
  | 'wrong_port' // e.g. session pooler string in DATABASE_URL
  | 'ipv6_direct' // db.xxx.supabase.co direct string (IPv6 only, Vercel can't reach it)
  | 'pooler_user' // pooler host, but the user isn't "postgres.<project-ref>"
  | 'password_chars' // symbols in the password break the address (@ # / ? …)
  | 'too_short';

export interface SettingsStatus {
  total: number;
  ok: number;
  problems: { name: SettingName; problem: SettingProblem }[];
}

type Env = Record<string, string | undefined>;

function dbUrlProblem(value: string, port: string): SettingProblem | null {
  if (value.includes('[YOUR-PASSWORD]') || value.includes('[YOUR_PASSWORD]')) return 'placeholder';
  // More than one "@", or a "#", "?" or "/" inside the password, breaks the address.
  const auth = value.replace(/^postgres(ql)?:\/\//, '').split('@');
  if (auth.length > 2) return 'password_chars';
  let u: URL;
  const userinfo = value.replace(/^postgres(ql)?:\/\//, '').split('@')[0] ?? '';
  if (value.includes('@') && /[#?/]/.test(userinfo)) return 'password_chars';
  try {
    u = new URL(value);
  } catch {
    return 'bad_format';
  }
  if (u.protocol !== 'postgres:' && u.protocol !== 'postgresql:') return 'bad_format';
  if (value.includes('supabase') && !/supabase\.(com|co)$/.test(u.hostname)) return 'password_chars';
  if (/^db\.[a-z0-9]+\.supabase\.co$/i.test(u.hostname)) return 'ipv6_direct';
  if (u.hostname.endsWith('.pooler.supabase.com') && !/^postgres\.[a-z0-9]{6,}$/i.test(decodeURIComponent(u.username))) return 'pooler_user';
  if (u.hostname.endsWith('.supabase.com') && u.port !== port) return 'wrong_port';
  return null;
}

/**
 * SSL for the database connection. Supabase requires it ("Enforce SSL" is on), so every non-local database
 * is reached over SSL ('require' = encrypted; Supabase's certificate comes from its own authority).
 * Only a database on this same computer (local tests) connects without it.
 */
export function dbSsl(value: string): 'require' | false {
  try {
    const host = new URL(value.trim()).hostname;
    return host === 'localhost' || host === '127.0.0.1' || host === '::1' ? false : 'require';
  } catch {
    return 'require';
  }
}

/** What a database string points at, WITHOUT the password (safe to print in the build log). */
export function describeDbUrl(value: string): string {
  try {
    const u = new URL(value.trim());
    const pw = decodeURIComponent(u.password);
    // Only the LENGTH is shown (never the password), so it can be compared with the one you typed.
    const odd = /[^\x21-\x7E]/.test(pw) ? ' — ⚠ contains a space or an invisible character' : '';
    // Fingerprint: 6 characters of a one-way checksum. It shows whether two passwords are the same,
    // but the password can't be worked out from it.
    const fp = pw ? createHash('sha256').update('puldon-fp:' + pw).digest('hex').slice(0, 6) : '';
    return `user "${decodeURIComponent(u.username)}" at ${u.hostname}:${u.port || '5432'} (password: ${pw ? `${pw.length} characters, fingerprint ${fp}, hidden${odd}` : 'MISSING'})`;
  } catch {
    return '(not a valid address)';
  }
}

export function checkSetting(name: SettingName, raw: string | undefined): SettingProblem | null {
  if (raw === undefined || raw.trim() === '') return 'missing';
  const v = raw;
  if (v !== v.trim() || /^["']|["']$/.test(v) || v.startsWith(name + '=')) return 'quotes_or_spaces';
  switch (name) {
    case 'TELEGRAM_BOT_TOKEN':
      return /^\d{5,15}:[A-Za-z0-9_-]{30,}$/.test(v) ? null : 'bad_format';
    case 'TELEGRAM_BOT_USERNAME':
      return /^[A-Za-z][A-Za-z0-9_]{3,30}bot$/i.test(v.replace(/^@/, '')) ? null : 'bad_format';
    case 'OWNER_TELEGRAM_ID':
      return /^\d{4,16}$/.test(v) ? null : 'bad_format';
    case 'DATABASE_URL':
      return dbUrlProblem(v, '6543');
    case 'DATABASE_URL_DIRECT':
      return dbUrlProblem(v, '5432');
    case 'SESSION_SECRET':
    case 'CRON_SECRET':
      return v.length >= 32 ? null : 'too_short';
  }
}

export function settingsStatus(env: Env = process.env): SettingsStatus {
  const problems: SettingsStatus['problems'] = [];
  for (const name of REQUIRED_SETTINGS) {
    const problem = checkSetting(name, env[name]);
    if (problem) problems.push({ name, problem });
  }
  return { total: REQUIRED_SETTINGS.length, ok: REQUIRED_SETTINGS.length - problems.length, problems };
}

/** Reads a required secret. Throws (never falls back) when it is missing. */
export function requireSetting(name: SettingName, env: Env = process.env): string {
  const v = env[name];
  if (!v || !v.trim()) throw new Error(`Setting ${name} is not set`);
  return v.trim();
}

export const onVercel = () => Boolean(process.env.VERCEL);
export const vercelEnv = () => process.env.VERCEL_ENV ?? 'local';
