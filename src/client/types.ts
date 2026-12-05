import type { Currency } from '@/lib/money';
import type { PayCfg } from '@/lib/paydays';
import type { FeatureKey, FeatureState } from '@/lib/features';
import type { SafeResult } from '@/lib/safe';
import type { AnalyticsResult } from '@/lib/analytics';
import type { Rewards } from '@/lib/rewards';
import type { Method, WidgetId } from '@/lib/budgeting';

/** Shapes of what the API sends back (dates arrive as ISO strings). */
export type Lang = 'uz' | 'ru' | 'en';
export type Status = 'new' | 'pending' | 'active' | 'blocked';

export interface Invite {
  code: string;
  link: string;
  limit: number;
  used: number;
  left: number;
  rewards: Rewards;
}

/** Someone this person invited, and how close they are to counting (a count only, never amounts). */
export interface InvitedFriend {
  name: string;
  joinedAt: string;
  active: boolean;
  records: number;
  needed: number;
  daysLeft: number | null;
  expired: boolean;
}

export interface Me {
  id: number;
  telegramId: number;
  firstName: string;
  lastName: string | null;
  username: string | null;
  lang: Lang;
  theme: 'auto' | 'light' | 'dark';
  accent: string | null;
  skin: 'rishton' | null;
  mainCurrency: Currency;
  displayCurrency: Currency | null;
  rateSource: 'cbu' | 'global' | 'mine';
  myRates: Partial<Record<Currency, { uzsPerUnit: number; at: string; from: 'auto' | 'manual' }>>;
  status: Status;
  onboarded: boolean;
  hideAmounts: boolean;
  lockEnabled: boolean;
  notifyBudget: boolean;
  notifyRecurring: boolean;
  notifyWeekly: boolean;
  notifyDebts: boolean;
  notifyGroups: boolean;
  islamicEnabled: boolean;
  budgetMethod: Method;
  learn: { tips: boolean; guides: string[]; news: boolean };
  monthlyIncomeMinor: number | null;
  savingsPct: number;
  planManualMinor: number | null;
  payCfg: PayCfg;
  features: Record<FeatureKey, FeatureState>;
  earlyTester: boolean;
  botStarted: boolean;
  isOwner: boolean;
  pendingRequest: boolean;
  invite: Invite | null;
  botUsername: string;
}

export interface Account {
  id: number;
  name: string;
  kind: 'cash' | 'card' | 'bank' | 'savings' | 'other';
  currency: Currency;
  initialMinor: number;
  archived: boolean;
  sort: number;
  balanceMinor: number;
}

export interface Category {
  id: number;
  kind: 'expense' | 'income';
  key: string | null;
  name: string;
  icon: string;
  color: string;
  hidden: boolean;
  sort: number;
  needGroup: 'needs' | 'wants' | 'give' | null;
  kakeiboGroup: 'survival' | 'optional' | 'culture' | 'unexpected' | null;
}

export interface Operation {
  id: number;
  type: 'expense' | 'income' | 'transfer';
  amountMinor: number;
  currency: Currency;
  accountId: number;
  toAccountId: number | null;
  toAmountMinor: number | null;
  categoryId: number | null;
  note: string | null;
  occurredAt: string;
  source: string;
  parentId?: number | null;
  feeMinor?: number | null;
  unexpected?: boolean;
}

export interface Template {
  id: number;
  name: string;
  type: 'expense' | 'income';
  amountMinor: number;
  currency: Currency;
  accountId: number;
  categoryId: number | null;
  note: string | null;
}

export interface Home {
  today: string;
  safe: SafeResult & { periodStart?: string; nextPayDay?: string };
  payMode?: 'monthly' | 'two' | 'irregular';
  monthIncomeMinor: number;
  monthExpenseMinor: number;
  accounts: Account[];
  totalMinor: number;
  totalMissingRates: boolean;
  ratesDay: string | null;
  missingRates: boolean;
  recent: Operation[];
  widgets: WidgetId[];
  method: Method;
  extras: Partial<Record<WidgetId, unknown>>;
  tip: { trigger: string; text: string; lesson: string; lessonTitle: string } | null;
}

export type Analytics = Omit<AnalyticsResult, never> & { currency: Currency; ratesDay: string | null; missingRates: boolean; firstOperationAt: string | null };

export interface Budget {
  id: number;
  categoryId: number;
  amountMinor: number;
  spentMinor: number;
  pct: number;
}
export interface Recurring {
  id: number;
  type: 'expense' | 'income';
  amountMinor: number;
  currency: Currency;
  accountId: number;
  categoryId: number | null;
  note: string;
  dayOfMonth: number;
  mode: 'auto' | 'confirm';
  nextDate: string;
  active: boolean;
}
export interface Goal {
  id: number;
  name: string;
  targetMinor: number;
  currency: Currency;
  deadline: string | null;
  archived: boolean;
  savedMinor: number;
  pct: number;
  monthlyMinor: number;
  etaMonths: number | null;
}
export interface Debt {
  id: number;
  direction: 'owed_to_me' | 'i_owe';
  person: string;
  amountMinor: number;
  currency: Currency;
  note: string | null;
  dueDate: string | null;
  remind: boolean;
  settledAt: string | null;
  paidMinor: number;
  remainingMinor: number;
  interestBp: number | null;
  minPaymentMinor: number | null;
}

export interface PlanData {
  budgets: Budget[];
  recurring: Recurring[];
  goals: Goal[];
  debts: Debt[];
}
