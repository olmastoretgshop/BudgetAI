import {
  bigint,
  boolean,
  customType,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

/**
 * Puldon database.
 * Money is always a whole number in the smallest unit (tiyin / cents): amount_minor.
 * Times are stored in UTC (timestamptz); "today", "this month" use Asia/Tashkent (UTC+5, no daylight saving).
 */

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' });
const ts = (name: string) => timestamp(name, { withTimezone: true });
const money = (name: string) => bigint(name, { mode: 'number' });

// ───────────────────────────── App-wide ─────────────────────────────

/** Small app-wide values: the site address, keep-alive times, cached rates and prices, the welcome picture id… */
export const settings = pgTable('settings', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: ts('updated_at').defaultNow().notNull(),
});

// ───────────────────────────── People ─────────────────────────────

/**
 * People. status:
 *   new      – opened the app or bot, has not asked to join yet
 *   pending  – asked to join, waiting for the owner
 *   active   – can use Puldon
 *   blocked  – access paused by the owner (data kept)
 * The owner is NOT a column: it is whoever has OWNER_TELEGRAM_ID (server setting).
 */
export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    telegramId: bigint('telegram_id', { mode: 'number' }).notNull(),
    firstName: text('first_name').notNull().default(''),
    lastName: text('last_name'),
    username: text('username'),
    lang: text('lang').notNull().default('uz'),
    theme: text('theme').notNull().default('auto'),
    accent: text('accent'),
    skin: text('skin'), // null = standard look; 'rishton' = the invite-reward theme (5 active friends)
    mainCurrency: text('main_currency').notNull().default('UZS'),
    displayCurrency: text('display_currency'), // "Show amounts in": null = each amount in its own currency
    rateSource: text('rate_source').notNull().default('cbu'), // cbu | global | mine
    myRates: jsonb('my_rates'), // { USD: { uzsPerUnit, at, from: 'auto' | 'manual' } } — learned from the person's own exchanges
    notifyGroups: boolean('notify_groups').notNull().default(true), // bot messages from family and friends groups
    joinedVia: text('joined_via'), // invite | circle | request (a family / friends group link doesn't use up personal invites)
    islamic: jsonb('islamic'), // Islamic finance settings (zakat, fitr, sadaqa goal…); null = never switched on
    status: text('status').notNull().default('new'),
    onboarded: boolean('onboarded').notNull().default(false),
    botStarted: boolean('bot_started').notNull().default(false),
    // invites
    inviteCode: text('invite_code').notNull(),
    invitedBy: integer('invited_by'),
    activeFriendAt: ts('active_friend_at'), // became an "active" invited friend (10 operations in 14 days)
    // VIP: set only by the owner. Unlocks every reward and +15 invites.
    vip: boolean('vip').notNull().default(false),
    // Change 21: early access. A tester gets every feature that is switched off for everyone; early_features are
    // the ones given to this person by name (["loans", "group_chat"…]).
    earlyTester: boolean('early_tester').notNull().default(false),
    earlyFeatures: jsonb('early_features'),
    vipSince: ts('vip_since'),
    // plan (safe to spend)
    monthlyIncomeMinor: money('monthly_income_minor'),
    savingsPct: integer('savings_pct').notNull().default(10),
    planManualMinor: money('plan_manual_minor'),
    // Stage H: budgeting method and Home widgets
    budgetMethod: text('budget_method').notNull().default('safe'), // safe | ratio | kakeibo | payfirst | envelopes | jars
    budgetCfg: jsonb('budget_cfg').notNull().default({}), // each method's own settings, kept when switching
    homeWidgets: jsonb('home_widgets'), // ordered widget ids on Home; null = the default layout
    // Stage I: learning — tips on/off, first-time guides seen, "What's new" seen, today's tip
    learn: jsonb('learn').notNull().default({}),
    // Stage K: pay days — { mode: 'monthly' | 'two' | 'irregular', days: [advance, salary], amounts: [minor, minor], reservePct }
    payCfg: jsonb('pay_cfg'),
    // preferences
    hideAmounts: boolean('hide_amounts').notNull().default(false),
    lockEnabled: boolean('lock_enabled').notNull().default(false),
    notifyBudget: boolean('notify_budget').notNull().default(true),
    notifyRecurring: boolean('notify_recurring').notNull().default(true),
    notifyWeekly: boolean('notify_weekly').notNull().default(true),
    notifyDebts: boolean('notify_debts').notNull().default(true),
    // lifecycle
    joinedAt: ts('joined_at'),
    lastSeenAt: ts('last_seen_at'),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('users_telegram_id_uq').on(t.telegramId),
    uniqueIndex('users_invite_code_uq').on(t.inviteCode),
    index('users_invited_by_idx').on(t.invitedBy),
  ],
);

