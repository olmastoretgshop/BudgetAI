import { and, asc, eq, gte, inArray, isNull, lte } from 'drizzle-orm';
import { getDb } from '@/db';
import * as S from '@/db/schema';
import { dayKey, dayKeyToDate, monthDay, monthKey, tashkentMidnight, tashkentParts } from '@/lib/dates';
import { formatMoney, type Currency } from '@/lib/money';
import { claim } from './store';
import type { Auth, UserRow } from './auth';
import { asLang, msg } from './messages';
import { createOperation, listCategories, operationsInMain, ownAccount } from './money';
import { bad, notFound } from './router';
import { esc, sendSafe, tg } from './telegram';
import { openAppKeyboard } from './users';
import * as v from './validate';

/**
 * Stage K: the household side — utility meters (readings, bills, unusual jumps), the money calendar (every due
 * date in one place), subscriptions (yearly total, "remind me to cancel"), and the month / year in review.
 */
const fmt = (m: number, cur: string, lang: string) => esc(formatMoney(m, cur as Currency, asLang(lang)));
const prevMonth = (k: string, back = 1) => {
  const [y, m] = k.split('-').map(Number);
  const t = y * 12 + (m - 1) - back;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
};

// ───────────────────────────── Utility meters ─────────────────────────────

async function ownMeter(userId: number, id: number) {
  const { db } = await getDb();
  const [m] = await db.select().from(S.meters).where(and(eq(S.meters.id, id), eq(S.meters.userId, userId))).limit(1);
  if (!m) throw notFound();
  return m;
}

/**
 * Usage per month = this reading − last month's; cost per unit = bill ÷ usage. A jump = usage over 1.5× the
 * average of the previous 3 months (and, if known, over 1.3× the same month last year).
 */
export function meterMonths(rows: { month: string; reading: number; billMinor: number | null }[]) {
  const sorted = [...rows].sort((a, b) => a.month.localeCompare(b.month));
  const out = sorted.map((r, i) => {
    const prev = sorted[i - 1];
    const usage = prev && prev.month === prevMonth(r.month) ? Math.round((r.reading - prev.reading) * 1000) / 1000 : null;
    return { month: r.month, reading: r.reading, billMinor: r.billMinor, usage, unitCostMinor: usage && usage > 0 && r.billMinor ? Math.round(r.billMinor / usage) : null, jump: false, jumpPct: null as number | null };
  });
  out.forEach((r, i) => {
    if (r.usage === null) return;
    const before = out.slice(Math.max(0, i - 3), i).map((x) => x.usage).filter((x): x is number => x !== null && x > 0);
    if (before.length < 2) return;
    const avg = before.reduce((s, x) => s + x, 0) / before.length;
    const lastYear = out.find((x) => x.month === prevMonth(r.month, 12))?.usage ?? null;
    if (r.usage > avg * 1.5 && (lastYear === null || r.usage > lastYear * 1.3)) {
      r.jump = true;
      r.jumpPct = Math.round((r.usage / avg - 1) * 100);
    }
  });
  return out;
}

export async function listMeters(user: UserRow) {
  const { db } = await getDb();
  const ms = await db.select().from(S.meters).where(and(eq(S.meters.userId, user.id), eq(S.meters.archived, false))).orderBy(asc(S.meters.id));
  if (!ms.length) return [];
  const rs = await db.select().from(S.meterReadings).where(inArray(S.meterReadings.meterId, ms.map((m) => m.id)));
  const now = monthKey(new Date());
  return ms.map((m) => {
    const months = meterMonths(rs.filter((r) => r.meterId === m.id).map((r) => ({ month: r.month, reading: Number(r.reading), billMinor: r.billMinor }))).slice(-13);
    const last = months[months.length - 1] ?? null;
    return { ...m, months, last, readThisMonth: last?.month === now, yearBillMinor: months.filter((x) => x.month > prevMonth(now, 12)).reduce((s, x) => s + (x.billMinor ?? 0), 0) };
  });
}

