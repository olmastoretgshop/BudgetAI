import { analyze, compareRange, periodRange, type Period } from '@/lib/analytics';
import { addDays, dayKey, dayKeyToDate, daysInMonth, monthDay, startOfDay, startOfMonth, tashkentMidnight, tashkentParts } from '@/lib/dates';
import type { Currency } from '@/lib/money';
import { computeSafe, type SafeResult } from '@/lib/safe';
import { cleanPay, computeSafePeriod, daysBetween, irregularPlan, payPeriod } from '@/lib/paydays';
import type { Auth } from './auth';
import { firstOperationAt, listAccounts, listOperations, operationsInMain } from './money';
import { committedThisMonth, listBudgets, listDebts, listGoals, listRecurring } from './plan';
import { converter, latestRates } from './rates';
import * as Bud from './budgeting';
import type { WidgetId } from '@/lib/budgeting';
import { loansDueBetween } from './loans';
import { checker } from './features';
import { WIDGET_FEATURE } from '@/lib/features';

/** Everything the Home screen shows, in one request. */
export async function homeData(auth: Auth, now = new Date()) {
  const u = auth.user;
  const main = u.mainCurrency as Currency;
  const p = tashkentParts(now);
  const monthStart = startOfMonth(now);
  const dayStart = startOfDay(now);
  const prevMonthStart = tashkentMidnight(p.year, p.month - 1, 1);
  const sixtyDaysAgo = addDays(dayStart, -60);
  const from = sixtyDaysAgo < prevMonthStart ? sixtyDaysAgo : prevMonthStart;

  const { ops, ratesDay, missingRates } = await operationsInMain(u.id, main, from, new Date(now.getTime() + 1));
  const sum = (type: 'expense' | 'income', a: Date, b: Date) => ops.reduce((s, o) => (o.type === type && o.occurredAt >= a && o.occurredAt < b ? s + o.main : s), 0);
  const nowPlus = new Date(now.getTime() + 1);

  const first = await firstOperationAt(u.id);
  let avgMonthlySpend: number | null = null;
  if (first && now.getTime() - first.getTime() >= 14 * 86400000) {
    const windowStart = first > sixtyDaysAgo ? startOfDay(first) : sixtyDaysAgo;
    const days = Math.max(14, Math.round((dayStart.getTime() - windowStart.getTime()) / 86400000));
    avgMonthlySpend = Math.round((sum('expense', windowStart, dayStart) / days) * 30);
  }

  // Stage K: pay days. "Safe to spend" runs until the next pay day (two pays a month), or from the average of
  // the last 3 months (irregular income). Loan payments due before then are set aside like other bills.
  // Change 21: a hidden feature stops counting (pay days, loans, big costs) — its data is kept, just not used.
  const can = await checker();
  const pay = cleanPay(can(u, 'paydays') ? u.payCfg : null);
  const loansDue = async (a: string, b: string) => (can(u, 'loans') ? (await loansDueBetween(u, a, b)).totalMinor : 0);
  const bigCosts = async () => (can(u, 'tools') ? await Bud.bigCostsCommitted(u, now) : 0);
  const today = dayKey(now);
  const nextMonth = monthDay(p.month === 12 ? p.year + 1 : p.year, p.month === 12 ? 1 : p.month + 1, 1);
  let safe: SafeResult & { periodStart?: string; nextPayDay?: string };
  if (pay.mode === 'two' && pay.days.length === 2) {
    const per = payPeriod(pay, today);
    const perStart = dayKeyToDate(per.start);
    const ops2 = perStart < from ? (await operationsInMain(u.id, main, perStart, nowPlus)).ops : ops;
    const sum2 = (type: 'expense' | 'income', a: Date, b: Date) => ops2.reduce((s, o) => (o.type === type && o.occurredAt >= a && o.occurredAt < b ? s + o.main : s), 0);
    const share = daysBetween(per.start, per.next) / daysInMonth(p.year, p.month);
    const committedP =
      (await committedThisMonth(u.id, main, now, per.next)) +
      (await loansDue(today, per.next)) +
      Math.round((await bigCosts()) * Math.min(1, share));
    safe = computeSafePeriod({
      today,
      cfg: pay,
      savingsPct: u.savingsPct,
      incomeInPeriodMinor: sum2('income', perStart, nowPlus),
      spentBeforeTodayMinor: sum2('expense', perStart, dayStart),
      spentTodayMinor: sum2('expense', dayStart, nowPlus),
      committedMinor: committedP,
    });
  } else {
    let manual = u.planManualMinor;
    if (pay.mode === 'irregular' && !manual) {
      const threeAgo = tashkentMidnight(p.year, p.month - 3, 1);
      const { ops: old } = await operationsInMain(u.id, main, threeAgo, monthStart);
      const incomes = [0, 1, 2].map((k) => {
        const a = tashkentMidnight(p.year, p.month - 3 + k, 1);
        const b = tashkentMidnight(p.year, p.month - 2 + k, 1);
        return old.reduce((s, o) => (o.type === 'income' && o.occurredAt >= a && o.occurredAt < b ? s + o.main : s), 0);
      });
      manual = irregularPlan(incomes, u.savingsPct, pay.reservePct);
    }
    const committed =
      (await committedThisMonth(u.id, main, now)) + (await bigCosts()) + (await loansDue(today, nextMonth));
    safe = computeSafe({
      dayOfMonth: p.day,
      daysInMonth: daysInMonth(p.year, p.month),
      manualPlanMinor: manual,
      expectedIncomeMinor: pay.mode === 'irregular' ? null : u.monthlyIncomeMinor,
      savingsPct: u.savingsPct,
      lastMonthIncomeMinor: sum('income', prevMonthStart, monthStart),
      avgMonthlySpendMinor: avgMonthlySpend,
      incomeThisMonthMinor: sum('income', monthStart, nowPlus),
      spentBeforeTodayMinor: sum('expense', monthStart, dayStart),
      spentTodayMinor: sum('expense', dayStart, nowPlus),
      committedMinor: committed,
    });
  }

  const accts = (await listAccounts(u.id)).filter((a) => !a.archived);
  const { convert } = await converter(u);
  let total = 0;
  let totalMissing = false;
  for (const a of accts) {
    const c = convert(a.balanceMinor, a.currency as Currency, main);
    if (c === null) totalMissing = true;
    else total += c;
  }
  const recent = await listOperations(u.id, { limit: 5 });
  const widgets = Bud.widgetsOf(u).filter((w) => !WIDGET_FEATURE[w] || can(u, WIDGET_FEATURE[w]));

  return {
    widgets,
    method: can(u, 'methods') ? u.budgetMethod : 'safe',
    payMode: pay.mode,
    extras: await homeExtras(auth, widgets, now),
    tip: can(u, 'learn') ? await safeTip(u, now) : null,
    today: dayKey(now),
    safe,
    monthIncomeMinor: sum('income', monthStart, nowPlus),
    monthExpenseMinor: sum('expense', monthStart, nowPlus),
    accounts: accts,
    totalMinor: total,
    totalMissingRates: totalMissing,
    ratesDay,
    missingRates,
    recent: recent.items,
  };
}

