import { and, eq, gte, inArray, isNull, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import * as S from '@/db/schema';
import { defaultCategoryName } from '@/lib/categories';
import { daysBetween, HIJRI_EVENTS, nextHijriDate, toHijri, type Hijri } from '@/lib/hijri';
import { DEFAULT_ISLAMIC, GIVING_KEYS, ISLAMIC_CATEGORIES, NISAB_GRAMS, TROY_OUNCE_GRAMS, zakatDue, type IslamicSettings } from '@/lib/islamic';
import { formatMoney, type Currency } from '@/lib/money';
import { dayKey, isDayKey, startOfMonth } from '@/lib/dates';
import type { Lang } from '@/lib/brand';
import { claim } from './store';
import type { Auth, UserRow } from './auth';
import { msg } from './messages';
import { listAccounts } from './money';
import { listDebts } from './plan';
import { converter } from './rates';
import { bad } from './router';
import { sendSafe } from './telegram';
import { openAppKeyboard } from './users';
import * as v from './validate';

/**
 * Islamic finance — a Puldon-only section: zakat (with nisab from today's gold / silver price and the
 * person's own balances and debts), giving (sadaqa, ehson, hadya, fitr, fidya, kafforat, qurbonlik, nazr),
 * fitr and fidya for the household, riba (interest) clean-up, and the Hijri calendar with reminders.
 * Private: never shared with family or friends groups.
 */

export function settingsOf(u: Pick<UserRow, 'islamic'>): IslamicSettings {
  return { ...DEFAULT_ISLAMIC, ...((u.islamic ?? {}) as Partial<IslamicSettings>) };
}

// ───────────────────────────── Gold and silver prices ─────────────────────────────

const METAL_URLS = (m: 'xau' | 'xag') => [
  `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/${m}.json`,
  `https://latest.currency-api.pages.dev/v1/currencies/${m}.json`,
];
type MetalFetcher = (metal: 'xau' | 'xag') => Promise<number>; // so'm per troy ounce
let metalFetcher: MetalFetcher = async (metal) => {
  let lastErr: unknown = null;
  for (const url of METAL_URLS(metal)) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(15000), headers: { accept: 'application/json' } });
      if (!res.ok) throw new Error(`${res.status}`);
      const j = (await res.json()) as Record<string, Record<string, number>>;
      const uzs = Number(j[metal]?.uzs);
      if (uzs > 0) return uzs;
      throw new Error('no UZS price');
    } catch (err) {
      lastErr = err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('metal prices unavailable');
};
/** Tests only. */
export function setMetalFetcher(f: MetalFetcher) {
  metalFetcher = f;
}

type Metals = { day: string; goldGram: number; silverGram: number; savedAt: string };
let lastMetalTry = 0;

export async function refreshMetals(): Promise<number> {
  lastMetalTry = Date.now();
  const [xau, xag] = await Promise.all([metalFetcher('xau'), metalFetcher('xag')]);
  const value: Metals = { day: dayKey(new Date()), goldGram: xau / TROY_OUNCE_GRAMS, silverGram: xag / TROY_OUNCE_GRAMS, savedAt: new Date().toISOString() };
  const { db } = await getDb();
  await db.insert(S.settings).values({ key: 'metals', value }).onConflictDoUpdate({ target: S.settings.key, set: { value } });
  return 2;
}

export async function metals(): Promise<Metals | null> {
  const { db } = await getDb();
  const [row] = await db.select().from(S.settings).where(eq(S.settings.key, 'metals')).limit(1);
  const m = row?.value as Metals | undefined;
  const stale = !m || Date.now() - new Date(m.savedAt).getTime() > 26 * 3600000;
  if (stale && Date.now() - lastMetalTry > 3600000) {
    try {
      await refreshMetals();
      return metals();
    } catch {
      /* use what we have */
    }
  }
  return m ?? null;
}

// ───────────────────────────── Settings ─────────────────────────────

async function ensureCategories(user: UserRow, show: boolean) {
  const { db } = await getDb();
  const mine = await db.select().from(S.categories).where(eq(S.categories.userId, user.id));
  let sort = mine.length;
  for (const c of ISLAMIC_CATEGORIES) {
    const have = mine.find((x) => x.key === c.key);
    if (have) {
      if (have.hidden === show) await db.update(S.categories).set({ hidden: !show }).where(eq(S.categories.id, have.id));
    } else if (show) {
      await db.insert(S.categories).values({ userId: user.id, kind: c.kind, key: c.key, name: defaultCategoryName(c, user.lang as Lang), icon: c.icon, color: c.color, sort: sort++ });
    }
  }
}