/** Join requests from people without an invite. msgs = where the request was posted (to keep buttons in sync). */
export const joinRequests = pgTable(
  'join_requests',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    note: text('note'),
    status: text('status').notNull().default('pending'), // pending | approved | declined
    msgs: jsonb('msgs').notNull().default([]), // [{chat, msg}]
    createdAt: ts('created_at').defaultNow().notNull(),
    decidedAt: ts('decided_at'),
    decidedBy: integer('decided_by'),
  },
  (t) => [index('join_requests_user_idx').on(t.userId)],
);

// ───────────────────────────── Money ─────────────────────────────

/** Accounts: cash, cards, savings… Balance = initial + operations. */
export const accounts = pgTable(
  'accounts',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    name: text('name').notNull(),
    kind: text('kind').notNull().default('cash'), // cash | card | bank | savings | other
    currency: text('currency').notNull().default('UZS'),
    initialMinor: money('initial_minor').notNull().default(0),
    archived: boolean('archived').notNull().default(false),
    sort: integer('sort').notNull().default(0),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('accounts_user_idx').on(t.userId)],
);

/** Categories: each belongs to expenses or income. key = default category (for the text parser), null for custom ones. */
export const categories = pgTable(
  'categories',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    kind: text('kind').notNull(), // expense | income
    key: text('key'),
    name: text('name').notNull(),
    icon: text('icon').notNull().default('dot'),
    color: text('color').notNull().default('#5AA9F0'),
    hidden: boolean('hidden').notNull().default(false),
    sort: integer('sort').notNull().default(0),
    needGroup: text('need_group'), // ratio methods: needs | wants | give; null = the default for its key
    kakeiboGroup: text('kakeibo_group'), // Kakeibo: survival | optional | culture | unexpected; null = default
  },
  (t) => [index('categories_user_idx').on(t.userId)],
);

/**
 * Operations. type: expense | income | transfer.
 * Transfer: money leaves account_id (amount_minor) and arrives in to_account_id (to_amount_minor, may differ by currency).
 * deleted_at: soft delete for Undo; purged after 7 days.
 */
export const operations = pgTable(
  'operations',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    type: text('type').notNull(),
    amountMinor: money('amount_minor').notNull(),
    currency: text('currency').notNull(),
    accountId: integer('account_id').notNull(),
    toAccountId: integer('to_account_id'),
    toAmountMinor: money('to_amount_minor'),
    categoryId: integer('category_id'),
    note: text('note'),
    occurredAt: ts('occurred_at').notNull(),
    source: text('source').notNull().default('app'), // app | bot | recurring | template | import
    recurringId: integer('recurring_id'),
    parentId: integer('parent_id'), // a transfer's commission: the expense points at its transfer
    importId: integer('import_id'), // added by an import (Undo removes them)
    unexpected: boolean('unexpected').notNull().default(false), // Kakeibo: this one expense was unexpected
    createdAt: ts('created_at').defaultNow().notNull(),
    updatedAt: ts('updated_at').defaultNow().notNull(),
    deletedAt: ts('deleted_at'),
  },
  (t) => [index('operations_user_time_idx').on(t.userId, t.occurredAt), index('operations_account_idx').on(t.accountId)],
);

/** Imports of a person's own Puldon export file: what was added, so it can be undone. */
export const imports = pgTable(
  'imports',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    fileName: text('file_name'),
    counts: jsonb('counts').notNull().default({}),
    created: jsonb('created').notNull().default({}), // ids added, by table
    createdAt: ts('created_at').defaultNow().notNull(),
    undoneAt: ts('undone_at'),
  },
  (t) => [index('imports_user_idx').on(t.userId)],
);

/** Exchange rates from the Central Bank of Uzbekistan: how many UZS one unit costs, per day. */
export const rates = pgTable(
  'rates',
  {
    day: date('day').notNull(),
    currency: text('currency').notNull(),
    uzsPerUnit: text('uzs_per_unit').notNull(), // decimal as text, e.g. "12850.37"
  },
  (t) => [primaryKey({ columns: [t.day, t.currency] })],
);

// ───────────────────────────── Planning (Stage D) ─────────────────────────────

/** Monthly budget for one expense category, in the person's main currency. */
export const budgets = pgTable(
  'budgets',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    categoryId: integer('category_id').notNull(),
    amountMinor: money('amount_minor').notNull(),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('budgets_user_cat_uq').on(t.userId, t.categoryId)],
);

/** Regular payments and income. mode: auto (recorded by itself) | confirm (the bot asks). */
export const recurring = pgTable(
  'recurring',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    type: text('type').notNull(), // expense | income
    amountMinor: money('amount_minor').notNull(),
    currency: text('currency').notNull(),
    accountId: integer('account_id').notNull(),
    categoryId: integer('category_id'),
    note: text('note').notNull(),
    dayOfMonth: integer('day_of_month').notNull(), // 1..31 (31 = last day in short months)
    mode: text('mode').notNull().default('confirm'),
    nextDate: date('next_date').notNull(), // YYYY-MM-DD, Tashkent
    active: boolean('active').notNull().default(true),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('recurring_user_idx').on(t.userId), index('recurring_next_idx').on(t.nextDate)],
);

