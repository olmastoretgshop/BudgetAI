import type { Currency } from '@/lib/money';
import { addDays, dayKey, startOfDay, tashkentMidnight, tashkentParts } from '@/lib/dates';
import type { UserRow } from './auth';
import { listAccounts, listCategories, operationsInMain } from './money';
import { listBudgets, listDebts } from './plan';
import { converter } from './rates';

/**
 * "More insights" — the analytics money apps are known for (Revolut, Monzo, Wallet, Empower, YNAB…),
 * computed from the person's own records only:
 * - financial health score 0–100 (savings rate, emergency cushion, budgets kept, debt load) and the factor to work on;
 * - cash flow for 6 months (income, spending, net, savings rate) and net worth at the end of each month;
 * - runway: how many days your money lasts at your usual spending;
 * - this month as a calendar heatmap; spending by weekday; categories rising / falling;
 * - repeated payments that look like subscriptions; unusually large expenses; top places; currency mix.
 */

type Op = { id: number; type: 'expense' | 'income'; main: number; categoryId: number | null; occurredAt: Date; note: string | null };

const clamp = (n: number, a = 0, b = 100) => Math.max(a, Math.min(b, n));
const median = (xs: number[]) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
/** The key used to group repeated payments: the note (or the category when there is no note). */
const payKey = (o: Op) => (o.note ?? '').trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 40) || `#${o.categoryId ?? 0}`;