export async function saveMeter(auth: Auth, id: number | null, body: Record<string, unknown>) {
  const patch: Partial<typeof S.meters.$inferInsert> = {};
  const has = (k: string) => body[k] !== undefined || id === null;
  if (has('kind')) patch.kind = v.oneOf(body.kind ?? 'electricity', ['electricity', 'gas', 'water', 'heating', 'other'] as const, 'kind');
  if (has('name')) patch.name = v.reqStr(body.name, 'name', 40);
  if (has('unit')) patch.unit = v.reqStr(body.unit ?? 'kWh', 'unit', 10);
  if (body.remindDay !== undefined) patch.remindDay = body.remindDay === null ? null : v.reqInt(body.remindDay, 'remindDay', { min: 1, max: 28 });
  if (body.archived !== undefined) patch.archived = v.bool(body.archived, 'archived');
  const { db } = await getDb();
  if (id === null) {
    const n = (await db.select({ id: S.meters.id }).from(S.meters).where(and(eq(S.meters.userId, auth.userId), eq(S.meters.archived, false)))).length;
    if (n >= 12) throw bad('too_many');
    const [m] = await db.insert(S.meters).values({ ...(patch as typeof S.meters.$inferInsert), userId: auth.userId }).returning();
    return m;
  }
  const m = await ownMeter(auth.userId, id);
  const [r] = await db.update(S.meters).set(patch).where(eq(S.meters.id, m.id)).returning();
  return r;
}

/** A month's reading (and bill). The bill can be recorded as an expense in "Bills". */
export async function saveReading(auth: Auth, id: number, body: Record<string, unknown>) {
  const m = await ownMeter(auth.userId, id);
  const month = v.reqStr(body.month ?? monthKey(new Date()), 'month', 7);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw bad('invalid', { field: 'month' });
  const n = typeof body.reading === 'number' ? body.reading : Number(String(body.reading ?? '').replace(/\s/g, '').replace(',', '.'));
  if (!Number.isFinite(n) || n < 0 || n > 1e9) throw bad('invalid', { field: 'reading' });
  const bill = body.billMinor === undefined || body.billMinor === null || body.billMinor === '' ? null : v.reqAmount(body.billMinor, 'billMinor');
  const { db } = await getDb();
  const all = await db.select().from(S.meterReadings).where(eq(S.meterReadings.meterId, m.id));
  const prev = all.find((r) => r.month === prevMonth(month));
  if (prev && Number(prev.reading) > n) throw bad('reading_lower');
  const same = all.find((r) => r.month === month);
  let operationId: number | null = null;
  let currency = auth.user.mainCurrency;
  // The bill is recorded once a month (saving the reading again doesn't record it twice).
  if (bill && body.accountId && !same?.operationId) {
    const account = await ownAccount(auth.userId, v.id(body.accountId, 'accountId'));
    currency = account.currency;
    const bills = (await listCategories(auth.userId)).find((c) => c.key === 'bills' && c.kind === 'expense');
    const op = await createOperation(auth.userId, { type: 'expense', amountMinor: bill, accountId: account.id, categoryId: bills?.id ?? null, note: m.name }, { auth });
    operationId = op.id;
  }
  await db
    .insert(S.meterReadings)
    .values({ meterId: m.id, userId: auth.userId, month, reading: String(n), billMinor: bill, currency, operationId })
    .onConflictDoUpdate({ target: [S.meterReadings.meterId, S.meterReadings.month], set: { reading: String(n), billMinor: bill, ...(operationId ? { operationId, currency } : {}) } });
  return (await listMeters(auth.user)).find((x) => x.id === m.id);
}

/** Tick: on a meter's reminder day, "time to read the meter" (once a month). */
export async function meterReminders(now = new Date()) {
  const has = await (await import('./features')).checker();
  const p = tashkentParts(now);
  if (p.hour < 10) return 0;
  const mk = monthKey(now);
  const { db } = await getDb();
  let n = 0;
  for (const m of await db.select().from(S.meters).where(and(eq(S.meters.archived, false), eq(S.meters.remindDay, p.day))).limit(2000)) {
    if (!(await claim(`meter:${m.id}:${mk}`))) continue;
    const [u] = await db.select().from(S.users).where(eq(S.users.id, m.userId)).limit(1);
    if (!u || u.status !== 'active' || !u.botStarted || !has(u, 'utilities')) continue;
    await sendSafe(u.telegramId, msg(u.lang, 'meter_read', { name: esc(m.name) }), { reply_markup: await openAppKeyboard(u.lang, 'utilities') });
    n++;
  }
  return n;
}

