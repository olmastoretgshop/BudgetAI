import { bad } from './router';
import { isCurrency, validMinor, type Currency } from '@/lib/money';
import { isDayKey } from '@/lib/dates';

/**
 * Input checks for everything the page sends. The server never trusts the page:
 * every value is checked for type, length and range here, and ownership is checked in the services.
 */
export function str(v: unknown, field: string, opts: { max?: number; min?: number; optional?: boolean } = {}): string | null {
  if (v === undefined || v === null || (typeof v === 'string' && v.trim() === '')) {
    if (opts.optional) return null;
    throw bad('invalid', { field });
  }
  if (typeof v !== 'string') throw bad('invalid', { field });
  const s = v.trim().replace(/\s+/g, ' ');
  if (s.length < (opts.min ?? 1) || s.length > (opts.max ?? 200)) throw bad('invalid', { field });
  return s;
}

export const reqStr = (v: unknown, field: string, max = 200) => str(v, field, { max }) as string;

export function int(v: unknown, field: string, opts: { min?: number; max?: number; optional?: boolean } = {}): number | null {
  if (v === undefined || v === null || v === '') {
    if (opts.optional) return null;
    throw bad('invalid', { field });
  }
  const n = typeof v === 'string' ? Number(v) : v;
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < (opts.min ?? -Number.MAX_SAFE_INTEGER) || n > (opts.max ?? Number.MAX_SAFE_INTEGER)) {
    throw bad('invalid', { field });
  }
  return n;
}

export const reqInt = (v: unknown, field: string, opts: { min?: number; max?: number } = {}) => int(v, field, opts) as number;
export const id = (v: unknown, field = 'id') => reqInt(v, field, { min: 1 });

export function amount(v: unknown, field = 'amountMinor', optional = false): number | null {
  if ((v === undefined || v === null) && optional) return null;
  if (!validMinor(v)) throw bad('invalid_amount', { field });
  return v;
}
export const reqAmount = (v: unknown, field = 'amountMinor') => amount(v, field) as number;

export function currency(v: unknown, field = 'currency'): Currency {
  if (!isCurrency(v)) throw bad('invalid', { field });
  return v;
}

export function bool(v: unknown, field: string): boolean {
  if (typeof v !== 'boolean') throw bad('invalid', { field });
  return v;
}

export function oneOf<T extends string>(v: unknown, allowed: readonly T[], field: string): T {
  if (typeof v !== 'string' || !(allowed as readonly string[]).includes(v)) throw bad('invalid', { field });
  return v as T;
}

export function dayKeyValue(v: unknown, field: string, optional = false): string | null {
  if ((v === undefined || v === null || v === '') && optional) return null;
  if (!isDayKey(v)) throw bad('invalid', { field });
  return v;
}

export function isoDate(v: unknown, field: string): Date {
  if (typeof v !== 'string') throw bad('invalid', { field });
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) throw bad('invalid', { field });
  // Not more than a day in the future, not before 2000.
  if (d.getTime() > Date.now() + 86400000 || d.getFullYear() < 2000) throw bad('invalid_date', { field });
  return d;
}

export function color(v: unknown, field = 'color'): string {
  if (typeof v !== 'string' || !/^#[0-9A-Fa-f]{6}$/.test(v)) throw bad('invalid', { field });
  return v.toUpperCase();
}
