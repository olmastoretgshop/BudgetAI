import { and, asc, desc, eq, gte, isNull } from 'drizzle-orm';
import { getDb } from '@/db';
import * as S from '@/db/schema';
import { dayKey, monthKey, tashkentMidnight, tashkentParts } from '@/lib/dates';
import * as DP from '@/lib/deposits';
import type { Currency } from '@/lib/money';
import { claim, getSetting, putSetting } from './store';
import type { Auth, UserRow } from './auth';
import { asLang, msg } from './messages';
import { createOperation, listAccounts, ownAccount } from './money';
import { converter } from './rates';
import { bad, notFound } from './router';
import { esc, sendSafe } from './telegram';
import * as v from './validate';

/**
 * Stage K: what the person HAS — deposits (checked against the promised rate), gold (at the Central Bank of
 * Uzbekistan's own bar prices), property and valuables — and net worth over time, plus the inflation check.
 */
const num = (x: unknown, f: string, max = 1e9) => {
  const n = typeof x === 'number' ? x : Number(String(x ?? '').replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(n) || n <= 0 || n > max) throw bad('invalid', { field: f });
  return n;
};

// ───────────────────────────── Deposits ─────────────────────────────

async function ownDeposit(userId: number, id: number) {
  const { db } = await getDb();
  const [d] = await db.select().from(S.deposits).where(and(eq(S.deposits.id, id), eq(S.deposits.userId, userId))).limit(1);
  if (!d) throw notFound();
  return d;
}

export async function depositDetail(user: UserRow, id: number, today = dayKey(new Date())) {
  const d = await ownDeposit(user.id, id);
  const { db } = await getDb();
  const credits = await db.select().from(S.depositCredits).where(eq(S.depositCredits.depositId, d.id)).orderBy(asc(S.depositCredits.onDate));
  const tops = credits.filter((c) => c.kind !== 'interest').map((c) => ({ onDate: String(c.onDate), amountMinor: c.kind === 'withdrawal' ? -c.amountMinor : c.amountMinor }));
  const exp = DP.expectedInterest({ amountMinor: d.amountMinor, rateBp: d.rateBp, termMonths: d.termMonths, startDate: String(d.startDate), capitalization: d.capitalization as 'monthly' | 'end' | 'paid_out', topups: tops }, today);
  const credited = credits.filter((c) => c.kind === 'interest').reduce((s, c) => s + c.amountMinor, 0);
  const balance = d.amountMinor + tops.reduce((s, t) => s + t.amountMinor, 0) + (d.capitalization === 'paid_out' ? 0 : credited);
  return {
    deposit: { ...d, startDate: String(d.startDate) },
    credits: credits.map((c) => ({ ...c, onDate: String(c.onDate) })),
    expected: exp,
    creditedMinor: credited,
    shortMinor: DP.depositShortfall(exp.dueByNowMinor, credited),
    balanceMinor: balance,
    daysLeft: Math.round((Date.parse(exp.maturity) - Date.parse(today)) / 86400000),
  };
}

export async function listDeposits(user: UserRow) {
  const { db } = await getDb();
  const rows = await db.select().from(S.deposits).where(eq(S.deposits.userId, user.id)).orderBy(asc(S.deposits.closedAt), desc(S.deposits.id));
  return Promise.all(rows.map((r) => depositDetail(user, r.id)));
}