// ───────────────────────────── Money calendar ─────────────────────────────

export interface CalItem {
  date: string;
  kind: 'pay_day' | 'recurring' | 'loan' | 'deposit' | 'big_cost' | 'debt' | 'pocket' | 'gap' | 'wish' | 'meter';
  title: string;
  amountMinor: number | null;
  currency: string | null;
  sign: 1 | -1 | 0;
}

/** Every due date in [from, to): regular payments, loans, deposits ending, big costs, debts, pocket money, gap turns… */
export async function calendarItems(user: UserRow, from: string, to: string): Promise<CalItem[]> {
  const { db } = await getDb();
  const out: CalItem[] = [];
  const add = (x: CalItem) => {
    if (x.date >= from && x.date < to) out.push(x);
  };
  const months: [number, number][] = [];
  for (let k = monthKey(dayKeyToDate(from)); k <= monthKey(dayKeyToDate(to)); k = prevMonth(k, -1)) months.push(k.split('-').map(Number) as [number, number]);

  // Change 21: only what this person has (a hidden feature's dates are left out).
  const { checker } = await import('./features');
  const has = await checker();
  // Pay days.
  const { cleanPay } = await import('@/lib/paydays');
  const pay = cleanPay(has(user, 'paydays') ? user.payCfg : null);
  if (pay.mode === 'two') for (const [y, m] of months) pay.days.forEach((d, i) => add({ date: monthDay(y, m, d), kind: 'pay_day', title: i === 0 ? 'advance' : 'salary', amountMinor: pay.amounts[i] ?? null, currency: user.mainCurrency, sign: 1 }));
  // Regular payments and income.
  for (const r of await db.select().from(S.recurring).where(and(eq(S.recurring.userId, user.id), eq(S.recurring.active, true)))) {
    for (const [y, m] of months) {
      const d = monthDay(y, m, r.dayOfMonth);
      if (d >= String(r.nextDate)) add({ date: d, kind: 'recurring', title: r.note, amountMinor: r.amountMinor, currency: r.currency, sign: r.type === 'income' ? 1 : -1 });
    }
  }
  // Loans: the unpaid payments.
  const { loansDueBetween } = await import('./loans');
  if (has(user, 'loans')) for (const it of (await loansDueBetween(user, from, to)).items) add({ date: it.due, kind: 'loan', title: it.lender, amountMinor: it.amountMinor, currency: it.currency, sign: -1 });
  // Deposits ending.
  const { maturity } = await import('@/lib/deposits');
  if (has(user, 'wealth')) for (const d of await db.select().from(S.deposits).where(and(eq(S.deposits.userId, user.id), isNull(S.deposits.closedAt)))) add({ date: maturity(String(d.startDate), d.termMonths), kind: 'deposit', title: d.bank, amountMinor: null, currency: d.currency, sign: 1 });
  // Big costs, debts, wishes.
  if (has(user, 'tools')) for (const b of await db.select().from(S.bigCosts).where(and(eq(S.bigCosts.userId, user.id), eq(S.bigCosts.archived, false)))) add({ date: String(b.dueDate), kind: 'big_cost', title: b.name || b.kind, amountMinor: b.amountMinor, currency: b.currency, sign: -1 });
  for (const d of await db.select().from(S.debts).where(and(eq(S.debts.userId, user.id), isNull(S.debts.settledAt)))) if (d.dueDate) add({ date: String(d.dueDate), kind: 'debt', title: d.person, amountMinor: d.amountMinor, currency: d.currency, sign: d.direction === 'i_owe' ? -1 : 1 });
  if (has(user, 'tools')) for (const w of await db.select().from(S.wishes).where(and(eq(S.wishes.userId, user.id), eq(S.wishes.status, 'waiting')))) add({ date: String(w.decideOn), kind: 'wish', title: w.name, amountMinor: w.priceMinor, currency: w.currency, sign: 0 });
  // Meter reading days.
  if (has(user, 'utilities')) for (const m of await db.select().from(S.meters).where(and(eq(S.meters.userId, user.id), eq(S.meters.archived, false)))) if (m.remindDay) for (const [y, mo] of months) add({ date: monthDay(y, mo, m.remindDay), kind: 'meter', title: m.name, amountMinor: null, currency: null, sign: 0 });
  // Family and friends: pocket money the person gives, gap turns in their groups.
  const mine = await db.select().from(S.circleMembers).where(and(eq(S.circleMembers.userId, user.id), isNull(S.circleMembers.leftAt)));
  const circleIds = mine.map((m) => m.circleId);
  if (circleIds.length && has(user, 'together')) {
    for (const a of await db.select().from(S.allowances).where(and(inArray(S.allowances.circleId, circleIds), eq(S.allowances.active, true), eq(S.allowances.createdBy, user.id)))) {
      const [child] = await db.select().from(S.circleMembers).where(eq(S.circleMembers.id, a.childMember)).limit(1);
      let d = String(a.nextDate);
      for (let k = 0; k < 10 && d < to; k++) {
        add({ date: d, kind: 'pocket', title: child?.name ?? '', amountMinor: a.amountMinor, currency: null, sign: -1 });
        const dd = dayKeyToDate(d);
        if (a.period === 'weekly') d = dayKey(new Date(dd.getTime() + 7 * 86400000));
        else {
          const [y, m] = d.split('-').map(Number);
          d = monthDay(y, m + 1, a.dayNo);
        }
      }
    }
    const { gapRoundDate } = await import('./friends');
    for (const g of await db.select().from(S.gaps).where(and(inArray(S.gaps.circleId, circleIds), isNull(S.gaps.stoppedAt)))) {
      const order = g.order as number[];
      for (let r = 0; r < order.length; r++) {
        const d = gapRoundDate(g, r);
        if (d >= from && d < to) {
          const [who] = await db.select().from(S.circleMembers).where(eq(S.circleMembers.id, order[r])).limit(1);
          add({ date: d, kind: 'gap', title: `${g.name} → ${who?.name ?? ''}`, amountMinor: g.amountMinor, currency: null, sign: -1 });
        }
      }
    }
  }
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.kind.localeCompare(b.kind));
}