/** Savings goals ("jars"). Saved = sum of goal_entries. */
export const goals = pgTable(
  'goals',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    name: text('name').notNull(),
    targetMinor: money('target_minor').notNull(),
    currency: text('currency').notNull(),
    deadline: date('deadline'),
    archived: boolean('archived').notNull().default(false),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('goals_user_idx').on(t.userId)],
);

export const goalEntries = pgTable(
  'goal_entries',
  {
    id: serial('id').primaryKey(),
    goalId: integer('goal_id').notNull(),
    userId: integer('user_id').notNull(),
    amountMinor: money('amount_minor').notNull(), // negative = taken out
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('goal_entries_goal_idx').on(t.goalId)],
);

/** Debts. direction: owed_to_me | i_owe. Remaining = amount − payments. */
export const debts = pgTable(
  'debts',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    direction: text('direction').notNull(),
    person: text('person').notNull(),
    amountMinor: money('amount_minor').notNull(),
    currency: text('currency').notNull(),
    note: text('note'),
    dueDate: date('due_date'),
    remind: boolean('remind').notNull().default(true),
    interestBp: integer('interest_bp'), // debt payoff plan: yearly interest in basis points (24.5% = 2450); null = none
    minPaymentMinor: money('min_payment_minor'), // debt payoff plan: the smallest monthly payment
    settledAt: ts('settled_at'),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('debts_user_idx').on(t.userId)],
);

export const debtPayments = pgTable(
  'debt_payments',
  {
    id: serial('id').primaryKey(),
    debtId: integer('debt_id').notNull(),
    userId: integer('user_id').notNull(),
    amountMinor: money('amount_minor').notNull(),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('debt_payments_debt_idx').on(t.debtId)],
);

/** Templates / favourites: one tap = one operation. */
export const templates = pgTable(
  'templates',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    name: text('name').notNull(),
    type: text('type').notNull(), // expense | income
    amountMinor: money('amount_minor').notNull(),
    currency: text('currency').notNull(),
    accountId: integer('account_id').notNull(),
    categoryId: integer('category_id'),
    note: text('note'),
    sort: integer('sort').notNull().default(0),
  },
  (t) => [index('templates_user_idx').on(t.userId)],
);

// ───────────────────────────── Bot and scheduled jobs ─────────────────────────────

/** Telegram updates already handled (each update_id once). Purged after 3 days. */
export const tgUpdates = pgTable('tg_updates', {
  updateId: bigint('update_id', { mode: 'number' }).primaryKey(),
  receivedAt: ts('received_at').defaultNow().notNull(),
});

/**
 * Claims for anything sent on a schedule (weekly summary, budget alerts, reminders…).
 * INSERT … ON CONFLICT DO NOTHING: only the run that inserts the key sends the message — never twice.
 */
export const sentKeys = pgTable('sent_keys', {
  key: text('key').primaryKey(),
  createdAt: ts('created_at').defaultNow().notNull(),
});

