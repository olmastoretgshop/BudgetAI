/**
 * "Safe to spend today" (see docs/ROADMAP.md). Pure function — no database, easy to test.
 *
 *   month plan     = manual plan, or expected income − savings %, or last month's income − savings %,
 *                    or average monthly spending (2+ weeks of data)
 *   left at start  = plan − spent before today − committed (regular payments still due this month)
 *   daily amount   = left at start ÷ days left (including today)   ← fixed for the whole day
 *   left today     = daily amount − spent today
 * Spending less today raises tomorrow's amount a little; overspending lowers it.
 */
export interface SafeInput {
  dayOfMonth: number;
  daysInMonth: number;
  manualPlanMinor: number | null;
  expectedIncomeMinor: number | null;
  savingsPct: number;
  lastMonthIncomeMinor: number;
  avgMonthlySpendMinor: number | null;
  incomeThisMonthMinor: number;
  spentBeforeTodayMinor: number;
  spentTodayMinor: number;
  committedMinor: number;
}

export type PlanSource = 'manual' | 'income' | 'last_month_income' | 'avg_spending';
export type SafeState = 'none' | 'ok' | 'tight' | 'over';

export interface SafeResult {
  state: SafeState;
  planSource: PlanSource | null;
  planMinor: number;
  spentMonthMinor: number;
  committedMinor: number;
  dailyMinor: number;
  leftTodayMinor: number;
  leftMonthMinor: number;
  daysLeft: number;
  progressPct: number; // spent ÷ plan, 0..100+
  suggestRaiseMinor: number | null; // income above what was expected
}

const afterSavings = (income: number, pct: number) => Math.round((income * (100 - Math.min(Math.max(pct, 0), 100))) / 100);

export function computeSafe(i: SafeInput): SafeResult {
  let planSource: PlanSource | null = null;
  let plan = 0;
  if (i.manualPlanMinor && i.manualPlanMinor > 0) {
    planSource = 'manual';
    plan = i.manualPlanMinor;
  } else if (i.expectedIncomeMinor && i.expectedIncomeMinor > 0) {
    planSource = 'income';
    plan = afterSavings(i.expectedIncomeMinor, i.savingsPct);
  } else if (i.lastMonthIncomeMinor > 0) {
    planSource = 'last_month_income';
    plan = afterSavings(i.lastMonthIncomeMinor, i.savingsPct);
  } else if (i.avgMonthlySpendMinor && i.avgMonthlySpendMinor > 0) {
    planSource = 'avg_spending';
    plan = i.avgMonthlySpendMinor;
  }

  const spentMonth = i.spentBeforeTodayMinor + i.spentTodayMinor;
  const daysLeft = Math.max(1, i.daysInMonth - i.dayOfMonth + 1);
  const suggestRaise =
    i.expectedIncomeMinor && i.incomeThisMonthMinor > i.expectedIncomeMinor ? i.incomeThisMonthMinor - i.expectedIncomeMinor : null;

  if (!planSource) {
    return {
      state: 'none',
      planSource,
      planMinor: 0,
      spentMonthMinor: spentMonth,
      committedMinor: i.committedMinor,
      dailyMinor: 0,
      leftTodayMinor: 0,
      leftMonthMinor: 0,
      daysLeft,
      progressPct: 0,
      suggestRaiseMinor: suggestRaise,
    };
  }

  const leftAtStart = plan - i.spentBeforeTodayMinor - i.committedMinor;
  const daily = Math.max(0, Math.floor(leftAtStart / daysLeft));
  const leftToday = daily - i.spentTodayMinor;
  const usualDaily = plan / i.daysInMonth;

  let state: SafeState = 'ok';
  if (leftAtStart <= 0 || leftToday < 0) state = 'over';
  else if (daily < usualDaily * 0.5) state = 'tight';

  return {
    state,
    planSource,
    planMinor: plan,
    spentMonthMinor: spentMonth,
    committedMinor: i.committedMinor,
    dailyMinor: daily,
    leftTodayMinor: leftToday,
    leftMonthMinor: leftAtStart - i.spentTodayMinor,
    daysLeft,
    progressPct: plan > 0 ? Math.round(((spentMonth + i.committedMinor) / plan) * 1000) / 10 : 0,
    suggestRaiseMinor: suggestRaise,
  };
}