export async function saveDeposit(auth: Auth, id: number | null, body: Record<string, unknown>) {
  const { db } = await getDb();
  const patch: Partial<typeof S.deposits.$inferInsert> = {};
  const has = (k: string) => body[k] !== undefined || id === null;
  if (has('bank')) patch.bank = v.reqStr(body.bank, 'bank', 60);
  if (has('currency')) patch.currency = v.currency(body.currency ?? 'UZS');
  if (has('amountMinor')) patch.amountMinor = v.reqAmount(body.amountMinor);
  if (has('ratePct')) patch.rateBp = Math.round(num(body.ratePct, 'ratePct', 200) * 100);
  if (has('termMonths')) patch.termMonths = v.reqInt(body.termMonths, 'termMonths', { min: 1, max: 360 });
  if (has('startDate')) patch.startDate = v.dayKeyValue(body.startDate ?? dayKey(new Date()), 'startDate') as string;
  if (has('capitalization')) patch.capitalization = v.oneOf(body.capitalization ?? 'monthly', ['monthly', 'end', 'paid_out'] as const, 'capitalization');
  if (body.accountId !== undefined) patch.accountId = body.accountId === null ? null : (await ownAccount(auth.userId, v.id(body.accountId, 'accountId'))).id;
  if (body.recordIncome !== undefined) patch.recordIncome = v.bool(body.recordIncome, 'recordIncome');
  if (body.closed !== undefined) patch.closedAt = v.bool(body.closed, 'closed') ? new Date() : null;
  if (id === null) {
    const [d] = await db.insert(S.deposits).values({ ...(patch as typeof S.deposits.$inferInsert), userId: auth.userId }).returning();
    return d;
  }
  const d = await ownDeposit(auth.userId, id);
  const [r] = await db.update(S.deposits).set(patch).where(eq(S.deposits.id, d.id)).returning();
  return r;
}

export async function deleteDeposit(auth: Auth, id: number) {
  const d = await ownDeposit(auth.userId, id);
  const { db } = await getDb();
  await db.delete(S.depositCredits).where(eq(S.depositCredits.depositId, d.id));
  await db.delete(S.deposits).where(eq(S.deposits.id, d.id));
  return { deleted: true };
}

/** Interest the bank credited (or a top-up / withdrawal). Interest can also be recorded as income. */
export async function addCredit(auth: Auth, id: number, body: Record<string, unknown>) {
  const d = await ownDeposit(auth.userId, id);
  const kind = v.oneOf(body.kind ?? 'interest', ['interest', 'topup', 'withdrawal'] as const, 'kind');
  const amount = v.reqAmount(body.amountMinor);
  const onDate = v.dayKeyValue(body.onDate, 'onDate', true) ?? dayKey(new Date());
  let operationId: number | null = null;
  if (kind === 'interest' && d.recordIncome && d.accountId) {
    const op = await createOperation(auth.userId, { type: 'income', amountMinor: amount, accountId: d.accountId, categoryId: await interestCategoryId(auth.userId, auth.user.lang), note: d.bank, occurredAt: new Date(`${onDate}T12:00:00+05:00`).toISOString() }, { auth });
    operationId = op.id;
  }
  const { db } = await getDb();
  await db.insert(S.depositCredits).values({ depositId: d.id, userId: auth.userId, onDate, kind, amountMinor: amount, operationId });
  return depositDetail(auth.user, d.id);
}

/** "Interest income" — the same category Islamic finance's riba clean-up looks at. */
async function interestCategoryId(userId: number, lang: string) {
  const { db } = await getDb();
  const [c] = await db.select().from(S.categories).where(and(eq(S.categories.userId, userId), eq(S.categories.key, 'interest'))).limit(1);
  if (c) return c.id;
  const { ISLAMIC_CATEGORIES } = await import('@/lib/islamic');
  const { defaultCategoryName } = await import('@/lib/categories');
  const def = ISLAMIC_CATEGORIES.find((x) => x.key === 'interest')!;
  const [made] = await db.insert(S.categories).values({ userId, kind: 'income', key: 'interest', name: defaultCategoryName(def, asLang(lang)), icon: def.icon, color: def.color, sort: 999 }).returning();
  return made.id;
}

/** Daily: 3 days before a deposit ends, a reminder (once). */
export async function depositReminders(now = new Date()) {
  const has = await (await import('./features')).checker();
  const today = dayKey(now);
  const { db } = await getDb();
  let n = 0;
  for (const d of await db.select().from(S.deposits).where(isNull(S.deposits.closedAt)).limit(2000)) {
    const end = DP.maturity(String(d.startDate), d.termMonths);
    const days = Math.round((Date.parse(end) - Date.parse(today)) / 86400000);
    if (days !== 3 || !(await claim(`dep:${d.id}:${end}`))) continue;
    const [u] = await db.select().from(S.users).where(eq(S.users.id, d.userId)).limit(1);
    if (!u || u.status !== 'active' || !u.botStarted || !has(u, 'wealth')) continue;
    await sendSafe(u.telegramId, msg(u.lang, 'dep_ends', { bank: esc(d.bank), date: end.split('-').reverse().join('.') }));
    n++;
  }
  return n;
}