/** Pending bot actions (e.g. "which amount did you mean?", recurring confirmations). */
export const botStates = pgTable('bot_states', {
  id: serial('id').primaryKey(),
  telegramId: bigint('telegram_id', { mode: 'number' }).notNull(),
  kind: text('kind').notNull(),
  data: jsonb('data').notNull(),
  createdAt: ts('created_at').defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type Account = typeof accounts.$inferSelect;
export type Category = typeof categories.$inferSelect;
export type Operation = typeof operations.$inferSelect;

// ───────────────────────────── Stage F: together (family and friends groups) ─────────────────────────────
// A "circle" is one family or one friends group. Every row below belongs to a circle; the server checks
// membership on every request. Members may be Puldon people (user_id) or just a name (user_id null).

export const circles = pgTable('circles', {
  id: serial('id').primaryKey(),
  kind: text('kind').notNull(), // family | friends
  name: text('name').notNull(),
  currency: text('currency').notNull(), // the group's money: splits, gap and family budget are in it
  description: text('description'),
  emoji: text('emoji'),
  features: jsonb('features'), // { gap: false, … } — switched-off features (default: all on)
  memberPerms: jsonb('member_perms'), // what every member may do (default: lib/circlePerms)
  deleteVote: jsonb('delete_vote'), // { startedBy, startedAt, approved: memberIds } — deleting needs every Puldon member's yes
  islamic: jsonb('islamic'), // group Islamic finance settings: { fitrPerPersonMinor, fitrPeople, fundGoalMinor, fundName }
  createdBy: integer('created_by').notNull(),
  createdAt: ts('created_at').defaultNow().notNull(),
});

export const circleMembers = pgTable(
  'circle_members',
  {
    id: serial('id').primaryKey(),
    circleId: integer('circle_id').notNull(),
    userId: integer('user_id'), // null = just a name
    name: text('name').notNull(),
    role: text('role').notNull().default('member'), // friends: member · family: adult | child
    isOwner: boolean('is_owner').notNull().default(false),
    isAdmin: boolean('is_admin').notNull().default(false),
    rights: jsonb('rights'), // an admin's extra rights, chosen by the owner
    shareLevel: text('share_level').notNull().default('none'), // family: none | totals | full
    leftAt: ts('left_at'),
    joinedAt: ts('joined_at').defaultNow().notNull(),
    // Change 20: the group chat — the last message read, notifications muted, when the bot last nudged them.
    chatReadId: integer('chat_read_id').notNull().default(0),
    chatMuted: boolean('chat_muted').notNull().default(false),
    chatNotifiedAt: ts('chat_notified_at'),
  },
  (t) => [index('circle_members_circle_idx').on(t.circleId), index('circle_members_user_idx').on(t.userId)],
);

/** Invite links: t.me/<bot>?startapp=c_<code>. member_id set = "this is you" for a name already in the group. */
export const circleInvites = pgTable('circle_invites', {
  code: text('code').primaryKey(),
  circleId: integer('circle_id').notNull(),
  createdBy: integer('created_by').notNull(),
  memberId: integer('member_id'),
  role: text('role').notNull().default('member'),
  uses: integer('uses').notNull().default(0),
  createdAt: ts('created_at').defaultNow().notNull(),
  expiresAt: ts('expires_at').notNull(),
  revokedAt: ts('revoked_at'),
});

/** Friends: shared bills. shares = what each member owes of it. */
export const splitExpenses = pgTable(
  'split_expenses',
  {
    id: serial('id').primaryKey(),
    circleId: integer('circle_id').notNull(),
    eventId: integer('event_id'),
    paidBy: integer('paid_by').notNull(), // member id
    amountMinor: money('amount_minor').notNull(),
    note: text('note').notNull(),
    mode: text('mode').notNull().default('equal'), // equal | shares | exact
    occurredAt: ts('occurred_at').notNull(),
    createdBy: integer('created_by').notNull(), // user id
    personalOpId: integer('personal_op_id'), // the payer's own Puldon expense, if they chose one
    qurbani: text('qurbani'), // sheep | cow | camel — a qurbani bought together (shares checked: sheep 1, cow / camel up to 7)
    createdAt: ts('created_at').defaultNow().notNull(),
    deletedAt: ts('deleted_at'),
  },
  (t) => [index('split_expenses_circle_idx').on(t.circleId)],
);

export const splitShares = pgTable(
  'split_shares',
  {
    id: serial('id').primaryKey(),
    expenseId: integer('expense_id').notNull(),
    memberId: integer('member_id').notNull(),
    shareMinor: money('share_minor').notNull(),
    units: integer('units').notNull().default(1), // for "shares" mode
  },
  (t) => [index('split_shares_expense_idx').on(t.expenseId)],
);

/** "Akmal paid me back 100 000". */
export const settlements = pgTable(
  'settlements',
  {
    id: serial('id').primaryKey(),
    circleId: integer('circle_id').notNull(),
    eventId: integer('event_id'),
    fromMember: integer('from_member').notNull(),
    toMember: integer('to_member').notNull(),
    amountMinor: money('amount_minor').notNull(),
    note: text('note'),
    createdBy: integer('created_by').notNull(),
    personalOpId: integer('personal_op_id'),
    createdAt: ts('created_at').defaultNow().notNull(),
    deletedAt: ts('deleted_at'),
  },
  (t) => [index('settlements_circle_idx').on(t.circleId)],
);

/** Friends: trips and events — a named part of the group's bills with its own "who owes what". */
export const circleEvents = pgTable('circle_events', {
  id: serial('id').primaryKey(),
  circleId: integer('circle_id').notNull(),
  name: text('name').notNull(),
  startsOn: date('starts_on').notNull(),
  endsOn: date('ends_on'),
  closedAt: ts('closed_at'),
  createdBy: integer('created_by').notNull(),
  createdAt: ts('created_at').defaultNow().notNull(),
});

/** Friends: gap (rotating savings). Each month everyone pays amount; order[round] receives the pot. */
export const gaps = pgTable('gaps', {
  id: serial('id').primaryKey(),
  circleId: integer('circle_id').notNull(),
  name: text('name').notNull(),
  amountMinor: money('amount_minor').notNull(),
  dayOfMonth: integer('day_of_month').notNull(),
  startMonth: text('start_month').notNull(), // YYYY-MM
  order: jsonb('order').notNull(), // member ids, round 0..n-1
  createdBy: integer('created_by').notNull(),
  createdAt: ts('created_at').defaultNow().notNull(),
  stoppedAt: ts('stopped_at'),
});

export const gapPayments = pgTable(
  'gap_payments',
  {
    id: serial('id').primaryKey(),
    gapId: integer('gap_id').notNull(),
    round: integer('round').notNull(),
    memberId: integer('member_id').notNull(),
    markedBy: integer('marked_by').notNull(),
    paidAt: ts('paid_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('gap_payments_uq').on(t.gapId, t.round, t.memberId)],
);

/** Friends: challenges. Scores come from each participant's own records; only %/days are shown. */
export const challenges = pgTable('challenges', {
  id: serial('id').primaryKey(),
  circleId: integer('circle_id').notNull(),
  kind: text('kind').notNull(), // no_spend | save
  startsOn: date('starts_on').notNull(),
  endsOn: date('ends_on').notNull(),
  createdBy: integer('created_by').notNull(),
  createdAt: ts('created_at').defaultNow().notNull(),
});

export const challengeMembers = pgTable(
  'challenge_members',
  {
    id: serial('id').primaryKey(),
    challengeId: integer('challenge_id').notNull(),
    memberId: integer('member_id').notNull(),
    joinedAt: ts('joined_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('challenge_members_uq').on(t.challengeId, t.memberId)],
);

/** Family: money pools of the household (family cash, household card…), separate from personal accounts. */
export const familyAccounts = pgTable('family_accounts', {
  id: serial('id').primaryKey(),
  circleId: integer('circle_id').notNull(),
  name: text('name').notNull(),
  currency: text('currency').notNull(),
  initialMinor: money('initial_minor').notNull().default(0),
  archived: boolean('archived').notNull().default(false),
  createdAt: ts('created_at').defaultNow().notNull(),
});

export const familyOps = pgTable(
  'family_ops',
  {
    id: serial('id').primaryKey(),
    circleId: integer('circle_id').notNull(),
    accountId: integer('account_id').notNull(),
    type: text('type').notNull(), // expense | income
    amountMinor: money('amount_minor').notNull(),
    categoryKey: text('category_key'), // one of the built-in category keys (shown in each person's language)
    note: text('note'),
    occurredAt: ts('occurred_at').notNull(),
    memberId: integer('member_id').notNull(), // who recorded it
    personalOpId: integer('personal_op_id'), // a top-up from someone's own account
    createdAt: ts('created_at').defaultNow().notNull(),
    deletedAt: ts('deleted_at'),
  },
  (t) => [index('family_ops_circle_time_idx').on(t.circleId, t.occurredAt)],
);

export const familyBudgets = pgTable(
  'family_budgets',
  {
    id: serial('id').primaryKey(),
    circleId: integer('circle_id').notNull(),
    categoryKey: text('category_key').notNull(),
    amountMinor: money('amount_minor').notNull(), // per month, in the family currency
  },
  (t) => [uniqueIndex('family_budgets_uq').on(t.circleId, t.categoryKey)],
);

export const familyGoals = pgTable('family_goals', {
  id: serial('id').primaryKey(),
  circleId: integer('circle_id').notNull(),
  name: text('name').notNull(),
  targetMinor: money('target_minor').notNull(),
  deadline: date('deadline'),
  createdBy: integer('created_by').notNull(),
  archived: boolean('archived').notNull().default(false),
  createdAt: ts('created_at').defaultNow().notNull(),
});

export const familyGoalEntries = pgTable(
  'family_goal_entries',
  {
    id: serial('id').primaryKey(),
    goalId: integer('goal_id').notNull(),
    memberId: integer('member_id').notNull(),
    amountMinor: money('amount_minor').notNull(), // negative = taken out
    note: text('note'),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('family_goal_entries_goal_idx').on(t.goalId)],
);

/** Family: to'yona book — gifts given and received at weddings and other occasions. */
export const familyGifts = pgTable(
  'family_gifts',
  {
    id: serial('id').primaryKey(),
    circleId: integer('circle_id').notNull(),
    direction: text('direction').notNull(), // given | received
    person: text('person').notNull(),
    occasion: text('occasion').notNull(), // wedding | birth | birthday | housewarming | funeral | other
    eventDate: date('event_date').notNull(),
    amountMinor: money('amount_minor'),
    currency: text('currency'),
    item: text('item'),
    note: text('note'),
    returned: boolean('returned').notNull().default(false), // received: given back already
    createdBy: integer('created_by').notNull(),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('family_gifts_circle_idx').on(t.circleId)],
);

/** Family: pocket money for a child. */
export const allowances = pgTable('allowances', {
  id: serial('id').primaryKey(),
  circleId: integer('circle_id').notNull(),
  childMember: integer('child_member').notNull(),
  amountMinor: money('amount_minor').notNull(),
  period: text('period').notNull(), // weekly | monthly
  dayNo: integer('day_no').notNull(), // weekly: 1 (Mon) .. 7 · monthly: 1 .. 31
  nextDate: date('next_date').notNull(),
  active: boolean('active').notNull().default(true),
  createdBy: integer('created_by').notNull(),
  split: jsonb('split'), // kids' jars: { spend, save, give } in %; null = all to Spend
});

export const pocketEntries = pgTable(
  'pocket_entries',
  {
    id: serial('id').primaryKey(),
    circleId: integer('circle_id').notNull(),
    childMember: integer('child_member').notNull(),
    amountMinor: money('amount_minor').notNull(), // + given, − spent
    note: text('note'),
    source: text('source').notNull().default('manual'), // allowance | manual | spend
    jar: text('jar'), // kids' jars: spend | save | give; null = spend
    createdBy: integer('created_by').notNull(), // member id
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('pocket_entries_child_idx').on(t.circleId, t.childMember)],
);

/** Family: the shared shopping list. */
export const listItems = pgTable(
  'list_items',
  {
    id: serial('id').primaryKey(),
    circleId: integer('circle_id').notNull(),
    text: text('text').notNull(),
    qty: text('qty'),
    addedBy: integer('added_by').notNull(),
    doneBy: integer('done_by'),
    doneAt: ts('done_at'),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('list_items_circle_idx').on(t.circleId)],
);

/** Group sadaqa / ehson fund (Islamic finance in groups): money put in by members, given out to people in need. */
export const circleFund = pgTable(
  'circle_fund',
  {
    id: serial('id').primaryKey(),
    circleId: integer('circle_id').notNull(),
    kind: text('kind').notNull(), // in | out
    memberId: integer('member_id').notNull(), // in: who gave; out: who handed it over
    amountMinor: money('amount_minor').notNull(),
    note: text('note'),
    createdBy: integer('created_by').notNull(), // user id of whoever recorded it
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('circle_fund_circle_idx').on(t.circleId)],
);

// ───────────────────────────── Stage H: budgeting methods and tools ─────────────────────────────

/** Kakeibo month: what the person had, what they wanted to save, and what they'd do better (the journal). */
export const monthNotes = pgTable(
  'month_notes',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    month: text('month').notNull(), // YYYY-MM
    haveMinor: money('have_minor'),
    saveMinor: money('save_minor'),
    reflection: text('reflection'),
    updatedAt: ts('updated_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('month_notes_user_month_uq').on(t.userId, t.month)],
);

/**
 * Envelopes and jars (zero-based budgeting, Six Jars, Barefoot buckets). One envelope = some expense
 * categories (possibly none: a savings jar). pct = the share of each income it gets automatically (jars).
 */
export const envelopes = pgTable(
  'envelopes',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    mode: text('mode').notNull().default('envelopes'), // envelopes | jars (two separate sets)
    name: text('name').notNull(),
    key: text('key'), // preset jar key (necessities, play, blow, mojo…); null = the person's own
    icon: text('icon').notNull().default('wallet'),
    color: text('color').notNull().default('#5AA9F0'),
    categoryIds: jsonb('category_ids').notNull().default([]),
    pct: integer('pct'), // jars: % of income
    targetMinor: money('target_minor'), // Barefoot Mojo: when full, its share flows on
    rollover: boolean('rollover').notNull().default(true), // false = what's left goes back at month end
    sort: integer('sort').notNull().default(0),
    archived: boolean('archived').notNull().default(false),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('envelopes_user_idx').on(t.userId)],
);

/** Money given to (+) or taken from (−) an envelope. A move between envelopes is two rows. */
export const envelopeMoves = pgTable(
  'envelope_moves',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    envelopeId: integer('envelope_id').notNull(),
    amountMinor: money('amount_minor').notNull(),
    kind: text('kind').notNull().default('assign'), // assign | move | month_end
    month: text('month').notNull(), // YYYY-MM
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('envelope_moves_user_idx').on(t.userId), index('envelope_moves_env_idx').on(t.envelopeId)],
);

/** Big known costs (sinking funds): Navruz, Ramadan, school, heating, to'y, Umrah… */
export const bigCosts = pgTable(
  'big_costs',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    kind: text('kind').notNull().default('custom'), // navruz | ramadan | school | heating | toy | umrah | custom
    name: text('name').notNull(),
    amountMinor: money('amount_minor').notNull(),
    currency: text('currency').notNull(),
    dueDate: date('due_date').notNull(),
    yearly: boolean('yearly').notNull().default(true),
    savedMinor: money('saved_minor').notNull().default(0),
    archived: boolean('archived').notNull().default(false),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('big_costs_user_idx').on(t.userId)],
);

/** 30-day wish list: wait before buying; then buy, skip (counted as not spent) or wait more. */
export const wishes = pgTable(
  'wishes',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    name: text('name').notNull(),
    priceMinor: money('price_minor').notNull(),
    currency: text('currency').notNull(),
    waitDays: integer('wait_days').notNull().default(30),
    decideOn: date('decide_on').notNull(),
    status: text('status').notNull().default('waiting'), // waiting | bought | skipped
    decidedAt: ts('decided_at'),
    operationId: integer('operation_id'),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('wishes_user_idx').on(t.userId), index('wishes_decide_idx').on(t.decideOn)],
);

/** Personal savings challenges: 52-week (week n = n × start) and no-spend days. */
export const personalChallenges = pgTable(
  'personal_challenges',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    kind: text('kind').notNull(), // week52 | nospend
    startDate: date('start_date').notNull(),
    cfg: jsonb('cfg').notNull().default({}), // week52: {stepMinor, reverse, currency} · nospend: {days, allowed: categoryIds}
    endedAt: ts('ended_at'),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('personal_challenges_user_idx').on(t.userId)],
);

/** 52-week challenge: the weeks the person put money aside. */
export const challengeMarks = pgTable(
  'challenge_marks',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    challengeId: integer('challenge_id').notNull(),
    n: integer('n').notNull(),
    amountMinor: money('amount_minor').notNull(),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('challenge_marks_uq').on(t.challengeId, t.n)],
);

// ───────────────────────────── Stage I: learn ─────────────────────────────

/** Lessons finished (all quiz answers right). The content itself lives in src/lib/learn/content. */
export const lessonProgress = pgTable(
  'lesson_progress',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    lessonKey: text('lesson_key').notNull(),
    attempts: integer('attempts').notNull().default(0),
    doneAt: ts('done_at'),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('lesson_progress_uq').on(t.userId, t.lessonKey)],
);

