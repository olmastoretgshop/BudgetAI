import { computeSafe, type SafeInput, type SafeResult } from './safe';

/**
 * Stage K: pay days. "Safe to spend" can be planned until the NEXT PAY DAY instead of the month's end:
 *  • monthly   — one pay day (the usual month plan);
 *  • two       — an advance and a salary on two days of the month, each with its amount;
 *  • irregular — taxi drivers, freelancers, traders: the plan comes from the average of the last 3 months,
 *                minus a "lean month" reserve.
 */
export interface PayCfg {
  mode: 'monthly' | 'two' | 'irregular';
  days: number[]; // two: [advance day, salary day]
  amounts: number[]; // two: [advance, salary] in minor units of the main currency
  reservePct: number; // irregular: kept back for lean months
}
export const DEFAULT_PAY: PayCfg = { mode: 'monthly', days: [], amounts: [], reservePct: 10 };

export function cleanPay(x: unknown): PayCfg {
  const c = (x ?? {}) as Partial<PayCfg>;
  const mode = c.mode === 'two' || c.mode === 'irregular' ? c.mode : 'monthly';
  return { mode, days: Array.isArray(c.days) ? c.days.slice(0, 2) : [], amounts: Array.isArray(c.amounts) ? c.amounts.slice(0, 2) : [], reservePct: typeof c.reservePct === 'number' ? c.reservePct : 10 };
}

const key = (y: number, m: number, d: number) => {
  const yy = y + Math.floor((m - 1) / 12);
  const mm = ((((m - 1) % 12) + 12) % 12) + 1;
  const last = new Date(Date.UTC(yy, mm, 0)).getUTCDate();
  return `${yy}-${String(mm).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
};

/** The pay period "today" falls in (two pay days): its start, the next pay day (exclusive end) and which pay started it. */
export function payPeriod(cfg: PayCfg, today: string) {
  const [y, m, d] = today.split('-').map(Number);
  const pairs = cfg.days.map((day, i) => ({ day, amount: cfg.amounts[i] ?? 0 })).sort((a, b) => a.day - b.day);
  const [p1, p2] = pairs;
  const first = key(y, m, p1.day);
  const second = key(y, m, p2.day);
  if (today >= second) return { start: second, next: key(y, m + 1, p1.day), amountMinor: p2.amount };
  if (today >= first) return { start: first, next: second, amountMinor: p1.amount };
  return { start: key(y, m - 1, p2.day), next: first, amountMinor: p2.amount };
}

export const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);

export interface PeriodInput {
  today: string;
  cfg: PayCfg;
  savingsPct: number;
  incomeInPeriodMinor: number; // income actually recorded since the period started
  spentBeforeTodayMinor: number; // since the period started
  spentTodayMinor: number;
  committedMinor: number; // payments due before the next pay day, not yet paid
}

/**
 * Two pay days: the plan for this period = the pay that started it (or what actually arrived, if more), minus
 * the savings %; the daily amount = what's left ÷ the days until the next pay day (including today).
 */
export function computeSafePeriod(i: PeriodInput): SafeResult & { periodStart: string; nextPayDay: string } {
  const p = payPeriod(i.cfg, i.today);
  const days = Math.max(1, daysBetween(p.start, p.next));
  const dayNo = daysBetween(p.start, i.today) + 1;
  const pay = Math.max(p.amountMinor, i.incomeInPeriodMinor);
  const input: SafeInput = {
    dayOfMonth: dayNo,
    daysInMonth: days,
    manualPlanMinor: pay > 0 ? Math.round((pay * (100 - Math.min(Math.max(i.savingsPct, 0), 100))) / 100) : null,
    expectedIncomeMinor: null,
    savingsPct: i.savingsPct,
    lastMonthIncomeMinor: 0,
    avgMonthlySpendMinor: null,
    incomeThisMonthMinor: i.incomeInPeriodMinor,
    spentBeforeTodayMinor: i.spentBeforeTodayMinor,
    spentTodayMinor: i.spentTodayMinor,
    committedMinor: i.committedMinor,
  };
  const r = computeSafe(input);
  return { ...r, planSource: r.planSource ? 'income' : null, suggestRaiseMinor: null, periodStart: p.start, nextPayDay: p.next };
}

/** Irregular income: the month plan = the average income of the last 3 full months, minus savings and the reserve. */
export function irregularPlan(last3: number[], savingsPct: number, reservePct: number): number | null {
  const months = last3.filter((x) => x > 0);
  if (!months.length) return null;
  const avg = months.reduce((s, x) => s + x, 0) / months.length;
  return Math.round(avg * (1 - Math.min(Math.max(savingsPct, 0), 90) / 100) * (1 - Math.min(Math.max(reservePct, 0), 50) / 100));
}
