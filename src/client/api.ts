'use client';

/**
 * Talks to /api. The session token is kept in memory and in localStorage (Telegram's webview keeps it).
 */
const KEY = 'puldon_token';
let token: string | null = null;

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    public extra: Record<string, unknown> = {},
  ) {
    super(code);
  }
}

export function setToken(t: string | null) {
  token = t;
  try {
    if (t) localStorage.setItem(KEY, t);
    else localStorage.removeItem(KEY);
  } catch {
    /* storage may be blocked */
  }
}

export function savedToken(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

let onUnauthorized: (() => void) | null = null;
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

export async function api<T = Record<string, any>>(method: string, path: string, body?: unknown): Promise<T> {
  const t = token;
  let res: Response;
  try {
    res = await fetch('/api' + path, {
      method,
      headers: { ...(t ? { authorization: `Bearer ${t}` } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}) },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      cache: 'no-store',
    });
  } catch {
    throw new ApiError(0, 'network');
  }
  let json: Record<string, any> = {};
  try {
    json = await res.json();
  } catch {
    /* empty or not JSON */
  }
  if (!res.ok || json.ok === false) {
    if (res.status === 401 && path !== '/auth/telegram') onUnauthorized?.();
    const { error, ok: _ok, ...extra } = json;
    void _ok;
    throw new ApiError(res.status, typeof error === 'string' ? error : 'server_error', extra);
  }
  return json as T;
}

export const get = <T = Record<string, any>>(p: string) => api<T>('GET', p);
export const post = <T = Record<string, any>>(p: string, b: unknown = {}) => api<T>('POST', p, b);
export const patch = <T = Record<string, any>>(p: string, b: unknown) => api<T>('PATCH', p, b);
export const del = <T = Record<string, any>>(p: string) => api<T>('DELETE', p);
