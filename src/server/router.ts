import { sameSecret } from './secret';
import { featuresForPath } from '@/lib/features';
import { getAuth, type Auth } from './auth';
import { rateLimited } from './ratelimit';

/**
 * One API route (/api/...) for the whole app.
 * Every route declares its guard, checked HERE on the server before the handler runs:
 *   public  — anyone (health check, Telegram login, the bot webhook — which checks its own secret)
 *   user    — signed in with Telegram, any status (onboarding, join request, "who am I")
 *   member  — signed in AND approved (status "active"), or the owner
 *   owner   — only the owner (OWNER_TELEGRAM_ID)
 *   cron    — scheduled jobs: "Authorization: Bearer <CRON_SECRET>"
 * Hiding a button in the app is never security; this is.
 */
export type Guard = 'public' | 'user' | 'member' | 'owner' | 'cron';
export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface Ctx {
  req: Request;
  url: URL;
  params: Record<string, string>;
  auth: Auth | null;
  body: Record<string, unknown>;
}

export interface AuthedCtx extends Ctx {
  auth: Auth;
}

export type Handler = (ctx: Ctx) => Promise<Response> | Response;
type AuthedHandler = (ctx: AuthedCtx) => Promise<Response> | Response;

interface Route {
  method: Method;
  parts: string[];
  guard: Guard;
  handler: Handler;
}

const routes: Route[] = [];

export function route(method: Method, pattern: string, guard: 'public' | 'cron', handler: Handler): void;
export function route(method: Method, pattern: string, guard: 'user' | 'member' | 'owner', handler: AuthedHandler): void;
export function route(method: Method, pattern: string, guard: Guard, handler: Handler | AuthedHandler) {
  routes.push({ method, parts: pattern.split('/').filter(Boolean), guard, handler: handler as Handler });
}

export function json(data: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

export const ok = (data: Record<string, unknown> = {}) => json({ ok: true, ...data });
export const fail = (status: number, error: string, extra: Record<string, unknown> = {}) => json({ ok: false, error, ...extra }, status);

/** Thrown by handlers for an expected refusal (bad input, not found…). */
export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    public extra: Record<string, unknown> = {},
  ) {
    super(code);
  }
}

export const bad = (code = 'bad_request', extra: Record<string, unknown> = {}) => new HttpError(400, code, extra);
export const notFound = () => new HttpError(404, 'not_found');

function match(r: Route, path: string[]): Record<string, string> | null {
  if (r.parts.length !== path.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < r.parts.length; i++) {
    const p = r.parts[i];
    if (p.startsWith(':')) {
      try {
        params[p.slice(1)] = decodeURIComponent(path[i]);
      } catch {
        return null;
      }
    } else if (p !== path[i]) return null;
  }
  return params;
}

export { sameSecret };

function cronAllowed(req: Request): boolean {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) return false;
  const header = req.headers.get('authorization') ?? '';
  return header.startsWith('Bearer ') && sameSecret(header.slice(7), secret);
}

const MAX_BODY = 256 * 1024;
/** Routes that take a file get more room (Vercel's own limit is 4.5 MB). */
const BIG_BODY_ROUTES = new Set(['POST /me/import', 'POST /review/image', 'POST /feedback']);
const MAX_BIG_BODY = 4 * 1024 * 1024;

async function readBody(req: Request, where = ''): Promise<Record<string, unknown>> {
  if (req.method === 'GET' || req.method === 'DELETE') return {};
  const limit = BIG_BODY_ROUTES.has(where) ? MAX_BIG_BODY : MAX_BODY;
  const declared = Number(req.headers.get('content-length') ?? 0);
  if (declared > limit) throw new HttpError(413, 'too_large');
  const text = await req.text();
  if (!text) return {};
  if (Buffer.byteLength(text, 'utf8') > limit) throw new HttpError(413, 'too_large');
  try {
    const v = JSON.parse(text);
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch {
    throw bad('bad_json');
  }
}

export async function handle(req: Request, path: string[]): Promise<Response> {
  const url = new URL(req.url);
  const method = req.method.toUpperCase() as Method;
  const candidates = routes.map((r) => ({ r, params: match(r, path) })).filter((x) => x.params);
  if (candidates.length === 0) return fail(404, 'not_found');
  const found = candidates.find((x) => x.r.method === method);
  if (!found) return fail(405, 'method_not_allowed');
  const { r, params } = found as { r: Route; params: Record<string, string> };
  const where = `${method} /${r.parts.join('/')}`;

  try {
    let auth: Auth | null = null;
    if (r.guard === 'cron') {
      if (!cronAllowed(req)) return fail(403, 'forbidden');
    } else if (r.guard !== 'public') {
      auth = await getAuth(req);
      if (!auth) return fail(401, 'unauthorized');
      if (r.guard === 'owner' && auth.role !== 'owner') return fail(403, 'forbidden');
      if (r.guard === 'member' && auth.role !== 'owner' && auth.user.status !== 'active') {
        return fail(403, auth.user.status === 'blocked' ? 'blocked' : 'not_member');
      }
      // A feature switched off for this person doesn't exist for them ("not found"). The owner always has everything.
      if (r.guard !== 'owner') {
        const need = featuresForPath('/' + path.join('/'));
        if (need.length) {
          const { allowed } = await import('./features');
          for (const k of need) if (!(await allowed(auth.user, k))) return fail(404, 'not_found');
        }
      }
      if (method !== 'GET' && rateLimited(`u:${auth.userId}`, 120, 60_000)) return fail(429, 'too_many_requests');
    }
    const body = await readBody(req, where);
    return await r.handler({ req, url, params, auth, body });
  } catch (err) {
    if (err instanceof HttpError) return fail(err.status, err.code, err.extra);
    // Shown in the hosting logs (Vercel → Logs). The person sees a friendly error.
    console.error(`[api] ${where} failed:`, err instanceof Error ? err.message : err);
    return fail(500, 'server_error');
  }
}

/** Tests only. */
export function routeCountForTests() {
  return routes.length;
}