/** Learn and earn: a parent's reward for a child's lesson, paid into the child's Save jar when it's done. */
export const learnRewards = pgTable(
  'learn_rewards',
  {
    id: serial('id').primaryKey(),
    circleId: integer('circle_id').notNull(),
    childMember: integer('child_member').notNull(),
    childUserId: integer('child_user_id').notNull(),
    lessonKey: text('lesson_key').notNull(),
    amountMinor: money('amount_minor').notNull(),
    createdBy: integer('created_by').notNull(), // user id of the parent
    createdAt: ts('created_at').defaultNow().notNull(),
    doneAt: ts('done_at'),
    cancelledAt: ts('cancelled_at'),
  },
  (t) => [index('learn_rewards_child_idx').on(t.childUserId), index('learn_rewards_circle_idx').on(t.circleId)],
);

/** Monthly money check-up answers and the suggested course. */
export const checkups = pgTable(
  'checkups',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    answers: jsonb('answers').notNull(),
    score: integer('score').notNull(),
    courseKey: text('course_key'),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('checkups_user_idx').on(t.userId)],
);

// ───────────────────────────── Stage K: more money tools ─────────────────────────────

/**
 * Loans and nasiya, with the truth check. Everything the person knows about it: what was advertised,
 * what they really received, the fees, the contract's numbers and (optionally) the bank's own schedule.
 */
