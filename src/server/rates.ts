import { desc, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { rates, settings, users } from '@/db/schema';
import { makeConverter, type RateTable } from '@/lib/rates';
import type { Currency } from '@/lib/money';
import { dayKey } from '@/lib/dates';

/**
 * Exchange rates from the Central Bank of Uzbekistan (cbu.uz), saved once a day by the daily job.
 * The newest saved rate of each currency is used for every conversion, and screens say which day it is.
 */
const CBU_URL = 'https://cbu.uz/uz/arkhiv-kursov-valyut/json/';
const WANTED: Currency[] = ['USD', 'EUR', 'RUB'];

type Fetcher = () => Promise<{ Ccy: string; Rate: string; Nominal?: string; Date: string }[]>;
let fetcher: Fetcher = async () => {
  const res = await fetch(CBU_URL, { signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`cbu.uz answered ${res.status}`);
  return res.json();
};

/** Tests only. */
export function setRatesFetcher(f: Fetcher) {
  fetcher = f;
}

/** Downloads today's rates and saves them. Returns how many were saved. */
export async function refreshRates(): Promise<number> {
  const list = await fetcher();
  const { db } = await getDb();
  let saved = 0;
  for (const item of list) {
    const c = item.Ccy as Currency;
    if (!WANTED.includes(c)) continue;
    const rate = Number(String(item.Rate).replace(',', '.'));
    const nominal = Number(item.Nominal ?? '1') || 1;
    const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(item.Date);
    if (!Number.isFinite(rate) || rate <= 0 || !m) continue;
    const day = `${m[3]}-${m[2]}-${m[1]}`;
    const uzsPerUnit = (rate / nominal).toFixed(6);
    await db.insert(rates).values({ day, currency: c, uzsPerUnit }).onConflictDoUpdate({ target: [rates.day, rates.currency], set: { uzsPerUnit } });
    saved++;
  }
  lastTry = Date.now();
  return saved;
}

let lastTry = 0;

export interface LatestRates {
  table: RateTable;
  day: string | null; // the oldest of the newest days used (what screens show)
}

export async function latestRates(): Promise<LatestRates> {
  const { db } = await getDb();
  const table: RateTable = {};
  let day: string | null = null;
  for (const c of WANTED) {
    const [r] = await db.select().from(rates).where(eq(rates.currency, c)).orderBy(desc(rates.day)).limit(1);
    if (r) {
      table[c] = Number(r.uzsPerUnit);
      const d = String(r.day);
      if (!day || d < day) day = d;
    }
  }
  // No rates yet (first day): try once an hour, quietly.
  if (!day && Date.now() - lastTry > 3600000) {
    lastTry = Date.now();
    try {
      if ((await refreshRates()) > 0) return latestRates();
    } catch {
      /* no rates: conversions report "missing" */
    }
  }
  return { table, day };
}

// ───────────────────────────── Global market rate ─────────────────────────────
// A free daily international feed (no key). Kept in settings as { day, table }; refreshed by the daily job,
// or on first use when it is missing / older than a day (at most one try an hour).

const GLOBAL_URL = 'https://open.er-api.com/v6/latest/USD';
type GlobalFetcher = () => Promise<{ result?: string; time_last_update_unix?: number; rates?: Record<string, number> }>;
let globalFetcher: GlobalFetcher = async () => {
  const res = await fetch(GLOBAL_URL, { signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`global rates answered ${res.status}`);
  return res.json();
};
/** Tests only. */
export function setGlobalRatesFetcher(f: GlobalFetcher) {
  globalFetcher = f;
}

let lastGlobalTry = 0;

/** Downloads the global rates and saves them. Returns how many currencies were saved. */
export async function refreshGlobalRates(): Promise<number> {
  lastGlobalTry = Date.now();
  const j = await globalFetcher();
  const r = j.rates ?? {};
  const uzsPerUsd = Number(r.UZS);
  if (j.result === 'error' || !(uzsPerUsd > 0)) throw new Error('global rates: no UZS rate');
  const table: RateTable = { USD: uzsPerUsd };
  for (const c of ['EUR', 'RUB'] as const) if (Number(r[c]) > 0) table[c] = uzsPerUsd / Number(r[c]);
  const day = dayKey(j.time_last_update_unix ? new Date(j.time_last_update_unix * 1000) : new Date());
  const { db } = await getDb();
  const value = { day, table, savedAt: new Date().toISOString() };
  await db.insert(settings).values({ key: 'rates_global', value }).onConflictDoUpdate({ target: settings.key, set: { value } });
  return Object.keys(table).length;
}

export async function globalRates(): Promise<LatestRates & { ok: boolean }> {
  const { db } = await getDb();
  const [row] = await db.select().from(settings).where(eq(settings.key, 'rates_global')).limit(1);
  const v = row?.value as { day: string; table: RateTable; savedAt: string } | undefined;
  const stale = !v || Date.now() - new Date(v.savedAt).getTime() > 26 * 3600000;
  if (stale && Date.now() - lastGlobalTry > 3600000) {
    try {
      await refreshGlobalRates();
      return globalRates();
    } catch {
      /* falls back to what we have, or the Central Bank */
    }
  }
  return v ? { table: v.table, day: v.day, ok: true } : { table: {}, day: null, ok: false };
}

// ───────────────────────────── Per person ─────────────────────────────

export type RateSource = 'cbu' | 'global' | 'mine';
export const RATE_SOURCES: RateSource[] = ['cbu', 'global', 'mine'];
export interface MyRate {
  uzsPerUnit: number;
  at: string; // when that exchange happened (or when it was typed)
  from: 'auto' | 'manual';
}
export type MyRates = Partial<Record<Currency, MyRate>>;
export interface RateUser {
  rateSource?: string | null;
  myRates?: unknown;
}

/**
 * The rates one person uses: their chosen source, with the Central Bank filling any gap
 * (a currency they never exchanged, or the global feed being down). fallback lists those gaps.
 */
export async function ratesFor(u: RateUser | null | undefined) {
  const cb = await latestRates();
  const source = (RATE_SOURCES.includes(u?.rateSource as RateSource) ? u!.rateSource : 'cbu') as RateSource;
  const table: RateTable = { ...cb.table };
  let day = cb.day;
  const fallback: Currency[] = [];
  if (source === 'global') {
    const g = await globalRates();
    for (const c of WANTED) {
      if (g.table[c]) table[c] = g.table[c];
      else fallback.push(c);
    }
    if (g.day) day = g.day;
  } else if (source === 'mine') {
    const mine = (u?.myRates ?? {}) as MyRates;
    for (const c of WANTED) {
      const m = mine[c];
      if (m && m.uzsPerUnit > 0) table[c] = m.uzsPerUnit;
      else fallback.push(c);
    }
  }
  return { table, day, source, fallback };
}

/**
 * Converter for amounts. With a person (or their id) it uses their chosen rates;
 * without, the Central Bank (jobs that are not about one person).
 */
export async function converter(who?: number | RateUser | null) {
  let u: RateUser | null = null;
  if (typeof who === 'number') {
    const { db } = await getDb();
    const [row] = await db.select({ rateSource: users.rateSource, myRates: users.myRates }).from(users).where(eq(users.id, who)).limit(1);
    u = row ?? null;
  } else if (who) u = who;
  const r = await ratesFor(u);
  return { convert: makeConverter(r.table), day: r.day, today: dayKey(new Date()), source: r.source };
}

/** Learns "my rate" from a real exchange: so'm ↔ another currency. Ignores numbers far from the market (typos). */
export function learnedRate(fromCur: Currency, fromMinor: number, toCur: Currency, toMinor: number, cbTable: RateTable): { currency: Currency; uzsPerUnit: number } | null {
  let currency: Currency;
  let uzsPerUnit: number;
  if (fromCur === 'UZS' && toCur !== 'UZS') {
    currency = toCur;
    uzsPerUnit = fromMinor / toMinor;
  } else if (toCur === 'UZS' && fromCur !== 'UZS') {
    currency = fromCur;
    uzsPerUnit = toMinor / fromMinor;
  } else return null;
  const ref = cbTable[currency];
  if (!Number.isFinite(uzsPerUnit) || uzsPerUnit <= 0) return null;
  if (ref && (uzsPerUnit < ref * 0.7 || uzsPerUnit > ref * 1.4)) return null;
  return { currency, uzsPerUnit: Math.round(uzsPerUnit * 100) / 100 };
}