// ───────────────────────────── Subscriptions ─────────────────────────────

export async function subscriptionList(user: UserRow) {
  const { insights } = await import('./insights');
  const subs = (await insights(user)).subscriptions;
  const { db } = await getDb();
  const marks = await db.select().from(S.subscriptionMarks).where(eq(S.subscriptionMarks.userId, user.id));
  const items = subs.map((s) => {
    const m = marks.find((x) => x.key === s.key);
    return { ...s, status: (m?.status ?? null) as 'keep' | 'ignore' | 'cancel' | null, remindOn: m?.remindOn ? String(m.remindOn) : null };
  });
  const counted = items.filter((x) => x.status !== 'ignore');
  return { items, monthlyMinor: counted.reduce((s, x) => s + x.amount, 0), yearlyMinor: counted.reduce((s, x) => s + x.amount * 12, 0) };
}

export async function markSubscription(auth: Auth, body: Record<string, unknown>) {
  const key = v.reqStr(body.key, 'key', 120);
  const status = v.oneOf(body.status, ['keep', 'ignore', 'cancel', 'clear'] as const, 'status');
  const { db } = await getDb();
  if (status === 'clear') {
    await db.delete(S.subscriptionMarks).where(and(eq(S.subscriptionMarks.userId, auth.userId), eq(S.subscriptionMarks.key, key)));
    return subscriptionList(auth.user);
  }
  const remindOn = status === 'cancel' ? (v.dayKeyValue(body.remindOn, 'remindOn', true) ?? dayKey(new Date(Date.now() + 3 * 86400000))) : null;
  await db
    .insert(S.subscriptionMarks)
    .values({ userId: auth.userId, key, status, remindOn })
    .onConflictDoUpdate({ target: [S.subscriptionMarks.userId, S.subscriptionMarks.key], set: { status, remindOn } });
  return subscriptionList(auth.user);
}