export const loans = pgTable(
  'loans',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    kind: text('kind').notNull().default('bank'), // bank | micro | nasiya | other
    lender: text('lender').notNull(),
    name: text('name'), // what it was for (car, phone…)
    currency: text('currency').notNull().default('UZS'),
    cashPriceMinor: money('cash_price_minor'), // nasiya / car: the price if paid in cash today
    receivedMinor: money('received_minor').notNull(), // the money (or goods' value) actually received
    downMinor: money('down_minor').notNull().default(0),
    advertisedBp: integer('advertised_bp'), // the rate in the advert / contract, basis points
    advertisedBasis: text('advertised_basis').notNull().default('year'), // year | month
    termMonths: integer('term_months').notNull(),
    paymentType: text('payment_type').notNull().default('equal'), // equal | decreasing | flat | unknown
    firstDue: date('first_due').notNull(),
    upfrontFeesMinor: money('upfront_fees_minor').notNull().default(0),
    monthlyFeesMinor: money('monthly_fees_minor').notNull().default(0),
    insuranceYearlyMinor: money('insurance_yearly_minor').notNull().default(0),
    contractMonthlyMinor: money('contract_monthly_minor'), // the monthly payment written in the contract
    contractTotalMinor: money('contract_total_minor'), // the total written in the contract
    schedule: jsonb('schedule'), // the bank's own schedule: [{ n, amountMinor, principalMinor?, interestMinor?, feesMinor? }]
    accountId: integer('account_id'), // "Paid" records an expense from this account
    closedAt: ts('closed_at'),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('loans_user_idx').on(t.userId)],
);

