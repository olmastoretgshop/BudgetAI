import type { Currency } from '@/lib/money';
import type { Bucket, KGroup, Method, PayFirstCfg, PayoffResult, RatioCfg } from '@/lib/budgeting';

/** Shapes of the Stage H API answers (budgeting methods and money tools). */

export interface RatioData {
  cfg: RatioCfg;
  source: 'income' | 'plan' | 'last_month' | 'none';
  baseMinor: number;
  spentMinor: number;
  lines: { bucket: Bucket; pct: number; planMinor: number; actualMinor: number; state: 'ok' | 'over' | 'behind' }[];
}

export interface KakeiboData {
  month: string;
  current: boolean;
  daysLeft: number;
  suggestedHaveMinor: number | null;
  reflection: string | null;
  haveMinor: number | null;
  saveMinor: number | null;
  spentMinor: number;
  byGroup: Record<KGroup, number>;
  leftMinor: number | null;
  onTrack: boolean | null;
}

export interface KakeiboJournalRow {
  month: string;
  haveMinor: number | null;
  saveMinor: number | null;
  spentMinor: number;
  savedMinor: number | null;
  met: boolean | null;
  reflection: string | null;
}

export interface PayFirstData {
  cfg: PayFirstCfg;
  account: { id: number; name: string; currency: Currency } | null;
  incomeMinor: number;
  targetMinor: number;
  giveMinor: number;
  paidMinor: number;
  toPutMinor: number;
  billsMinor: number;
  spentMinor: number;
  freeMinor: number;
}

export interface EnvItem {
  id: number;
  name: string;
  key: string | null;
  icon: string;
  color: string;
  categoryIds: number[];
  pct: number | null;
  targetMinor: number | null;
  rollover: boolean;
  assignedMinor: number;
  spentMinor: number;
  balanceMinor: number;
  monthAssignedMinor: number;
  monthSpentMinor: number;
  full: boolean;
}

export interface EnvData {
  mode: 'envelopes' | 'jars';
  started: boolean;
  start: string | null;
  startMinor: number;
  preset: 'six' | 'barefoot' | null;
  toAssignMinor: number;
  month: string;
  outsideMonthMinor: number;
  envelopes: EnvItem[];
}

export interface BigCost {
  id: number;
  kind: 'navruz' | 'ramadan' | 'school' | 'heating' | 'toy' | 'umrah' | 'custom';
  name: string;
  amountMinor: number;
  currency: Currency;
  dueDate: string;
  yearly: boolean;
  savedMinor: number;
  leftMinor: number;
  months: number;
  perMonthMinor: number;
  perMonthMainMinor: number;
  daysLeft: number;
}
export interface BigCosts {
  items: BigCost[];
  monthlyMinor: number;
  inSafe: boolean;
}

export interface Wish {
  id: number;
  name: string;
  priceMinor: number;
  currency: Currency;
  waitDays: number;
  decideOn: string;
  status: 'waiting' | 'bought' | 'skipped';
  decidedAt: string | null;
  ready?: boolean;
  daysLeft?: number;
}
export interface Wishes {
  waiting: Wish[];
  decided: Wish[];
  skippedYearMinor: number;
  boughtYearMinor: number;
}

export type Challenge =
  | {
      id: number;
      kind: 'week52';
      startDate: string;
      cfg: { stepMinor: number; reverse: boolean; currency: Currency };
      week: number;
      marked: number[];
      savedMinor: number;
      totalMinor: number;
      thisWeekMinor: number;
      finished: boolean;
    }
  | {
      id: number;
      kind: 'nospend';
      startDate: string;
      cfg: { days: number; allowed: number[] };
      days: number;
      won: number;
      lost: number;
      streak: number;
      best: number;
      todayClean: boolean | null;
      finished: boolean;
      endKey: string;
    };

export interface DebtPlan {
  cfg: { monthlyMinor: number | null; order: 'snowball' | 'avalanche' };
  debts: { id: number; name: string; currency: Currency; remainingMinor: number; balanceMinor: number; interestBp: number | null; minPaymentMinor: number | null; dueDate: string | null }[];
  totalMinor: number;
  minimumsMinor: number;
  snowball: PayoffResult | null;
  avalanche: PayoffResult | null;
  chosen: PayoffResult | null;
  debtFreeMonth: string | null;
}

export interface BudgetInfo {
  method: Method;
  cfg: {
    ratio: RatioCfg;
    payfirst: PayFirstCfg;
    envelopes: { start: string | null; startMinor: number };
    jars: { start: string | null; startMinor: number; preset: 'six' | 'barefoot' | null };
    debtPlan: { monthlyMinor: number | null; order: 'snowball' | 'avalanche' };
    bigInSafe: boolean;
  };
  widgets: string[];
}