/** Tick: "remember to cancel …" on the chosen day (once). */
export async function subscriptionReminders(now = new Date()) {
  const has = await (await import('./features')).checker();
  if (tashkentParts(now).hour < 10) return 0;
  const today = dayKey(now);
  const { db } = await getDb();
  let n = 0;
  for (const m of await db.select().from(S.subscriptionMarks).where(and(eq(S.subscriptionMarks.status, 'cancel'), lte(S.subscriptionMarks.remindOn, today))).limit(1000)) {
    if (!(await claim(`subcancel:${m.id}:${String(m.remindOn)}`))) continue;
    const [u] = await db.select().from(S.users).where(eq(S.users.id, m.userId)).limit(1);
    if (!u || u.status !== 'active' || !u.botStarted || !has(u, 'subscriptions')) continue;
    await sendSafe(u.telegramId, msg(u.lang, 'sub_cancel', { name: esc(m.key.replace(/^#/, '')) }));
    n++;
  }
  return n;
}

// ───────────────────────────── Month and year in review ─────────────────────────────

async function periodStats(user: UserRow, from: Date, to: Date) {
  const main = user.mainCurrency as Currency;
  const { ops } = await operationsInMain(user.id, main, from, to);
  const income = ops.filter((o) => o.type === 'income').reduce((s, o) => s + o.main, 0);
  const spent = ops.filter((o) => o.type === 'expense').reduce((s, o) => s + o.main, 0);
  const byCat = new Map<number, number>();
  for (const o of ops) if (o.type === 'expense' && o.categoryId) byCat.set(o.categoryId, (byCat.get(o.categoryId) ?? 0) + o.main);
  const cats = await listCategories(user.id);
  const top = [...byCat.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, amount]) => ({ name: cats.find((c) => c.id === id)?.name ?? '', amount }));
  const biggest = ops.filter((o) => o.type === 'expense').sort((a, b) => b.main - a.main)[0] ?? null;
  return { incomeMinor: income, spentMinor: spent, savedMinor: income - spent, savingsRate: income > 0 ? Math.round(((income - spent) / income) * 100) : null, top, biggest: biggest ? { note: biggest.note, amountMinor: biggest.main } : null, records: ops.length };
}

export async function monthReview(user: UserRow, month: string) {
  const [y, m] = month.split('-').map(Number);
  const from = tashkentMidnight(y, m, 1);
  const to = tashkentMidnight(y, m + 1, 1);
  const s = await periodStats(user, from, to);
  const prev = await periodStats(user, tashkentMidnight(y, m - 1, 1), from);
  const { db } = await getDb();
  const snaps = await db.select().from(S.networthSnapshots).where(and(eq(S.networthSnapshots.userId, user.id), inArray(S.networthSnapshots.month, [month, prevMonth(month, -1)])));
  const a = snaps.find((x) => x.month === month);
  const b = snaps.find((x) => x.month === prevMonth(month, -1));
  const lessons = (await db.select().from(S.lessonProgress).where(and(eq(S.lessonProgress.userId, user.id), gte(S.lessonProgress.doneAt, from)))).filter((l) => l.doneAt && l.doneAt < to).length;
  return {
    month,
    ...s,
    spentChangePct: prev.spentMinor > 0 ? Math.round((s.spentMinor / prev.spentMinor - 1) * 100) : null,
    netWorthChangeMinor: a && b ? b.assetsMinor - b.debtsMinor - (a.assetsMinor - a.debtsMinor) : null,
    lessons,
  };
}

export async function yearReview(user: UserRow, year: number) {
  const from = tashkentMidnight(year, 1, 1);
  const to = tashkentMidnight(year + 1, 1, 1);
  const s = await periodStats(user, from, to < new Date() ? to : new Date());
  const { db } = await getDb();
  const monthly: { month: string; spent: number; saved: number }[] = [];
  for (let m = 1; m <= 12; m++) {
    const a = tashkentMidnight(year, m, 1);
    if (a > new Date()) break;
    const st = await periodStats(user, a, tashkentMidnight(year, m + 1, 1));
    monthly.push({ month: `${year}-${String(m).padStart(2, '0')}`, spent: st.spentMinor, saved: st.savedMinor });
  }
  const best = [...monthly].filter((x) => x.saved > 0).sort((a, b) => b.saved - a.saved)[0] ?? null;
  const lessons = (await db.select().from(S.lessonProgress).where(and(eq(S.lessonProgress.userId, user.id), gte(S.lessonProgress.doneAt, from)))).filter((l) => l.doneAt && l.doneAt < to).length;
  const goals = (await db.select().from(S.goals).where(eq(S.goals.userId, user.id))).length;
  const snaps = await db.select().from(S.networthSnapshots).where(and(eq(S.networthSnapshots.userId, user.id), gte(S.networthSnapshots.month, `${year}-01`))).orderBy(asc(S.networthSnapshots.month));
  const { netWorth } = await import('./wealth');
  const nowW = await netWorth(user);
  const first = snaps[0];
  return { year, ...s, monthly, bestMonth: best?.month ?? null, lessons, goals, netWorthStartMinor: first ? first.assetsMinor - first.debtsMinor : null, netWorthNowMinor: nowW.netMinor };
}

/** Tick: the 1st (from 10:00) — last month in review; 31 December (from 19:00) — the year in review. Each once. */
export async function reviewMessages(now = new Date(), budgetMs = 15000) {
  const p = tashkentParts(now);
  const monthly = p.day === 1 && p.hour >= 10;
  const yearly = p.month === 12 && p.day === 31 && p.hour >= 19;
  if (!monthly && !yearly) return 0;
  const { db } = await getDb();
  const people = await db.select().from(S.users).where(and(eq(S.users.status, 'active'), eq(S.users.botStarted, true), eq(S.users.notifyWeekly, true)));
  const started = Date.now();
  const last = prevMonth(monthKey(now));
  let n = 0;
  const has = await (await import('./features')).checker();
  for (const u of people.filter((x) => has(x, 'reviews'))) {
    if (Date.now() - started > budgetMs) break;
    const cur = u.mainCurrency;
    if (monthly && (await claim(`mreview:${u.id}:${last}`))) {
      const r = await monthReview(u, last);
      if (r.records > 0) {
        const change = r.spentChangePct === null ? '' : msg(u.lang, r.spentChangePct > 0 ? 'mr_more' : 'mr_less', { pct: Math.abs(r.spentChangePct) });
        await sendSafe(
          u.telegramId,
          msg(u.lang, 'month_review', { income: fmt(r.incomeMinor, cur, u.lang), spent: fmt(r.spentMinor, cur, u.lang), saved: fmt(r.savedMinor, cur, u.lang), top: esc(r.top[0]?.name ?? '—'), change }),
          { reply_markup: await openAppKeyboard(u.lang, 'review') },
        );
        n++;
      }
    }
    if (yearly && (await claim(`yreview:${u.id}:${p.year}`))) {
      const r = await yearReview(u, p.year);
      if (r.records > 0) {
        await sendSafe(u.telegramId, msg(u.lang, 'year_review', { year: p.year, saved: fmt(r.savedMinor, cur, u.lang), spent: fmt(r.spentMinor, cur, u.lang) }), { reply_markup: await openAppKeyboard(u.lang, 'year') });
        n++;
      }
    }
  }
  return n;
}

/** The person's year-in-review picture (drawn in the app) sent to their own chat, to keep and share. */
export async function sendReviewImage(auth: Auth, body: Record<string, unknown>) {
  const b64 = typeof body.image === 'string' ? body.image.replace(/^data:image\/(png|jpeg);base64,/, '') : '';
  if (!b64 || !/^[A-Za-z0-9+/=]+$/.test(b64)) throw bad('invalid', { field: 'image' });
  const bytes = Buffer.from(b64, 'base64');
  if (bytes.length > 3_000_000) throw bad('too_large');
  if (!auth.user.botStarted) throw bad('start_bot_first');
  await tg('sendPhoto', { chat_id: auth.user.telegramId, caption: msg(auth.user.lang, 'review_photo') }, { field: 'photo', name: 'puldon-review.jpg', bytes, mime: 'image/jpeg' });
  return { sent: true };
}