/** What the person really paid, as they record it (with the bank's split, if they have it). */
export const loanPayments = pgTable(
  'loan_payments',
  {
    id: serial('id').primaryKey(),
    loanId: integer('loan_id').notNull(),
    userId: integer('user_id').notNull(),
    paidOn: date('paid_on').notNull(),
    amountMinor: money('amount_minor').notNull(),
    principalMinor: money('principal_minor'),
    interestMinor: money('interest_minor'),
    feesMinor: money('fees_minor'),
    penaltyMinor: money('penalty_minor'),
    early: boolean('early').notNull().default(false),
    operationId: integer('operation_id'),
    note: text('note'),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('loan_payments_loan_idx').on(t.loanId)],
);

/** Bank deposits, with what the bank actually credited (to check against the promised rate). */
export const deposits = pgTable(
  'deposits',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    bank: text('bank').notNull(),
    currency: text('currency').notNull().default('UZS'),
    amountMinor: money('amount_minor').notNull(),
    rateBp: integer('rate_bp').notNull(),
    termMonths: integer('term_months').notNull(),
    startDate: date('start_date').notNull(),
    capitalization: text('capitalization').notNull().default('monthly'), // monthly | end | paid_out
    accountId: integer('account_id'), // the account it is kept in (then it isn't counted twice in net worth)
    recordIncome: boolean('record_income').notNull().default(false),
    closedAt: ts('closed_at'),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('deposits_user_idx').on(t.userId)],
);