export async function insights(user: UserRow, now = new Date()) {
  const main = user.mainCurrency as Currency;
  const p = tashkentParts(now);
  const months = Array.from({ length: 6 }, (_, i) => {
    const k = 5 - i;
    const start = tashkentMidnight(p.year, p.month - k, 1);
    const end = tashkentMidnight(p.year, p.month - k + 1, 1);
    const sp = tashkentParts(start);
    return { key: `${sp.year}-${String(sp.month).padStart(2, '0')}`, start, end, current: k === 0 };
  });
  const from = months[0].start;
  const { ops: raw, ratesDay } = await operationsInMain(user.id, main, from, new Date(now.getTime() + 1));
  const ops = raw as Op[];

  // ── cash flow and net worth ──
  const flow = months.map((m) => {
    const inM = ops.filter((o) => o.occurredAt >= m.start && o.occurredAt < m.end);
    const income = sum(inM.filter((o) => o.type === 'income').map((o) => o.main));
    const expense = sum(inM.filter((o) => o.type === 'expense').map((o) => o.main));
    return { month: m.key, current: m.current, income, expense, net: income - expense, savingsRate: income > 0 ? Math.round(((income - expense) / income) * 100) : null };
  });
  const { convert } = await converter(user);
  const accounts = (await listAccounts(user.id)).filter((a) => !a.archived);
  let total = 0;
  const byCurrency = new Map<string, number>();
  for (const a of accounts) {
    const c = convert(a.balanceMinor, a.currency as Currency, main) ?? 0;
    total += c;
    byCurrency.set(a.currency, (byCurrency.get(a.currency) ?? 0) + c);
  }
  // Going back month by month: the end of an earlier month = today − what came in and went out since.
  const netWorth: { month: string; total: number }[] = [];
  let running = total;
  for (let i = months.length - 1; i >= 0; i--) {
    netWorth.unshift({ month: months[i].key, total: running });
    running -= flow[i].net;
  }

  // ── usual spending ──
  const d90 = addDays(startOfDay(now), -90);
  const exp90 = ops.filter((o) => o.type === 'expense' && o.occurredAt >= d90);
  const avgDaily = sum(exp90.map((o) => o.main)) / 90;
  const fullMonths = flow.filter((f) => !f.current);
  const last3 = fullMonths.slice(-3);
  const avgMonthlyExpense = last3.length ? sum(last3.map((f) => f.expense)) / last3.length : avgDaily * 30;
  const avgMonthlyIncome = last3.length ? sum(last3.map((f) => f.income)) / last3.length : 0;
  const runwayDays = avgDaily > 0 ? Math.floor(Math.max(0, total) / avgDaily) : null;
  const cushionMonths = avgMonthlyExpense > 0 ? Math.max(0, total) / avgMonthlyExpense : null;

  // ── health score ──
  const savingsRate = avgMonthlyIncome > 0 ? (avgMonthlyIncome - avgMonthlyExpense) / avgMonthlyIncome : null;
  const budgets = await listBudgets(user);
  const debts = (await listDebts(user.id)).filter((d) => !d.settledAt && d.direction === 'i_owe');
  const owed = sum(debts.map((d) => convert(d.remainingMinor, d.currency as Currency, main) ?? 0));
  const factors: { key: 'savings' | 'cushion' | 'budgets' | 'debt'; score: number; value: number | null }[] = [];
  if (savingsRate !== null) factors.push({ key: 'savings', score: clamp((savingsRate / 0.2) * 100), value: Math.round(savingsRate * 100) });
  if (cushionMonths !== null) factors.push({ key: 'cushion', score: clamp((cushionMonths / 6) * 100), value: Math.round(cushionMonths * 10) / 10 });
  if (budgets.length) {
    const kept = budgets.filter((b) => b.spentMinor <= b.amountMinor).length;
    factors.push({ key: 'budgets', score: clamp((kept / budgets.length) * 100), value: Math.round((kept / budgets.length) * 100) });
  }
  if (avgMonthlyIncome > 0) factors.push({ key: 'debt', score: clamp(100 - (owed / avgMonthlyIncome) * 100), value: Math.round((owed / avgMonthlyIncome) * 100) });
  const health = factors.length >= 2 ? { score: Math.round(sum(factors.map((f) => f.score)) / factors.length), factors, weakest: [...factors].sort((a, b) => a.score - b.score)[0].key } : null;

  // ── this month: heatmap; weekdays (90 days) ──
  const mStart = months[5].start;
  const daysIn = new Date(Date.UTC(p.year, p.month, 0)).getUTCDate();
  const heat = Array.from({ length: daysIn }, (_, i) => {
    const d0 = addDays(mStart, i);
    const d1 = addDays(mStart, i + 1);
    return { day: i + 1, expense: sum(ops.filter((o) => o.type === 'expense' && o.occurredAt >= d0 && o.occurredAt < d1).map((o) => o.main)), future: i + 1 > p.day };
  });
  const firstWeekday = tashkentParts(mStart).weekday; // 0 = Monday
  const weekday = Array.from({ length: 7 }, (_, wd) => {
    const xs = exp90.filter((o) => tashkentParts(o.occurredAt).weekday === wd);
    return { weekday: wd, avg: Math.round(sum(xs.map((o) => o.main)) / 13) }; // ~13 of each weekday in 90 days
  });

  // ── categories: last full month vs the 3 before ──
  const cats = await listCategories(user.id);
  const catName = new Map(cats.map((c) => [c.id, { name: c.name, icon: c.icon, color: c.color }]));
  const byCatMonth = (m: (typeof months)[number]) => {
    const r = new Map<number, number>();
    for (const o of ops) if (o.type === 'expense' && o.occurredAt >= m.start && o.occurredAt < m.end) r.set(o.categoryId ?? 0, (r.get(o.categoryId ?? 0) ?? 0) + o.main);
    return r;
  };
  const lastFull = byCatMonth(months[4]);
  const before = [months[1], months[2], months[3]].map(byCatMonth);
  const trends = [...new Set([...lastFull.keys(), ...before.flatMap((b) => [...b.keys()])])]
    .map((id) => {
      const now_ = lastFull.get(id) ?? 0;
      const avg = sum(before.map((b) => b.get(id) ?? 0)) / 3;
      return { categoryId: id || null, ...(catName.get(id) ?? { name: null, icon: 'dots', color: '#8A93A0' }), last: now_, avg: Math.round(avg), change: avg > 0 ? Math.round(((now_ - avg) / avg) * 100) : null };
    })
    .filter((x) => x.last > 0 || x.avg > 0)
    .sort((a, b) => Math.abs(b.last - b.avg) - Math.abs(a.last - a.avg))
    .slice(0, 6);

  // ── subscriptions: the same payment (±10%) in at least 2 of the last 3 months ──
  const subs: { key: string; name: string; amount: number; months: number; categoryId: number | null }[] = [];
  const groups = new Map<string, Op[]>();
  for (const o of ops) if (o.type === 'expense' && o.occurredAt >= months[3].start) groups.set(payKey(o), [...(groups.get(payKey(o)) ?? []), o]);
  for (const [k, list] of groups) {
    if (k.startsWith('#')) continue; // only named payments
    const med = median(list.map((o) => o.main));
    const similar = list.filter((o) => Math.abs(o.main - med) <= med * 0.1);
    const monthsHit = new Set(similar.map((o) => tashkentParts(o.occurredAt).month)).size;
    if (monthsHit >= 2 && similar.length <= monthsHit + 1) subs.push({ key: k, name: list[0].note ?? k, amount: Math.round(med), months: monthsHit, categoryId: list[0].categoryId });
  }
  subs.sort((a, b) => b.amount - a.amount);

  // ── unusual: this month, > 3× the usual size for that category (needs ≥ 5 earlier ones) ──
  const unusual = ops
    .filter((o) => o.type === 'expense' && o.occurredAt >= mStart)
    .map((o) => {
      const hist = ops.filter((x) => x.type === 'expense' && x.categoryId === o.categoryId && x.occurredAt < mStart).map((x) => x.main);
      const med = median(hist);
      return hist.length >= 5 && med > 0 && o.main > med * 3 ? { id: o.id, note: o.note, amount: o.main, times: Math.round((o.main / med) * 10) / 10, categoryId: o.categoryId, at: o.occurredAt } : null;
    })
    .filter(Boolean)
    .slice(0, 5);

  // ── top places this month (by note) ──
  const places = new Map<string, { name: string; amount: number; count: number }>();
  for (const o of ops) {
    if (o.type !== 'expense' || o.occurredAt < mStart || !o.note?.trim()) continue;
    const k = payKey(o);
    const cur = places.get(k) ?? { name: o.note.trim(), amount: 0, count: 0 };
    cur.amount += o.main;
    cur.count++;
    places.set(k, cur);
  }

  return {
    currency: main,
    ratesDay,
    total,
    health,
    flow,
    netWorth,
    runwayDays,
    cushionMonths: cushionMonths === null ? null : Math.round(cushionMonths * 10) / 10,
    avgDaily: Math.round(avgDaily),
    heat: { firstWeekday, days: heat },
    weekday,
    trends,
    subscriptions: subs.slice(0, 8),
    unusual,
    places: [...places.values()].sort((a, b) => b.amount - a.amount).slice(0, 5),
    currencies: [...byCurrency].map(([currency, amount]) => ({ currency, amount, pct: total > 0 ? Math.round((amount / total) * 100) : 0 })).sort((a, b) => b.amount - a.amount),
    today: dayKey(now),
  };
}

