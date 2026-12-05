import type { Currency } from '@/lib/money';
import type { PaymentIssue, Row, Trick } from '@/lib/loans';

/** Stage K: what the money-tools endpoints return. */

export type LoanKind = 'bank' | 'micro' | 'nasiya' | 'other';

export interface Loan {
  id: number;
  kind: LoanKind;
  lender: string;
  name: string | null;
  currency: Currency;
  cashPriceMinor: number | null;
  receivedMinor: number;
  downMinor: number;
  advertisedBp: number | null;
  advertisedBasis: 'year' | 'month';
  termMonths: number;
  paymentType: 'equal' | 'decreasing' | 'flat' | 'unknown';
  firstDue: string;
  upfrontFeesMinor: number;
  monthlyFeesMinor: number;
  insuranceYearlyMinor: number;
  contractMonthlyMinor: number | null;
  contractTotalMinor: number | null;
  schedule: { n: number; amountMinor: number; principalMinor?: number | null; interestMinor?: number | null; feesMinor?: number | null }[] | null;
  accountId: number | null;
  closedAt: string | null;
}

export interface Truth {
  source: 'schedule' | 'contract_monthly' | 'contract_total' | 'claimed';
  monthlyPayments: number[];
  totalPaidMinor: number;
  overpaidMinor: number;
  ratio: number;
  realMonthlyPct: number | null;
  realYearlyPct: number | null;
  effectivePct: number | null;
  advertisedYearlyPct: number | null;
  fairTotalMinor: number | null;
  extraMinor: number | null;
  breakdown: { feesMinor: number; insuranceMinor: number; interestBeyondMinor: number } | null;
  tricks: Trick[];
  matched: { trick: Trick; monthlyMinor: number } | null;
}

export interface LoanPayment {
  id: number;
  paidOn: string;
  amountMinor: number;
  principalMinor: number | null;
  interestMinor: number | null;
  feesMinor: number | null;
  penaltyMinor: number | null;
  early: boolean;
  operationId: number | null;
  note: string | null;
}

export interface LoanDetail {
  loan: Loan;
  truth: Truth;
  fair: Row[] | null;
  payments: LoanPayment[];
  check: { paidMinor: number; interestMinor: number; feesMinor: number; penaltyMinor: number; leftMinor: number; regularPaid: number; issues: PaymentIssue[] };
  next: { n: number; due: string; amountMinor: number; overdue: boolean } | null;
  done: boolean;
  fairPaidOff: boolean;
  contractLeftMinor: number;
  realBalanceMinor: number;
  early: { shorter: { months: number; savedMinor: number }; smaller: { paymentMinor: number; savedMinor: number } } | null;
}

export interface LoanListItem {
  id: number;
  kind: LoanKind;
  lender: string;
  name: string | null;
  currency: Currency;
  closed: boolean;
  receivedMinor: number;
  leftMinor: number;
  fairPaidOff: boolean;
  next: LoanDetail['next'];
  truth: Pick<Truth, 'realYearlyPct' | 'advertisedYearlyPct' | 'ratio' | 'tricks'>;
  issues: number;
  done: boolean;
}

export interface Deposit {
  deposit: { id: number; bank: string; currency: Currency; amountMinor: number; rateBp: number; termMonths: number; startDate: string; capitalization: 'monthly' | 'end' | 'paid_out'; accountId: number | null; recordIncome: boolean; closedAt: string | null };
  credits: { id: number; onDate: string; kind: 'interest' | 'topup' | 'withdrawal'; amountMinor: number }[];
  expected: { monthsDone: number; dueByNowMinor: number; accruedMinor: number; totalInterestMinor: number; maturity: string; finalMinor: number };
  creditedMinor: number;
  shortMinor: number;
  balanceMinor: number;
  daysLeft: number;
}

export interface GoldItem {
  id: number;
  kind: 'bar' | 'jewelry' | 'coin';
  name: string;
  grams: string;
  fineness: number;
  paidMinor: number | null;
  boughtOn: string | null;
  pureGrams: number;
  valueMinor: number;
  saleMinor: number | null;
  estimate: boolean;
  gainMinor: number | null;
}
export interface Gold {
  items: GoldItem[];
  totalMinor: number;
  pureGrams: number;
  prices: { day: string; saleGramMinor: number; buybackGramMinor: number; bars: { grams: number; saleMinor: number; buybackMinor: number }[] } | null;
}

export interface Valuable {
  id: number;
  kind: 'property' | 'car' | 'other';
  name: string;
  valueMinor: number;
  currency: Currency;
  updatedAt: string;
}

export interface NetWorth {
  assetsMinor: number;
  debtsMinor: number;
  netMinor: number;
  parts: { accounts: number; deposits: number; gold: number; valuables: number; owedToMe: number; iOwe: number; loans: number; overdrawn: number };
}

export interface Inflation {
  months: number;
  lastMonth: string | null;
  yearPct: number | null;
  url: string | null;
  savingsMinor: number;
  savingsRealMinor: number | null;
  lostMinor: number | null;
  usdChangePct: number | null;
  usdRealPct: number | null;
  spendingGrowthPct: number | null;
}

export interface MeterMonth {
  month: string;
  reading: number;
  billMinor: number | null;
  usage: number | null;
  unitCostMinor: number | null;
  jump: boolean;
  jumpPct: number | null;
}
export interface Meter {
  id: number;
  kind: 'electricity' | 'gas' | 'water' | 'heating' | 'other';
  name: string;
  unit: string;
  remindDay: number | null;
  months: MeterMonth[];
  last: MeterMonth | null;
  readThisMonth: boolean;
  yearBillMinor: number;
}

export interface CalItem {
  date: string;
  kind: 'pay_day' | 'recurring' | 'loan' | 'deposit' | 'big_cost' | 'debt' | 'pocket' | 'gap' | 'wish' | 'meter';
  title: string;
  amountMinor: number | null;
  currency: Currency | null;
  sign: 1 | -1 | 0;
}

export interface Subscription {
  key: string;
  name: string;
  amount: number;
  months: number;
  categoryId: number | null;
  status: 'keep' | 'ignore' | 'cancel' | null;
  remindOn: string | null;
}

export interface Review {
  incomeMinor: number;
  spentMinor: number;
  savedMinor: number;
  savingsRate: number | null;
  top: { name: string; amount: number }[];
  biggest: { note: string | null; amountMinor: number } | null;
  records: number;
  lessons: number;
}
export interface MonthReview extends Review {
  month: string;
  spentChangePct: number | null;
  netWorthChangeMinor: number | null;
}
export interface YearReview extends Review {
  year: number;
  monthly: { month: string; spent: number; saved: number }[];
  bestMonth: string | null;
  goals: number;
  netWorthStartMinor: number | null;
  netWorthNowMinor: number;
}