export async function updateIslamic(auth: Auth, body: Record<string, unknown>) {
  const cur = settingsOf(auth.user);
  const next: IslamicSettings = { ...cur };
  if (body.enabled !== undefined) next.enabled = v.bool(body.enabled, 'enabled');
  if (body.nisabBasis !== undefined) next.nisabBasis = v.oneOf(body.nisabBasis, ['gold', 'silver', 'official'] as const, 'nisabBasis');
  if (body.zakatDate !== undefined) {
    if (body.zakatDate !== null && !isDayKey(body.zakatDate)) throw bad('invalid', { field: 'zakatDate' });
    next.zakatDate = (body.zakatDate as string | null) ?? null;
  }
  const grams = (x: unknown, f: string) => {
    const n = typeof x === 'number' ? x : Number(String(x).replace(',', '.'));
    if (!Number.isFinite(n) || n < 0 || n > 1e6) throw bad('invalid', { field: f });
    return Math.round(n * 100) / 100;
  };
  if (body.goldGrams !== undefined) next.goldGrams = grams(body.goldGrams, 'goldGrams');
  if (body.silverGrams !== undefined) next.silverGrams = grams(body.silverGrams, 'silverGrams');
  if (body.otherAssetsMinor !== undefined) next.otherAssetsMinor = v.reqInt(body.otherAssetsMinor, 'otherAssetsMinor', { min: 0, max: 1e14 });
  if (body.householdSize !== undefined) next.householdSize = body.householdSize === null ? null : v.reqInt(body.householdSize, 'householdSize', { min: 1, max: 50 });
  if (body.fitrPerPersonMinor !== undefined) next.fitrPerPersonMinor = v.amount(body.fitrPerPersonMinor, 'fitrPerPersonMinor', true);
  if (body.fidyaPerDayMinor !== undefined) next.fidyaPerDayMinor = v.amount(body.fidyaPerDayMinor, 'fidyaPerDayMinor', true);
  if (body.fidyaDays !== undefined) next.fidyaDays = v.reqInt(body.fidyaDays, 'fidyaDays', { min: 0, max: 365 });
  if (body.sadaqaMonthlyMinor !== undefined) next.sadaqaMonthlyMinor = v.amount(body.sadaqaMonthlyMinor, 'sadaqaMonthlyMinor', true);
  if (body.reminders !== undefined) next.reminders = v.bool(body.reminders, 'reminders');
  const { db } = await getDb();
  await db.update(S.users).set({ islamic: next }).where(eq(S.users.id, auth.userId));
  if (body.enabled !== undefined && next.enabled !== cur.enabled) await ensureCategories(auth.user, next.enabled);
  else if (next.enabled) await ensureCategories(auth.user, true);
  return next;
}

// ───────────────────────────── Overview ─────────────────────────────

/** The most recent date on or before `from` with this Hijri month/day. */
export function lastHijriDate(month: number, day: number, from: Date): Date | null {
  let found: Date | null = null;
  let cursor = new Date(from.getTime() - 384 * 86400000);
  for (let i = 0; i < 3; i++) {
    const d = nextHijriDate(month, day, cursor);
    if (!d || daysBetween(d, from) < 0) break;
    found = d;
    cursor = new Date(d.getTime() + 86400000);
  }
  return found;
}

export function upcoming(now: Date) {
  const out: Record<string, { date: string; days: number } | null> = {};
  for (const [k, e] of Object.entries(HIJRI_EVENTS)) {
    const d = nextHijriDate(e.month, e.day, now);
    out[k] = d ? { date: dayKey(d), days: daysBetween(now, d) } : null;
  }
  return out;
}

/** Sum of operations with these category keys since a date, in the main currency. */
async function sumByKeys(userId: number, keys: string[], from: Date, convert: (m: number, f: Currency, t: Currency) => number | null, main: Currency, type: 'expense' | 'income' = 'expense') {
  const { db } = await getDb();
  const rows = await db
    .select({ key: S.categories.key, amount: S.operations.amountMinor, currency: S.operations.currency, note: S.operations.note })
    .from(S.operations)
    .innerJoin(S.categories, eq(S.categories.id, S.operations.categoryId))
    .where(and(eq(S.operations.userId, userId), isNull(S.operations.deletedAt), eq(S.operations.type, type), inArray(S.categories.key, keys), gte(S.operations.occurredAt, from)));
  const byKey = new Map<string, number>();
  let riba = 0; // sadaqa marked as giving away interest
  for (const r of rows) {
    const m = convert(r.amount, r.currency as Currency, main) ?? 0;
    byKey.set(r.key ?? '', (byKey.get(r.key ?? '') ?? 0) + m);
    if (r.key === 'sadaqa' && (r.note ?? '').startsWith('♻')) riba += m;
  }
  return { byKey, riba };
}

