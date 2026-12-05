import { addDays, daysInMonth, startOfDay, startOfMonth, startOfWeek, startOfYear, tashkentMidnight, tashkentParts } from './dates';

/**
 * Analytics, pure functions (no database).
 * The current period is always compared with THE SAME LENGTH of the previous period
 * (1–15 November vs 1–15 October), so a half month is never compared with a whole one.
 * Growth from zero is reported as "new", never as a fake percentage.
 */
export type Period = 'day' | 'week' | 'month' | 'year';

export interface AOp {
  id: number;
  type: 'expense' | 'income';
  main: number; // amount in the person's main currency (minor)
  categoryId: number | null;
  occurredAt: Date;
  note: string | null;
}

export interface Range {
  start: Date;
  end: Date; // exclusive
  fullEnd: Date; // end of the whole period (for charts)
}

export function periodRange(period: Period, offset: number, now: Date): Range {
  let start: Date;
  let fullEnd: Date;
  if (period === 'day') {
    start = addDays(startOfDay(now), -offset);
    fullEnd = addDays(start, 1);
  } else if (period === 'week') {
    start = addDays(startOfWeek(now), -7 * offset);
    fullEnd = addDays(start, 7);
  } else if (period === 'month') {
    const p = tashkentParts(startOfMonth(now));
    start = tashkentMidnight(p.year, p.month - offset, 1);
    const q = tashkentParts(start);
    fullEnd = tashkentMidnight(q.year, q.month + 1, 1);
  } else {
    const y = tashkentParts(startOfYear(now)).year - offset;
    start = tashkentMidnight(y, 1, 1);
    fullEnd = tashkentMidnight(y + 1, 1, 1);
  }
  const end = offset === 0 ? new Date(Math.min(now.getTime() + 1, fullEnd.getTime())) : fullEnd;
  return { start, end, fullEnd };
}

/** The previous period of the same kind, cut to the same elapsed length as the current one. */
export function compareRange(period: Period, cur: Range): Range {
  let start: Date;
  if (period === 'day') start = addDays(cur.start, -1);
  else if (period === 'week') start = addDays(cur.start, -7);
  else if (period === 'month') {
    const p = tashkentParts(cur.start);
    start = tashkentMidnight(p.year, p.month - 1, 1);
  } else {
    start = tashkentMidnight(tashkentParts(cur.start).year - 1, 1, 1);
  }
  const elapsed = cur.end.getTime() - cur.start.getTime();
  const end = new Date(Math.min(start.getTime() + elapsed, cur.start.getTime()));
  return { start, end, fullEnd: cur.start };
}

export type Change = { kind: 'pct'; value: number } | { kind: 'new' } | { kind: 'none' };

export function change(cur: number, prev: number): Change {
  if (prev > 0) return { kind: 'pct', value: Math.round(((cur - prev) / prev) * 1000) / 10 };
  if (cur > 0) return { kind: 'new' };
  return { kind: 'none' };
}

const inRange = (o: AOp, r: Range) => o.occurredAt >= r.start && o.occurredAt < r.end;

function sumBy(ops: AOp[], type: AOp['type']) {
  return ops.reduce((s, o) => (o.type === type ? s + o.main : s), 0);
}

export interface CategoryShare {
  categoryId: number | null;
  amount: number;
  share: number; // percent of the total
  prev: number;
}