// ───────────────────────────── Gold ─────────────────────────────

export interface GoldPrices {
  day: string;
  bars: { grams: number; saleMinor: number; buybackMinor: number }[];
  saleGramMinor: number; // per gram of 999.9 (from the largest bar)
  buybackGramMinor: number;
  source: 'cbu';
}

/** Reads the Central Bank's bar price table (sale and buy-back) from its page. Tests can replace it. */
let goldFetcher = async (): Promise<GoldPrices | null> => {
  const res = await fetch('https://cbu.uz/en/banknotes-coins/gold-bars/prices/', { signal: AbortSignal.timeout(20000), headers: { accept: 'text/html' } });
  if (!res.ok) throw new Error(`cbu ${res.status}`);
  return parseGoldTable(await res.text(), dayKey(new Date()));
};
export function setGoldFetcher(f: typeof goldFetcher) {
  goldFetcher = f;
}

export function parseGoldTable(html: string, day: string): GoldPrices | null {
  const i = html.indexOf('<table');
  if (i < 0) return null;
  const t = html.slice(i, html.indexOf('</table>', i));
  const cells = t
    .split(/<\/t[dh]>/i)
    .map((c) => c.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  const bars: GoldPrices['bars'] = [];
  for (let k = 0; k < cells.length; k++) {
    const g = /^(\d+)\s*(grams?|gramm|грамм)/i.exec(cells[k]);
    if (!g) continue;
    const money = (s: string | undefined) => Number((s ?? '').replace(/[^\d]/g, ''));
    const sale = money(cells[k + 1]);
    const buy = money(cells[k + 2]);
    if (sale > 0 && buy > 0) bars.push({ grams: Number(g[1]), saleMinor: sale * 100, buybackMinor: buy * 100 });
  }
  if (!bars.length) return null;
  const big = [...bars].sort((a, b) => b.grams - a.grams)[0];
  return { day, bars, saleGramMinor: Math.round(big.saleMinor / big.grams), buybackGramMinor: Math.round(big.buybackMinor / big.grams), source: 'cbu' };
}

export async function refreshGoldPrices() {
  const p = await goldFetcher();
  if (!p) throw new Error('gold table not found');
  await putSetting('gold_cbu', p);
  return p.bars.length;
}
export const goldPrices = () => getSetting<GoldPrices>('gold_cbu');

/**
 * Value of one item: bars at the Central Bank's sale / buy-back price per gram; jewellery and coins at the
 * buy-back price × fineness (an estimate — shops and pawnshops pay differently). Without Central Bank prices,
 * the world price (Islamic finance's metals) × fineness, marked "estimate".
 */
export async function goldValues(user: UserRow) {
  const { db } = await getDb();
  const items = await db.select().from(S.goldItems).where(and(eq(S.goldItems.userId, user.id), isNull(S.goldItems.soldAt))).orderBy(asc(S.goldItems.id));
  const cbu = await goldPrices();
  const { metals } = await import('./islamic');
  const m = await metals();
  const { convert } = await converter(user);
  const main = user.mainCurrency as Currency;
  const toMain = (uzs: number) => convert(Math.round(uzs), 'UZS', main) ?? 0;
  let total = 0;
  let pureGrams = 0;
  const list = items.map((it) => {
    const g = Number(it.grams);
    const pure = (g * it.fineness) / 1000;
    pureGrams += pure;
    let sale: number | null = null;
    let buy: number | null = null;
    let estimate = false;
    if (cbu) {
      // A bar of a weight the Central Bank sells is valued at that bar's own prices (small bars cost more per gram).
      const same = it.kind === 'bar' ? cbu.bars.find((b) => b.grams === g) : undefined;
      const purity = it.kind === 'bar' ? 1 : it.fineness / 999.9;
      sale = it.kind === 'bar' ? (same ? same.saleMinor : g * cbu.saleGramMinor) : null;
      buy = same ? same.buybackMinor : g * cbu.buybackGramMinor * purity;
      estimate = it.kind !== 'bar';
    } else if (m) {
      buy = pure * m.goldGram * 100;
      estimate = true;
    }
    const value = buy === null ? 0 : toMain(buy);
    total += value;
    return { ...it, boughtOn: it.boughtOn ? String(it.boughtOn) : null, pureGrams: Math.round(pure * 1000) / 1000, valueMinor: value, saleMinor: sale === null ? null : toMain(sale), estimate, gainMinor: it.paidMinor ? value - it.paidMinor : null };
  });
  return { items: list, totalMinor: total, pureGrams: Math.round(pureGrams * 1000) / 1000, prices: cbu ? { day: cbu.day, saleGramMinor: toMain(cbu.saleGramMinor), buybackGramMinor: toMain(cbu.buybackGramMinor), bars: cbu.bars.map((b) => ({ grams: b.grams, saleMinor: toMain(b.saleMinor), buybackMinor: toMain(b.buybackMinor) })) } : null };
}

export async function saveGold(auth: Auth, id: number | null, body: Record<string, unknown>) {
  const patch: Partial<typeof S.goldItems.$inferInsert> = {};
  const has = (k: string) => body[k] !== undefined || id === null;
  if (has('kind')) patch.kind = v.oneOf(body.kind ?? 'bar', ['bar', 'jewelry', 'coin'] as const, 'kind');
  if (body.name !== undefined) patch.name = v.str(body.name, 'name', { max: 60, optional: true });
  if (has('grams')) patch.grams = String(Math.round(num(body.grams, 'grams', 100000) * 1000) / 1000);
  if (has('fineness')) {
    const f = v.reqInt(body.fineness ?? 999, 'fineness', { min: 1, max: 1000 });
    if (![999, 958, 916, 875, 750, 585, 583, 500, 375].includes(f)) throw bad('invalid', { field: 'fineness' });
    patch.fineness = f;
  }
  if (body.paidMinor !== undefined) patch.paidMinor = v.amount(body.paidMinor, 'paidMinor', true);
  if (body.boughtOn !== undefined) patch.boughtOn = v.dayKeyValue(body.boughtOn, 'boughtOn', true);
  if (body.sold !== undefined) patch.soldAt = v.bool(body.sold, 'sold') ? new Date() : null;
  const { db } = await getDb();
  if (id === null) {
    const [g] = await db.insert(S.goldItems).values({ ...(patch as typeof S.goldItems.$inferInsert), userId: auth.userId }).returning();
    return g;
  }
  const [r] = await db.update(S.goldItems).set(patch).where(and(eq(S.goldItems.id, id), eq(S.goldItems.userId, auth.userId))).returning();
  if (!r) throw notFound();
  return r;
}

export async function deleteGold(auth: Auth, id: number) {
  const { db } = await getDb();
  const r = await db.delete(S.goldItems).where(and(eq(S.goldItems.id, id), eq(S.goldItems.userId, auth.userId))).returning();
  if (!r.length) throw notFound();
  return { deleted: true };
}

// ───────────────────────────── Property and valuables ─────────────────────────────

export async function listValuables(userId: number) {
  const { db } = await getDb();
  return db.select().from(S.valuables).where(and(eq(S.valuables.userId, userId), isNull(S.valuables.soldAt))).orderBy(asc(S.valuables.id));
}

export async function saveValuable(auth: Auth, id: number | null, body: Record<string, unknown>) {
  const patch: Partial<typeof S.valuables.$inferInsert> = { updatedAt: new Date() };
  const has = (k: string) => body[k] !== undefined || id === null;
  if (has('kind')) patch.kind = v.oneOf(body.kind ?? 'other', ['property', 'car', 'other'] as const, 'kind');
  if (has('name')) patch.name = v.reqStr(body.name, 'name', 60);
  if (has('valueMinor')) patch.valueMinor = v.reqAmount(body.valueMinor, 'valueMinor');
  if (has('currency')) patch.currency = v.currency(body.currency ?? 'UZS');
  if (body.sold !== undefined) patch.soldAt = v.bool(body.sold, 'sold') ? new Date() : null;
  const { db } = await getDb();
  if (id === null) {
    const [r] = await db.insert(S.valuables).values({ ...(patch as typeof S.valuables.$inferInsert), userId: auth.userId }).returning();
    return r;
  }
  const [r] = await db.update(S.valuables).set(patch).where(and(eq(S.valuables.id, id), eq(S.valuables.userId, auth.userId))).returning();
  if (!r) throw notFound();
  return r;
}

export async function deleteValuable(auth: Auth, id: number) {
  const { db } = await getDb();
  const r = await db.delete(S.valuables).where(and(eq(S.valuables.id, id), eq(S.valuables.userId, auth.userId))).returning();
  if (!r.length) throw notFound();
  return { deleted: true };
}

// ───────────────────────────── Net worth ─────────────────────────────

/** Everything you have minus everything you owe, in the main currency, by part. */
export async function netWorth(user: UserRow) {
  const { convert } = await converter(user);
  const main = user.mainCurrency as Currency;
  const c = (m: number, cur: string) => convert(m, cur as Currency, main) ?? 0;
  const accts = (await listAccounts(user.id)).filter((a) => !a.archived);
  const accounts = accts.reduce((s, a) => s + Math.max(0, c(a.balanceMinor, a.currency)), 0);
  const overdrawn = accts.reduce((s, a) => s + Math.max(0, -c(a.balanceMinor, a.currency)), 0);
  const deps = (await listDeposits(user)).filter((d) => !d.deposit.closedAt && !d.deposit.accountId);
  const deposits = deps.reduce((s, d) => s + c(d.balanceMinor, d.deposit.currency), 0);
  const gold = (await goldValues(user)).totalMinor;
  const valuables = (await listValuables(user.id)).reduce((s, x) => s + c(x.valueMinor, x.currency), 0);
  const { listDebts } = await import('./plan');
  const debts = (await listDebts(user.id)).filter((d) => !d.settledAt);
  const owedToMe = debts.filter((d) => d.direction === 'owed_to_me').reduce((s, d) => s + c(d.remainingMinor, d.currency), 0);
  const iOwe = debts.filter((d) => d.direction === 'i_owe').reduce((s, d) => s + c(d.remainingMinor, d.currency), 0);
  const { loansForDebtPlan } = await import('./loans');
  const { allowed } = await import('./features');
  const loans = (await allowed(user, 'loans')) ? (await loansForDebtPlan(user)).reduce((s, l) => s + l.balanceMinor, 0) : 0;
  const assets = accounts + deposits + gold + valuables + owedToMe;
  const owe = iOwe + loans + overdrawn;
  return { assetsMinor: assets, debtsMinor: owe, netMinor: assets - owe, parts: { accounts, deposits, gold, valuables, owedToMe, iOwe, loans, overdrawn } };
}

export async function netWorthHistory(user: UserRow) {
  const { db } = await getDb();
  const rows = await db.select().from(S.networthSnapshots).where(eq(S.networthSnapshots.userId, user.id)).orderBy(desc(S.networthSnapshots.month)).limit(24);
  const now = await netWorth(user);
  return { now, months: rows.reverse().map((r) => ({ month: r.month, netMinor: r.assetsMinor - r.debtsMinor, assetsMinor: r.assetsMinor, debtsMinor: r.debtsMinor })) };
}

/** Daily: on the 1st, a snapshot for everyone active (once per month). */
export async function netWorthSnapshots(now = new Date(), budgetMs = 20000) {
  const mk = monthKey(now);
  const { db } = await getDb();
  const people = await db.select().from(S.users).where(eq(S.users.status, 'active'));
  const started = Date.now();
  let n = 0;
  for (const u of people) {
    if (Date.now() - started > budgetMs) break;
    const [has] = await db.select({ id: S.networthSnapshots.id }).from(S.networthSnapshots).where(and(eq(S.networthSnapshots.userId, u.id), eq(S.networthSnapshots.month, mk))).limit(1);
    if (has) continue;
    const w = await netWorth(u);
    await db.insert(S.networthSnapshots).values({ userId: u.id, month: mk, assetsMinor: w.assetsMinor, debtsMinor: w.debtsMinor, parts: w.parts }).onConflictDoNothing();
    n++;
  }
  return n;
}

// ───────────────────────────── Inflation check ─────────────────────────────

/** Official monthly inflation (% change of prices over the month), entered by the owner. */
export interface InflationMonth {
  month: string; // YYYY-MM
  pct: number; // month-on-month, e.g. 0.6
}
export async function officialInflation(): Promise<{ months: InflationMonth[]; url: string | null }> {
  return (await getSetting<{ months: InflationMonth[]; url: string | null }>('inflation_official')) ?? { months: [], url: null };
}

export async function setInflation(body: Record<string, unknown>) {
  const cur = await officialInflation();
  const month = v.reqStr(body.month, 'month', 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw bad('invalid', { field: 'month' });
  const raw = typeof body.pct === 'number' ? body.pct : Number(String(body.pct ?? '').replace(',', '.'));
  if (!Number.isFinite(raw) || raw < -20 || raw > 50) throw bad('invalid', { field: 'pct' });
  const months = [...cur.months.filter((m) => m.month !== month), { month, pct: Math.round(raw * 100) / 100 }].sort((a, b) => a.month.localeCompare(b.month)).slice(-60);
  const url = body.url !== undefined ? v.str(body.url, 'url', { max: 300, optional: true }) : cur.url;
  if (url && !/^https:\/\//.test(url)) throw bad('invalid', { field: 'url' });
  await putSetting('inflation_official', { months, url });
  return { months, url };
}

/**
 * What prices did to your money this year: cumulative inflation since January (from the monthly figures),
 * your so'm savings in today's buying power, a dollar kept since January, and your own spending's growth.
 */
export async function inflationCheck(user: UserRow, now = new Date()) {
  const off = await officialInflation();
  const p = tashkentParts(now);
  const year = String(p.year);
  const months = off.months.filter((m) => m.month.startsWith(year));
  const factor = months.reduce((f, m) => f * (1 + m.pct / 100), 1);
  const yearPct = Math.round((factor - 1) * 1000) / 10;
  // Only so'm loses value to so'm inflation: so'm accounts and so'm deposits (in the main currency).
  const { convert } = await converter(user);
  const toMain = (m: number) => convert(m, 'UZS', user.mainCurrency as Currency) ?? 0;
  const uzsAccounts = (await listAccounts(user.id)).filter((a) => !a.archived && a.currency === 'UZS').reduce((s, a) => s + Math.max(0, a.balanceMinor), 0);
  const uzsDeposits = (await listDeposits(user)).filter((d) => !d.deposit.closedAt && !d.deposit.accountId && d.deposit.currency === 'UZS').reduce((s, d) => s + d.balanceMinor, 0);
  const savings = toMain(uzsAccounts + uzsDeposits);
  // A dollar kept since 1 January: its so'm value now vs then (Central Bank rates), after inflation.
  const { db } = await getDb();
  const [startRate] = await db.select().from(S.rates).where(and(eq(S.rates.currency, 'USD'), gte(S.rates.day, `${year}-01-01`))).orderBy(asc(S.rates.day)).limit(1);
  const [nowRate] = await db.select().from(S.rates).where(eq(S.rates.currency, 'USD')).orderBy(desc(S.rates.day)).limit(1);
  const usdChange = startRate && nowRate && String(startRate.day) !== String(nowRate.day) ? Math.round((Number(nowRate.uzsPerUnit) / Number(startRate.uzsPerUnit) - 1) * 1000) / 10 : null;
  // Your own spending: this year's months vs the same months last year.
  const { operationsInMain } = await import('./money');
  const main = user.mainCurrency as Currency;
  const startThis = tashkentMidnight(p.year, 1, 1);
  const startLast = tashkentMidnight(p.year - 1, 1, 1);
  const sameLast = tashkentMidnight(p.year - 1, p.month, p.day);
  const thisYear = (await operationsInMain(user.id, main, startThis, now)).ops.filter((o) => o.type === 'expense').reduce((s, o) => s + o.main, 0);
  const lastYear = (await operationsInMain(user.id, main, startLast, sameLast)).ops.filter((o) => o.type === 'expense').reduce((s, o) => s + o.main, 0);
  return {
    months: months.length,
    lastMonth: months[months.length - 1]?.month ?? null,
    yearPct: months.length ? yearPct : null,
    url: off.url,
    savingsMinor: savings,
    savingsRealMinor: months.length ? Math.round(savings / factor) : null,
    lostMinor: months.length ? savings - Math.round(savings / factor) : null,
    usdChangePct: usdChange,
    usdRealPct: usdChange === null || !months.length ? null : Math.round(((1 + usdChange / 100) / factor - 1) * 1000) / 10,
    spendingGrowthPct: lastYear > 0 ? Math.round((thisYear / lastYear - 1) * 1000) / 10 : null,
  };
}