export async function islamicOverview(user: UserRow, now = new Date()) {
  const s = settingsOf(user);
  const main = user.mainCurrency as Currency;
  const { convert, day: ratesDay } = await converter(user);
  const hijri: Hijri = toHijri(now);
  const m = await metals();
  const toMain = (uzsMinor: number) => convert(Math.round(uzsMinor), 'UZS', main);

  // Nisab and the value of the person's gold and silver. "Official" = the Muslim Board of Uzbekistan's figure for the
  // year (entered by the owner); until it is entered, the gold price is used.
  const { officialFigures } = await import('./learn');
  const official = await officialFigures();
  const basis = s.nisabBasis === 'official' && !official ? 'gold' : s.nisabBasis;
  const nisabUzs = basis === 'official' ? official!.nisabMinor : m ? (basis === 'gold' ? m.goldGram * NISAB_GRAMS.gold : m.silverGram * NISAB_GRAMS.silver) * 100 : null;
  const officialMain = (x: number | undefined) => (official && x ? toMain(x) : null);
  const fitrPer = s.fitrPerPersonMinor ?? officialMain(official?.fitrMinor);
  const fidyaPer = s.fidyaPerDayMinor ?? officialMain(official?.fidyaMinor);
  const nisab = nisabUzs !== null ? toMain(nisabUzs) : null;
  // Gold typed here + the gold items in Wealth → Gold (at the Central Bank buy-back price for its fineness).
  const { goldValues } = await import('./wealth');
  const { allowed } = await import('./features');
  const goldItems = (await allowed(user, 'wealth')) ? ((await goldValues(user).catch(() => null))?.totalMinor ?? 0) : 0;
  const goldValue = (m && s.goldGrams ? (toMain(m.goldGram * s.goldGrams * 100) ?? 0) : 0) + goldItems;
  const silverValue = m && s.silverGrams ? (toMain(m.silverGram * s.silverGrams * 100) ?? 0) : 0;

  // Money: own accounts (positive balances are wealth, negative ones are debts), debts owed and owed to me.
  const accounts = (await listAccounts(user.id)).filter((a) => !a.archived);
  let cash = 0;
  let negative = 0;
  for (const a of accounts) {
    const c = convert(a.balanceMinor, a.currency as Currency, main) ?? 0;
    if (c >= 0) cash += c;
    else negative += -c;
  }
  const debts = (await listDebts(user.id)).filter((d) => !d.settledAt);
  const receivable = debts.filter((d) => d.direction === 'owed_to_me').reduce((t, d) => t + (convert(d.remainingMinor, d.currency as Currency, main) ?? 0), 0);
  const payable = debts.filter((d) => d.direction === 'i_owe').reduce((t, d) => t + (convert(d.remainingMinor, d.currency as Currency, main) ?? 0), 0) + negative;
  const net = cash + goldValue + silverValue + s.otherAssetsMinor + receivable - payable;
  const due = zakatDue(net, nisab);

  // The zakat year: from the last anniversary (same Hijri date each year) to the next.
  let cycle: { start: string; next: string; daysLeft: number } | null = null;
  let paid = 0;
  if (s.zakatDate) {
    const h = toHijri(new Date(`${s.zakatDate}T12:00:00+05:00`));
    const next = nextHijriDate(h.month, h.day, now);
    const startD = lastHijriDate(h.month, h.day, now) ?? new Date(`${s.zakatDate}T12:00:00+05:00`);
    if (next) cycle = { start: dayKey(startD), next: dayKey(next), daysLeft: daysBetween(now, next) };
    paid = (await sumByKeys(user.id, ['zakat'], startD, convert, main)).byKey.get('zakat') ?? 0;
  }

  // Giving this Hijri year (from 1 Muharram), and this month's sadaqa.
  const yearStart = lastHijriDate(1, 1, now) ?? new Date(now.getTime() - 354 * 86400000);
  const giving = await sumByKeys(user.id, [...GIVING_KEYS], yearStart, convert, main);
  const monthSadaqa = (await sumByKeys(user.id, ['sadaqa', 'ehson'], startOfMonth(now), convert, main)).byKey;
  const interest = (await sumByKeys(user.id, ['interest'], yearStart, convert, main, 'income')).byKey.get('interest') ?? 0;

  // Fitr and fidya: since this year's Ramadan began (or the coming one, before it starts).
  const ramadan = lastHijriDate(HIJRI_EVENTS.ramadan.month, HIJRI_EVENTS.ramadan.day, now);
  const sinceRamadan = ramadan && daysBetween(ramadan, now) <= 60 ? ramadan : null;
  const ramadanPaid = sinceRamadan ? (await sumByKeys(user.id, ['fitr', 'fidya'], sinceRamadan, convert, main)).byKey : new Map<string, number>();
  const { db } = await getDb();
  const fam = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(S.circleMembers)
    .innerJoin(S.circles, eq(S.circles.id, S.circleMembers.circleId))
    .where(
      and(
        eq(S.circles.kind, 'family'),
        isNull(S.circleMembers.leftAt),
        sql`${S.circleMembers.circleId} in (select circle_id from circle_members where user_id = ${user.id} and left_at is null)`,
      ),
    );
  const familySize = Number(fam[0]?.n ?? 0) || null;
  const household = s.householdSize ?? familySize ?? 1;

  return {
    settings: s,
    currency: main,
    ratesDay,
    hijri,
    upcoming: upcoming(now),
    metals: m ? { day: m.day, goldGram: toMain(m.goldGram * 100), silverGram: toMain(m.silverGram * 100) } : null,
    zakat: {
      nisab,
      cash,
      gold: goldValue,
      goldItems,
      silver: silverValue,
      other: s.otherAssetsMinor,
      receivable,
      payable,
      net,
      due,
      paid,
      left: Math.max(0, due - paid),
      cycle,
    },
    giving: { since: dayKey(yearStart), byKey: Object.fromEntries(giving.byKey), total: [...giving.byKey.values()].reduce((a, b) => a + b, 0) },
    sadaqaMonth: { goal: s.sadaqaMonthlyMinor, given: (monthSadaqa.get('sadaqa') ?? 0) + (monthSadaqa.get('ehson') ?? 0) },
    fitr: { household, familySize, perPerson: fitrPer, total: fitrPer ? fitrPer * household : null, paid: ramadanPaid.get('fitr') ?? 0, official: s.fitrPerPersonMinor === null && Boolean(fitrPer) },
    fidya: { days: s.fidyaDays, perDay: fidyaPer, total: fidyaPer ? fidyaPer * s.fidyaDays : null, paid: ramadanPaid.get('fidya') ?? 0, official: s.fidyaPerDayMinor === null && Boolean(fidyaPer) },
    official: official ? { ...official, nisabMain: officialMain(official.nisabMinor), basisUsed: basis } : null,
    nisabBasisUsed: basis,
    riba: { interest, givenAway: giving.riba, left: Math.max(0, interest - giving.riba) },
  };
}