/** Analytics for a period ("day" | "week" | "month" | "year"), offset 0 = current, 1 = previous… */
export async function analyticsData(auth: Auth, period: Period, offset: number, now = new Date()) {
  const main = auth.user.mainCurrency as Currency;
  const cur = periodRange(period, offset, now);
  const prev = compareRange(period, cur);
  const { ops, ratesDay, missingRates } = await operationsInMain(auth.userId, main, prev.start, cur.fullEnd);
  const first = await firstOperationAt(auth.userId);
  const hasHistoryBefore = Boolean(first && first < prev.start);
  return { ...analyze(ops, period, offset, now, hasHistoryBefore), currency: main, ratesDay, missingRates, firstOperationAt: first?.toISOString() ?? null };
}

/**
 * Data for the Home widgets beyond today's cards. Only the widgets the person has on Home are computed.
 * One widget failing never breaks Home: it just shows nothing.
 */
async function homeExtras(auth: Auth, widgets: WidgetId[], now: Date) {
  const u = auth.user;
  const main = u.mainCurrency as Currency;
  const out: Partial<Record<WidgetId, unknown>> = {};
  const jobs: Partial<Record<WidgetId, () => Promise<unknown>>> = {
    budgets: async () => (await listBudgets(u)).sort((a, b) => b.pct - a.pct).slice(0, 3),
    goals: async () => (await listGoals(u.id)).filter((g) => !g.archived).slice(0, 3),
    debts: async () => {
      const { convert } = await converter(u);
      const open = (await listDebts(u.id)).filter((d) => !d.settledAt);
      const total = (dir: string) => open.filter((d) => d.direction === dir).reduce((s, d) => s + (convert(d.remainingMinor, d.currency as Currency, main) ?? 0), 0);
      return { owedToMeMinor: total('owed_to_me'), iOweMinor: total('i_owe'), count: open.length };
    },
    upcoming: async () => {
      const until = dayKey(addDays(now, 7));
      return (await listRecurring(u.id)).filter((r) => r.active && String(r.nextDate) <= until).slice(0, 5);
    },
    health: async () => {
      const { insights } = await import('./insights');
      return (await insights(u, now)).health;
    },
    rates: async () => {
      const r = await latestRates();
      return { day: r.day, table: r.table };
    },
    islamic: async () => {
      if (!(u.islamic as { enabled?: boolean } | null)?.enabled) return null;
      const { islamicOverview } = await import('./islamic');
      const o = await islamicOverview(u, now);
      return { hijri: o.hijri, upcoming: o.upcoming, zakatLeftMinor: o.zakat.left, zakatCycle: o.zakat.cycle, sadaqaMonth: o.sadaqaMonth };
    },
    ratio: () => Bud.ratioData(u, now),
    kakeibo: () => Bud.kakeiboData(u, null, now),
    payfirst: () => Bud.payFirstData(u, now),
    envelopes: () => Bud.envelopesData(u, 'envelopes', now),
    jars: () => Bud.envelopesData(u, 'jars', now),
    bigcosts: () => Bud.listBigCosts(u, now),
    wishes: () => Bud.listWishes(u, now),
    challenges: () => Bud.listChallenges(u, now),
    debtplan: () => Bud.debtPlanData(u, now),
    learn: async () => (await import('./learn')).learnWidget(u, now),
    calendar: async () => {
      const { calendarItems } = await import('./household');
      return (await calendarItems(u, dayKey(now), dayKey(addDays(now, 7)))).slice(0, 6);
    },
    networth: async () => {
      const { netWorth } = await import('./wealth');
      const n = await netWorth(u);
      return { assetsMinor: n.assetsMinor, debtsMinor: n.debtsMinor, netMinor: n.netMinor };
    },
    loans: async () => {
      const { listLoans } = await import('./loans');
      const list = (await listLoans(u, dayKey(now))).filter((l) => !l.done);
      return { count: list.length, next: list.filter((l) => l.next).sort((a, b) => (a.next!.due < b.next!.due ? -1 : 1))[0] ?? null, flagged: list.filter((l) => l.truth.tricks.length > 0 || l.issues > 0).length };
    },
  };
  for (const w of widgets) {
    const job = jobs[w];
    if (!job) continue;
    try {
      out[w] = await job();
    } catch (err) {
      console.error(`[home] widget ${w} failed:`, err instanceof Error ? err.message : err);
      out[w] = null;
    }
  }
  return out;
}

/** Today's learning tip; a failure never breaks Home. */
async function safeTip(u: Auth['user'], now: Date) {
  try {
    return await (await import('./learn')).tipForHome(u, now);
  } catch (err) {
    console.error('[home] tip failed:', err instanceof Error ? err.message : err);
    return null;
  }
}