export const depositCredits = pgTable(
  'deposit_credits',
  {
    id: serial('id').primaryKey(),
    depositId: integer('deposit_id').notNull(),
    userId: integer('user_id').notNull(),
    onDate: date('on_date').notNull(),
    kind: text('kind').notNull().default('interest'), // interest | topup | withdrawal
    amountMinor: money('amount_minor').notNull(),
    operationId: integer('operation_id'),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('deposit_credits_dep_idx').on(t.depositId)],
);

/** Gold: bars (999.9) and jewellery (585, 750…), valued at the Central Bank of Uzbekistan's prices. */
export const goldItems = pgTable(
  'gold_items',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    kind: text('kind').notNull().default('bar'), // bar | jewelry | coin
    name: text('name'),
    grams: text('grams').notNull(), // decimal as text
    fineness: integer('fineness').notNull().default(999),
    paidMinor: money('paid_minor'),
    boughtOn: date('bought_on'),
    soldAt: ts('sold_at'),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('gold_items_user_idx').on(t.userId)],
);

/** Property, car and other valuables: an estimated value for net worth. */
export const valuables = pgTable(
  'valuables',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    kind: text('kind').notNull().default('other'), // property | car | other
    name: text('name').notNull(),
    valueMinor: money('value_minor').notNull(),
    currency: text('currency').notNull().default('UZS'),
    updatedAt: ts('updated_at').defaultNow().notNull(),
    soldAt: ts('sold_at'),
  },
  (t) => [index('valuables_user_idx').on(t.userId)],
);

/** Utility meters (gas, electricity, water…) and their monthly readings and bills. */
export const meters = pgTable(
  'meters',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    kind: text('kind').notNull().default('electricity'), // electricity | gas | water | heating | other
    name: text('name').notNull(),
    unit: text('unit').notNull().default('kWh'),
    remindDay: integer('remind_day'), // day of month for the bot's "time to read the meter"
    archived: boolean('archived').notNull().default(false),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('meters_user_idx').on(t.userId)],
);

export const meterReadings = pgTable(
  'meter_readings',
  {
    id: serial('id').primaryKey(),
    meterId: integer('meter_id').notNull(),
    userId: integer('user_id').notNull(),
    month: text('month').notNull(), // YYYY-MM
    reading: text('reading').notNull(), // decimal as text
    billMinor: money('bill_minor'),
    currency: text('currency').notNull().default('UZS'),
    operationId: integer('operation_id'),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('meter_readings_uq').on(t.meterId, t.month)],
);

/** What the person decided about a repeating payment: keep, ignore, or "remind me to cancel" on a day. */
export const subscriptionMarks = pgTable(
  'subscription_marks',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    key: text('key').notNull(),
    status: text('status').notNull(), // keep | ignore | cancel
    remindOn: date('remind_on'),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('subscription_marks_uq').on(t.userId, t.key)],
);

/** Net worth at the start of each month (for the chart). */
export const networthSnapshots = pgTable(
  'networth_snapshots',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    month: text('month').notNull(),
    assetsMinor: money('assets_minor').notNull(),
    debtsMinor: money('debts_minor').notNull(),
    parts: jsonb('parts').notNull().default({}),
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [uniqueIndex('networth_snapshots_uq').on(t.userId, t.month)],
);

// ───────────────────────────── Change 20: group chat, feedback ─────────────────────────────

/** A message in a group's chat. The author is a member (it stays as their name if they leave). Deleting keeps a "deleted" line. */
export const circleMessages = pgTable(
  'circle_messages',
  {
    id: serial('id').primaryKey(),
    circleId: integer('circle_id').notNull(),
    memberId: integer('member_id').notNull(),
    text: text('text').notNull(),
    replyTo: integer('reply_to'),
    source: text('source').notNull().default('app'), // app | bot (a reply to the bot's notice)
    editedAt: ts('edited_at'),
    deletedAt: ts('deleted_at'),
    deletedBy: integer('deleted_by'), // member id
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('circle_messages_circle_idx').on(t.circleId, t.id)],
);

/** Feedback to the owner: from the app (About → Feedback, or a screen's help) or the bot (/feedback). */
export const feedback = pgTable(
  'feedback',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id').notNull(),
    kind: text('kind').notNull(), // idea | problem | praise | question
    text: text('text').notNull(),
    source: text('source').notNull().default('app'), // app | bot
    screen: text('screen'), // the screen it was sent from
    appVersion: text('app_version'),
    platform: text('platform'), // Telegram's: ios, android, tdesktop, macos, web…
    tgVersion: text('tg_version'),
    lang: text('lang'),
    hasImage: boolean('has_image').notNull().default(false),
    status: text('status').notNull().default('new'), // new | seen | done
    reply: text('reply'),
    repliedAt: ts('replied_at'),
    archiveMsg: jsonb('archive_msg'), // { chat, msg } of the post in the 💬 Feedback topic
    createdAt: ts('created_at').defaultNow().notNull(),
  },
  (t) => [index('feedback_user_idx').on(t.userId), index('feedback_status_idx').on(t.status)],
);