// ───────────────────────────── Reminders ─────────────────────────────

/** Tick job: zakat 7 days before and on the day; Ramadan 3 days before; fitr the day before Eid; qurbonlik 3 days before Eid al-Adha. Each once. */
export async function islamicReminders(now = new Date()) {
  const { db } = await getDb();
  const people = (await db.select().from(S.users).where(and(eq(S.users.status, 'active'), eq(S.users.botStarted, true), sql`${S.users.islamic} is not null`))).filter((u) => {
    const s = settingsOf(u);
    return s.enabled && s.reminders;
  });
  if (!people.length) return 0;
  const up = upcoming(now);
  let sent = 0;
  const has = await (await import('./features')).checker();
  for (const u of people.filter((x) => has(x, 'islamic'))) {
    const lang = u.lang;
    const money = (m: number) => formatMoney(m, u.mainCurrency as Currency, (lang === 'ru' || lang === 'en' ? lang : 'uz') as Lang);
    const send = async (key: string, text: string) => {
      if (!(await claim(key))) return;
      if (await sendSafe(u.telegramId, text, { reply_markup: await openAppKeyboard(lang, 'isl') })) sent++;
    };
    const s = settingsOf(u);
    if (s.zakatDate) {
      const h = toHijri(new Date(`${s.zakatDate}T12:00:00+05:00`));
      const next = nextHijriDate(h.month, h.day, now);
      const left = next ? daysBetween(now, next) : -1;
      if (left === 7 || left === 0) {
        const o = await islamicOverview(u, now);
        await send(`isl:zakat:${u.id}:${dayKey(next!)}:${left}`, msg(lang, left === 0 ? 'isl_zakat_today' : 'isl_zakat_soon', { due: money(o.zakat.due), left: money(o.zakat.left), days: left }));
      }
    }
    if (up.ramadan?.days === 3) await send(`isl:ramadan:${u.id}:${up.ramadan.date}`, msg(lang, 'isl_ramadan_soon', { date: up.ramadan.date }));
    if (up.eidFitr?.days === 1) {
      const o = await islamicOverview(u, now);
      await send(`isl:fitr:${u.id}:${up.eidFitr.date}`, msg(lang, 'isl_fitr_eve', { total: o.fitr.total ? money(o.fitr.total) : '—', paid: money(o.fitr.paid), n: o.fitr.household }));
    }
    if (up.eidAdha?.days === 3) await send(`isl:qurbon:${u.id}:${up.eidAdha.date}`, msg(lang, 'isl_qurbon_soon', { date: up.eidAdha.date }));
  }
  return sent;
}