function byCategory(cur: AOp[], prev: AOp[], type: AOp['type']): CategoryShare[] {
  const total = sumBy(cur, type);
  const m = new Map<number | null, { amount: number; prev: number }>();
  for (const o of cur) if (o.type === type) {
    const e = m.get(o.categoryId) ?? { amount: 0, prev: 0 };
    e.amount += o.main;
    m.set(o.categoryId, e);
  }
  for (const o of prev) if (o.type === type && m.has(o.categoryId)) m.get(o.categoryId)!.prev += o.main;
  return [...m.entries()]
    .map(([categoryId, e]) => ({ categoryId, amount: e.amount, prev: e.prev, share: total > 0 ? Math.round((e.amount / total) * 1000) / 10 : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

export interface SeriesPoint {
  label: string; // day number or month number
  start: string; // ISO
  expense: number;
  income: number;
  future: boolean;
}

function series(period: Period, r: Range, ops: AOp[], now: Date): SeriesPoint[] {
  if (period === 'day') return [];
  const points: SeriesPoint[] = [];
  if (period === 'year') {
    const y = tashkentParts(r.start).year;
    for (let m = 1; m <= 12; m++) {
      const s = tashkentMidnight(y, m, 1);
      const e = tashkentMidnight(y, m + 1, 1);
      points.push(bucket(String(m), s, e));
    }
  } else {
    for (let s = r.start; s < r.fullEnd; s = addDays(s, 1)) {
      points.push(bucket(String(tashkentParts(s).day), s, addDays(s, 1)));
    }
  }
  return points;

  function bucket(label: string, s: Date, e: Date): SeriesPoint {
    let expense = 0;
    let income = 0;
    for (const o of ops) if (o.occurredAt >= s && o.occurredAt < e) {
      if (o.type === 'expense') expense += o.main;
      else income += o.main;
    }
    return { label, start: s.toISOString(), expense, income, future: s > now };
  }
}

export interface Insight {
  kind: 'category_up' | 'category_new';
  categoryId: number | null;
  pct: number | null;
}

export interface AnalyticsResult {
  period: Period;
  offset: number;
  range: { start: string; end: string; fullEnd: string };
  compare: { start: string; end: string };
  expense: number;
  income: number;
  prevExpense: number;
  prevIncome: number;
  expenseChange: Change;
  incomeChange: Change;
  count: number;
  series: SeriesPoint[];
  expenseCategories: CategoryShare[];
  incomeCategories: CategoryShare[];
  topExpenses: { id: number; categoryId: number | null; amount: number; note: string | null; occurredAt: string }[];
  insights: Insight[];
  forecastMinor: number | null;
}

/**
 * @param hasHistoryBefore true when the person has operations older than the comparison window,
 *        so "+42% vs last month" is meaningful. Without it, no insights are shown.
 */
export function analyze(ops: AOp[], period: Period, offset: number, now: Date, hasHistoryBefore: boolean): AnalyticsResult {
  const cur = periodRange(period, offset, now);
  const prev = compareRange(period, cur);
  const curOps = ops.filter((o) => inRange(o, cur));
  const prevOps = ops.filter((o) => inRange(o, prev));

  const expense = sumBy(curOps, 'expense');
  const income = sumBy(curOps, 'income');
  const prevExpense = sumBy(prevOps, 'expense');
  const prevIncome = sumBy(prevOps, 'income');
  const expenseCategories = byCategory(curOps, prevOps, 'expense');

  const insights: Insight[] = [];
  if (hasHistoryBefore && expense > 0) {
    for (const c of expenseCategories) {
      const significant = c.amount >= expense * 0.05;
      if (!significant) continue;
      if (c.prev > 0 && c.amount >= c.prev * 1.3) insights.push({ kind: 'category_up', categoryId: c.categoryId, pct: Math.round(((c.amount - c.prev) / c.prev) * 100) });
      else if (c.prev === 0 && c.amount >= expense * 0.1) insights.push({ kind: 'category_new', categoryId: c.categoryId, pct: null });
    }
    insights.sort((a, b) => (b.pct ?? 0) - (a.pct ?? 0));
    insights.splice(2);
  }

  let forecastMinor: number | null = null;
  if (period === 'month' && offset === 0) {
    const p = tashkentParts(now);
    const days = daysInMonth(p.year, p.month);
    if (p.day >= 5 && expense > 0) forecastMinor = Math.round((expense / p.day) * days);
  }

  return {
    period,
    offset,
    range: { start: cur.start.toISOString(), end: cur.end.toISOString(), fullEnd: cur.fullEnd.toISOString() },
    compare: { start: prev.start.toISOString(), end: prev.end.toISOString() },
    expense,
    income,
    prevExpense,
    prevIncome,
    expenseChange: change(expense, prevExpense),
    incomeChange: change(income, prevIncome),
    count: curOps.length,
    series: series(period, cur, curOps, now),
    expenseCategories,
    incomeCategories: byCategory(curOps, prevOps, 'income'),
    topExpenses: curOps
      .filter((o) => o.type === 'expense')
      .sort((a, b) => b.main - a.main)
      .slice(0, 3)
      .map((o) => ({ id: o.id, categoryId: o.categoryId, amount: o.main, note: o.note, occurredAt: o.occurredAt.toISOString() })),
    insights,
    forecastMinor,
  };
}
