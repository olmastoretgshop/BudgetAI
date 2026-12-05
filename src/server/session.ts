import { createHmac } from 'node:crypto';
import { requireSetting } from './env';
import { sameSecret } from './secret';

/**
 * Sessions: a small signed token (HS256 JWT) the page sends with every request.
 * Signed with SESSION_SECRET (no fallback). It only says WHO; what they may do is
 * re-read from the database on every request.
 */
export interface SessionClaims {
  sub: number; // user id
  tid: number; // Telegram id of sub
  iat: number;
  exp: number;
}

const b64url = (b: Buffer | string) => Buffer.from(b).toString('base64url');
const HEADER = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));

function sign(data: string): string {
  return createHmac('sha256', requireSetting('SESSION_SECRET')).update(data).digest('base64url');
}

export const SESSION_DAYS = 30;

export function issueSession(c: Omit<SessionClaims, 'iat' | 'exp'>, ttlSeconds = SESSION_DAYS * 86400): string {
  const now = Math.floor(Date.now() / 1000);
  const payload = b64url(JSON.stringify({ ...c, iat: now, exp: now + ttlSeconds }));
  return `${HEADER}.${payload}.${sign(`${HEADER}.${payload}`)}`;
}

export function verifySession(token: string): SessionClaims | null {
  const parts = token.split('.');
  if (parts.length !== 3 || parts[0] !== HEADER) return null;
  if (!sameSecret(parts[2], sign(`${parts[0]}.${parts[1]}`))) return null;
  let c: SessionClaims;
  try {
    c = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch {
    return null;
  }
  if (typeof c.sub !== 'number' || typeof c.tid !== 'number' || typeof c.exp !== 'number') return null;
  if (c.exp < Math.floor(Date.now() / 1000)) return null;
  return c;
}

/** The secret Telegram sends back with every webhook call ("X-Telegram-Bot-Api-Secret-Token"). */
export function webhookSecret(): string {
  return createHmac('sha256', requireSetting('SESSION_SECRET')).update('puldon-webhook-v1').digest('base64url').slice(0, 48);
}
