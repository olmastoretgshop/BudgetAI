import { and, asc, desc, eq, gte, inArray, isNull, lt, lte } from 'drizzle-orm';
import { getDb } from '@/db';
import * as S from '@/db/schema';
import * as B from '@/lib/budgeting';
import { addDays, dayKey, dayKeyToDate, daysInMonth, monthKey, startOfMonth, tashkentMidnight, tashkentParts } from '@/lib/dates';
import { HIJRI_EVENTS, nextHijriDate } from '@/lib/hijri';
import { formatMoney, type Currency } from '@/lib/money';
import { claim } from './store';
import { selfAuth, type Auth, type UserRow } from './auth';
import { asLang, msg } from './messages';
import { createOperation, listAccounts, listCategories, ownAccount, type OperationRow } from './money';
import { committedThisMonth } from './plan';
import { converter } from './rates';
import { bad, notFound } from './router';
import { esc, sendSafe } from './telegram';
import { openAppKeyboard } from './users';
import * as v from './validate';

/**
 * Stage H: budgeting methods (safe to spend, ratios, Kakeibo, pay yourself first, envelopes, jars), Home widgets,
 * and the money tools (big known costs, 30-day wish list, savings challenges, debt payoff plan).
 * The maths lives in lib/budgeting.ts; this file reads the person's data and saves their choices.
 * Puldon only RECORDS: "put aside" and "assign" never move real money in a bank.
 */

const fmt = (minor: number, cur: string, lang: string) => esc(formatMoney(minor, cur as Currency, asLang(lang)));
const self = (user: UserRow): Auth => selfAuth(user);

// ───────────────────────────── Settings of each method ─────────────────────────────

export interface BudgetCfg {
  ratio: B.RatioCfg;
  payfirst: B.PayFirstCfg;
  envelopes: { start: string | null; startMinor: number };
  jars: { start: string | null; startMinor: number; preset: 'six' | 'barefoot' | null };
  debtPlan: { monthlyMinor: number | null; order: B.PayoffOrder };
  bigInSafe: boolean; // count big costs' monthly set-aside in "safe to spend"
}

export function cfgOf(u: Pick<UserRow, 'budgetCfg'>): BudgetCfg {
  const c = (u.budgetCfg ?? {}) as Partial<BudgetCfg>;
  return {
    ratio: { ...B.DEFAULT_RATIO, ...(c.ratio ?? {}), custom: { ...B.DEFAULT_RATIO.custom, ...(c.ratio?.custom ?? {}) } },
    payfirst: { ...B.DEFAULT_PAYFIRST, ...(c.payfirst ?? {}) },
    envelopes: { start: null, startMinor: 0, ...(c.envelopes ?? {}) },
    jars: { start: null, startMinor: 0, preset: null, ...(c.jars ?? {}) },
    debtPlan: { monthlyMinor: null, order: 'avalanche', ...(c.debtPlan ?? {}) },
    bigInSafe: Boolean(c.bigInSafe),
  };
}

async function saveCfg(userId: number, patch: Partial<BudgetCfg>) {
  const { db } = await getDb();
  const [u] = await db.select({ budgetCfg: S.users.budgetCfg }).from(S.users).where(eq(S.users.id, userId)).limit(1);
  const next = { ...cfgOf(u ?? { budgetCfg: {} }), ...patch };
  await db.update(S.users).set({ budgetCfg: next }).where(eq(S.users.id, userId));
  return next;
}


export function widgetsOf(u: Pick<UserRow, 'homeWidgets'>): B.WidgetId[] {
  return B.cleanWidgets(u.homeWidgets) ?? [...B.DEFAULT_WIDGETS];
}

export async function setWidgets(auth: Auth, input: unknown) {
  const list = input === null ? null : B.cleanWidgets(input);
  if (input !== null && !list) throw bad('invalid', { field: 'widgets' });
  const { db } = await getDb();
  await db.update(S.users).set({ homeWidgets: list }).where(eq(S.users.id, auth.userId));
  return list ?? [...B.DEFAULT_WIDGETS];
}

/** Choose the main method. widgetOnTop = also put its widget at the top of Home. */
export async function setMethod(auth: Auth, body: Record<string, unknown>) {
  const method = v.oneOf(body.method, B.METHODS, 'method');
  const { db } = await getDb();
  const patch: Partial<typeof S.users.$inferInsert> = { budgetMethod: method };
  if (body.widgetOnTop === true) patch.homeWidgets = B.widgetOnTop(widgetsOf(auth.user), B.METHOD_WIDGET[method]);
  await db.update(S.users).set(patch).where(eq(S.users.id, auth.userId));
  return { method, widgets: (patch.homeWidgets as B.WidgetId[] | undefined) ?? widgetsOf(auth.user) };
}

export async function updateCfg(auth: Auth, body: Record<string, unknown>) {
  const cur = cfgOf(auth.user);
  const patch: Partial<BudgetCfg> = {};
  if (body.ratio !== undefined) {
    const r = body.ratio as Record<string, unknown>;
    const preset = v.oneOf(r?.preset ?? cur.ratio.preset, B.RATIO_PRESETS, 'preset');
    const raw = (r?.custom ?? cur.ratio.custom) as Record<string, unknown>;
    const custom = { needs: v.reqInt(raw.needs, 'needs', { min: 0, max: 100 }), wants: v.reqInt(raw.wants, 'wants', { min: 0, max: 100 }), save: v.reqInt(raw.save, 'save', { min: 0, max: 100 }) };
    if (!B.validSplit(custom)) throw bad('split_100');
    patch.ratio = { preset, custom };
  }
  if (body.payfirst !== undefined) {
    const p = body.payfirst as Record<string, unknown>;
    const mode = v.oneOf(p?.mode ?? cur.payfirst.mode, ['pct', 'fixed'] as const, 'mode');
    const value = mode === 'pct' ? v.reqInt(p?.value ?? cur.payfirst.value, 'value', { min: 1, max: 90 }) : v.reqAmount(p?.value ?? cur.payfirst.value, 'value');
    const givePct = v.reqInt(p?.givePct ?? cur.payfirst.givePct, 'givePct', { min: 0, max: 20 });
    let accountId = cur.payfirst.accountId;
    if (p?.accountId !== undefined) accountId = p.accountId === null ? null : (await ownAccount(auth.userId, v.id(p.accountId, 'accountId'))).id;
    patch.payfirst = { mode, value, givePct, accountId };
  }
  if (body.debtPlan !== undefined) {
    const d = body.debtPlan as Record<string, unknown>;
    patch.debtPlan = {
      monthlyMinor: d?.monthlyMinor === null ? null : v.amount(d?.monthlyMinor ?? cur.debtPlan.monthlyMinor, 'monthlyMinor', true),
      order: v.oneOf(d?.order ?? cur.debtPlan.order, ['snowball', 'avalanche'] as const, 'order'),
    };
  }
  if (body.bigInSafe !== undefined) patch.bigInSafe = v.bool(body.bigInSafe, 'bigInSafe');
  return saveCfg(auth.userId, patch);
}

/** A category's groups for the ratio methods and for Kakeibo. null = back to the default. */
export async function setCategoryGroups(auth: Auth, categoryId: number, body: Record<string, unknown>) {
  const { db } = await getDb();
  const [c] = await db.select().from(S.categories).where(and(eq(S.categories.id, categoryId), eq(S.categories.userId, auth.userId))).limit(1);
  if (!c) throw notFound();
  if (c.kind !== 'expense') throw bad('category_kind');
  const patch: Partial<typeof S.categories.$inferInsert> = {};
  if (body.needGroup !== undefined) patch.needGroup = body.needGroup === null ? null : v.oneOf(body.needGroup, B.NEED_GROUPS, 'needGroup');
  if (body.kakeiboGroup !== undefined) patch.kakeiboGroup = body.kakeiboGroup === null ? null : v.oneOf(body.kakeiboGroup, B.K_GROUPS, 'kakeiboGroup');
  const [r] = await db.update(S.categories).set(patch).where(eq(S.categories.id, c.id)).returning();
  return r;
}

// ───────────────────────────── Reading the person's money ─────────────────────────────

interface Exp {
  id: number;
  categoryId: number | null;
  unexpected: boolean;
  main: number;
  at: Date;
}

/** Expenses (or incomes) in [from, to), in the main currency. */
async function opsInMain(user: UserRow, type: 'expense' | 'income', from: Date, to: Date): Promise<Exp[]> {
  const { db } = await getDb();
  const rows = await db
    .select()
    .from(S.operations)
    .where(and(eq(S.operations.userId, user.id), isNull(S.operations.deletedAt), eq(S.operations.type, type), gte(S.operations.occurredAt, from), lt(S.operations.occurredAt, to)))
    .orderBy(asc(S.operations.occurredAt), asc(S.operations.id));
  const { convert } = await converter(user);
  const main = user.mainCurrency as Currency;
  return rows.map((o) => ({ id: o.id, categoryId: o.categoryId, unexpected: o.unexpected, main: convert(o.amountMinor, o.currency as Currency, main) ?? 0, at: o.occurredAt }));
}

const sum = (xs: Exp[]) => xs.reduce((s, x) => s + x.main, 0);
const monthRange = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return { from: tashkentMidnight(y, m, 1), to: tashkentMidnight(y, m + 1, 1) };
};
const prevMonthKey = (key: string) => {
  const [y, m] = key.split('-').map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, '0')}`;
};

/** The month's income: what arrived; before anything arrives, the expected income or last month's. */
async function monthBase(user: UserRow, now: Date) {
  const mk = monthKey(now);
  const { from } = monthRange(mk);
  const income = sum(await opsInMain(user, 'income', from, new Date(now.getTime() + 1)));
  if (income > 0) return { baseMinor: income, source: 'income' as const, incomeMinor: income };
  if (user.monthlyIncomeMinor) return { baseMinor: user.monthlyIncomeMinor, source: 'plan' as const, incomeMinor: 0 };
  const prev = monthRange(prevMonthKey(mk));
  const last = sum(await opsInMain(user, 'income', prev.from, prev.to));
  return { baseMinor: last, source: last > 0 ? ('last_month' as const) : ('none' as const), incomeMinor: 0 };
}

// ───────────────────────────── Ratio methods ─────────────────────────────

export async function ratioData(user: UserRow, now = new Date()) {
  const cfg = cfgOf(user).ratio;
  const cats = await listCategories(user.id);
  const group = new Map(cats.map((c) => [c.id, (c.needGroup as B.NeedGroup | null) ?? B.defaultNeedGroup(c.key)]));
  const { from } = monthRange(monthKey(now));
  const spent: Record<B.NeedGroup, number> = { needs: 0, wants: 0, give: 0 };
  for (const e of await opsInMain(user, 'expense', from, new Date(now.getTime() + 1))) spent[(e.categoryId && group.get(e.categoryId)) || 'wants'] += e.main;
  const base = await monthBase(user, now);
  return { cfg, split: B.splitOf(cfg), source: base.source, ...B.ratioSummary(B.splitOf(cfg), base.baseMinor, spent) };
}

// ───────────────────────────── Kakeibo ─────────────────────────────

async function kakeiboByGroup(user: UserRow, from: Date, to: Date) {
  const cats = await listCategories(user.id);
  const group = new Map(cats.map((c) => [c.id, (c.kakeiboGroup as B.KGroup | null) ?? B.defaultKakeiboGroup(c.key)]));
  const by: Record<B.KGroup, number> = { survival: 0, optional: 0, culture: 0, unexpected: 0 };
  for (const e of await opsInMain(user, 'expense', from, to)) by[e.unexpected ? 'unexpected' : (e.categoryId && group.get(e.categoryId)) || 'optional'] += e.main;
  return by;
}

export async function kakeiboData(user: UserRow, month: string | null, now = new Date()) {
  const mk = month ?? monthKey(now);
  const { from, to } = monthRange(mk);
  const end = to < now ? to : new Date(now.getTime() + 1);
  const { db } = await getDb();
  const [note] = await db.select().from(S.monthNotes).where(and(eq(S.monthNotes.userId, user.id), eq(S.monthNotes.month, mk))).limit(1);
  const byGroup = await kakeiboByGroup(user, from, end);
  const base = mk === monthKey(now) ? await monthBase(user, now) : null;
  const p = tashkentParts(now);
  const current = mk === monthKey(now);
  return {
    month: mk,
    current,
    daysLeft: current ? daysInMonth(p.year, p.month) - p.day + 1 : 0,
    suggestedHaveMinor: base?.baseMinor ?? null,
    reflection: note?.reflection ?? null,
    ...B.kakeiboMonth(byGroup, note?.haveMinor ?? null, note?.saveMinor ?? null),
  };
}

export async function saveMonthNote(auth: Auth, month: string, body: Record<string, unknown>) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) throw bad('invalid', { field: 'month' });
  const patch: Partial<typeof S.monthNotes.$inferInsert> = { updatedAt: new Date() };
  if (body.haveMinor !== undefined) patch.haveMinor = v.amount(body.haveMinor, 'haveMinor', true);
  if (body.saveMinor !== undefined) patch.saveMinor = body.saveMinor === null ? null : v.int(body.saveMinor, 'saveMinor', { min: 0, max: 1e15 });
  if (body.reflection !== undefined) patch.reflection = v.str(body.reflection, 'reflection', { max: 1000, optional: true });
  const { db } = await getDb();
  await db
    .insert(S.monthNotes)
    .values({ userId: auth.userId, month, ...patch })
    .onConflictDoUpdate({ target: [S.monthNotes.userId, S.monthNotes.month], set: patch });
  return kakeiboData(auth.user, month);
}

/** The Kakeibo journal: every month with answers, newest first, with what was spent. */
export async function kakeiboJournal(user: UserRow) {
  const { db } = await getDb();
  const notes = await db.select().from(S.monthNotes).where(eq(S.monthNotes.userId, user.id)).orderBy(desc(S.monthNotes.month)).limit(24);
  if (!notes.length) return [];
  const oldest = monthRange(notes[notes.length - 1].month).from;
  const exps = await opsInMain(user, 'expense', oldest, new Date());
  return notes.map((n) => {
    const { from, to } = monthRange(n.month);
    const spent = sum(exps.filter((e) => e.at >= from && e.at < to));
    const left = n.haveMinor === null ? null : n.haveMinor - spent;
    return { month: n.month, haveMinor: n.haveMinor, saveMinor: n.saveMinor, spentMinor: spent, savedMinor: left, met: left === null || n.saveMinor === null ? null : left >= n.saveMinor, reflection: n.reflection };
  });
}

// ───────────────────────────── Pay yourself first ─────────────────────────────

/** Transfers this month into the savings account, in the main currency. */
async function paidIntoThisMonth(user: UserRow, accountId: number | null, now: Date) {
  if (!accountId) return 0;
  const { db } = await getDb();
  const rows = await db
    .select()
    .from(S.operations)
    .where(and(eq(S.operations.userId, user.id), isNull(S.operations.deletedAt), eq(S.operations.type, 'transfer'), eq(S.operations.toAccountId, accountId), gte(S.operations.occurredAt, startOfMonth(now))));
  const { convert } = await converter(user);
  const accts = await listAccounts(user.id);
  const cur = (accts.find((a) => a.id === accountId)?.currency ?? user.mainCurrency) as Currency;
  return rows.reduce((s, o) => s + (convert(o.toAmountMinor ?? o.amountMinor, cur, user.mainCurrency as Currency) ?? 0), 0);
}

export async function payFirstData(user: UserRow, now = new Date()) {
  const cfg = cfgOf(user).payfirst;
  const main = user.mainCurrency as Currency;
  const { from } = monthRange(monthKey(now));
  const nowPlus = new Date(now.getTime() + 1);
  const income = sum(await opsInMain(user, 'income', from, nowPlus));
  const spent = sum(await opsInMain(user, 'expense', from, nowPlus));
  const target = B.payFirstTarget(cfg, income);
  const paid = await paidIntoThisMonth(user, cfg.accountId, now);
  const bills = await committedThisMonth(user.id, main, now);
  const account = cfg.accountId ? ((await listAccounts(user.id)).find((a) => a.id === cfg.accountId) ?? null) : null;
  return {
    cfg,
    account: account ? { id: account.id, name: account.name, currency: account.currency } : null,
    incomeMinor: income,
    targetMinor: target.saveMinor,
    giveMinor: target.giveMinor,
    paidMinor: paid,
    toPutMinor: Math.max(0, target.saveMinor - paid),
    billsMinor: bills,
    spentMinor: spent,
    freeMinor: income - Math.max(target.saveMinor, paid) - target.giveMinor - bills - spent,
  };
}

/** "Put aside": records a transfer into the savings account (the person moves the real money in their bank app). */
export async function putAside(auth: Auth, body: Record<string, unknown>) {
  const cfg = cfgOf(auth.user).payfirst;
  if (!cfg.accountId) throw bad('payfirst_no_account');
  const from = await ownAccount(auth.userId, v.id(body.fromAccountId, 'fromAccountId'));
  return createOperation(auth.userId, { type: 'transfer', amountMinor: v.reqAmount(body.amountMinor), accountId: from.id, toAccountId: cfg.accountId, note: v.str(body.note, 'note', { max: 200, optional: true }) ?? null }, { auth });
}

/** After an income is saved (method = pay yourself first): the bot asks "put X into Savings?" once. */
export async function payFirstPrompt(userId: number, op: OperationRow) {
  if (op.type !== 'income' || op.deletedAt || (op.source !== 'app' && op.source !== 'bot')) return;
  const { db } = await getDb();
  const [u] = await db.select().from(S.users).where(eq(S.users.id, userId)).limit(1);
  if (!u || u.budgetMethod !== 'payfirst' || !u.botStarted) return;
  if (!(await (await import('./features')).allowed(u, 'methods'))) return;
  const cfg = cfgOf(u).payfirst;
  if (!cfg.accountId || cfg.accountId === op.accountId) return;
  const amount = await payFirstAmountFor(u, op);
  if (amount <= 0 || !(await claim(`pf:${op.id}`))) return;
  const [acc] = await db.select().from(S.accounts).where(eq(S.accounts.id, cfg.accountId)).limit(1);
  await sendSafe(u.telegramId, msg(u.lang, 'pf_ask', { amount: fmt(amount, op.currency, u.lang), account: esc(acc?.name ?? '') }), {
    reply_markup: { inline_keyboard: [[{ text: msg(u.lang, 'pf_yes'), callback_data: `pf:y:${op.id}` }, { text: msg(u.lang, 'pf_no'), callback_data: `pf:n:${op.id}` }]] },
  });
}

async function payFirstAmountFor(u: UserRow, op: OperationRow) {
  const cfg = cfgOf(u).payfirst;
  if (cfg.mode === 'pct') return B.payFirstFor(cfg, op.amountMinor, 0);
  const paid = await paidIntoThisMonth(u, cfg.accountId, new Date());
  const { convert } = await converter(u);
  const leftMain = Math.max(0, cfg.value - paid);
  const leftHere = convert(leftMain, u.mainCurrency as Currency, op.currency as Currency) ?? 0;
  return Math.min(op.amountMinor, leftHere);
}

/** The bot's "Yes, put it aside" / "Not now". */
export async function answerPayFirst(user: UserRow, opId: number, yes: boolean): Promise<string> {
  if (!(await claim(`pfdone:${opId}`))) return msg(user.lang, 'pf_already');
  if (!yes) return msg(user.lang, 'pf_later');
  const { db } = await getDb();
  const [op] = await db.select().from(S.operations).where(and(eq(S.operations.id, opId), eq(S.operations.userId, user.id), isNull(S.operations.deletedAt))).limit(1);
  const cfg = cfgOf(user).payfirst;
  if (!op || !cfg.accountId) return msg(user.lang, 'pf_already');
  const amount = await payFirstAmountFor(user, op);
  if (amount <= 0) return msg(user.lang, 'pf_already');
  await createOperation(user.id, { type: 'transfer', amountMinor: amount, accountId: op.accountId, toAccountId: cfg.accountId, note: msg(user.lang, 'pf_note') }, { source: 'bot' });
  return msg(user.lang, 'pf_done', { amount: fmt(amount, op.currency, user.lang) });
}

// ───────────────────────────── Envelopes and jars ─────────────────────────────

type Mode = 'envelopes' | 'jars';

async function envelopesOf(userId: number, mode: Mode, withArchived = false) {
  const { db } = await getDb();
  const conds = [eq(S.envelopes.userId, userId), eq(S.envelopes.mode, mode)];
  if (!withArchived) conds.push(eq(S.envelopes.archived, false));
  return db.select().from(S.envelopes).where(and(...conds)).orderBy(asc(S.envelopes.sort), asc(S.envelopes.id));
}

export async function envelopesData(user: UserRow, mode: Mode, now = new Date()) {
  const c = cfgOf(user)[mode];
  const all = await envelopesOf(user.id, mode, true);
  const live = all.filter((e) => !e.archived);
  if (!c.start) return { mode, started: false, start: null, startMinor: 0, toAssignMinor: 0, envelopes: [], outsideMonthMinor: 0, month: monthKey(now), preset: mode === 'jars' ? cfgOf(user).jars.preset : null };
  const start = c.start.length > 10 ? new Date(c.start) : dayKeyToDate(c.start);
  const nowPlus = new Date(now.getTime() + 1);
  const mk = monthKey(now);
  const mStart = monthRange(mk).from;
  const incomes = await opsInMain(user, 'income', start, nowPlus);
  const expenses = await opsInMain(user, 'expense', start, nowPlus);
  const { db } = await getDb();
  const moves = all.length ? await db.select().from(S.envelopeMoves).where(and(eq(S.envelopeMoves.userId, user.id), inArray(S.envelopeMoves.envelopeId, all.map((e) => e.id)))) : [];
  // Which envelope pays for a category: the first live one that lists it. Jars: anything else comes from the first jar.
  const byCat = new Map<number, number>();
  for (const e of live) for (const id of (e.categoryIds as number[]) ?? []) if (!byCat.has(id)) byCat.set(id, e.id);
  const spent = new Map<number, { total: number; month: number }>();
  let outside = 0;
  for (const x of expenses) {
    const envId = (x.categoryId && byCat.get(x.categoryId)) || (mode === 'jars' ? live[0]?.id : undefined);
    if (!envId) {
      if (x.at >= mStart) outside += x.main;
      continue;
    }
    const s = spent.get(envId) ?? { total: 0, month: 0 };
    s.total += x.main;
    if (x.at >= mStart) s.month += x.main;
    spent.set(envId, s);
  }
  const r = B.computeEnvelopes({
    mode,
    envs: live.map((e) => ({ id: e.id, key: e.key, pct: e.pct, targetMinor: e.targetMinor, rollover: e.rollover, categoryIds: (e.categoryIds as number[]) ?? [] })),
    startMinor: c.startMinor,
    startThisMonth: start >= mStart,
    incomes: incomes.map((x) => ({ amount: x.main, thisMonth: x.at >= mStart })),
    incomeTotalMinor: sum(incomes),
    moves: moves.map((m) => ({ envelopeId: m.envelopeId, amountMinor: m.amountMinor, thisMonth: m.month === mk })),
    spent,
  });
  const state = new Map(r.envs.map((s) => [s.id, s]));
  return {
    mode,
    started: true,
    start: c.start,
    startMinor: c.startMinor,
    preset: mode === 'jars' ? cfgOf(user).jars.preset : null,
    toAssignMinor: mode === 'jars' ? 0 : r.toAssignMinor,
    month: mk,
    outsideMonthMinor: outside,
    envelopes: live.map((e) => ({ ...state.get(e.id)!, name: e.name, key: e.key, icon: e.icon, color: e.color, categoryIds: (e.categoryIds as number[]) ?? [], pct: e.pct, targetMinor: e.targetMinor, rollover: e.rollover })),
  };
}

async function avgMonthlySpend(user: UserRow, now: Date) {
  const from = addDays(startOfMonth(now), -90);
  const xs = await opsInMain(user, 'expense', from, startOfMonth(now));
  return Math.round(sum(xs) / 3);
}

/** Start envelopes: the money there is now (to share out), optionally one envelope per expense category. */
export async function startEnvelopes(auth: Auth, body: Record<string, unknown>) {
  const startMinor = v.int(body.startMinor ?? 0, 'startMinor', { min: 0, max: 1e15 }) ?? 0;
  const { db } = await getDb();
  if (body.fromCategories === true && !(await envelopesOf(auth.userId, 'envelopes')).length) {
    const cats = (await listCategories(auth.userId)).filter((c) => c.kind === 'expense' && !c.hidden);
    let sort = 0;
    for (const c of cats) await db.insert(S.envelopes).values({ userId: auth.userId, mode: 'envelopes', name: '', icon: c.icon, color: c.color, categoryIds: [c.id], sort: sort++ }); // shown with the category's name (follows language changes)
  }
  const startedAt = new Date().toISOString();
  await saveCfg(auth.userId, { envelopes: { start: startedAt, startMinor } });
  return envelopesData({ ...auth.user, budgetCfg: { ...cfgOf(auth.user), envelopes: { start: startedAt, startMinor } } }, 'envelopes');
}

/** Start jars from a preset (Six Jars or Barefoot buckets). Jars from an earlier start are put away. */
export async function startJars(auth: Auth, body: Record<string, unknown>) {
  const preset = v.oneOf(body.preset, ['six', 'barefoot'] as const, 'preset');
  const startMinor = v.int(body.startMinor ?? 0, 'startMinor', { min: 0, max: 1e15 }) ?? 0;
  const { db } = await getDb();
  await db.update(S.envelopes).set({ archived: true }).where(and(eq(S.envelopes.userId, auth.userId), eq(S.envelopes.mode, 'jars')));
  const cats = (await listCategories(auth.userId)).filter((c) => c.kind === 'expense');
  const avg = await avgMonthlySpend(auth.user, new Date());
  let sort = 0;
  for (const j of B.JAR_PRESETS[preset]) {
    const ids = j.cats === 'rest' ? cats.map((c) => c.id) : cats.filter((c) => c.key && (j.cats as string[]).includes(c.key)).map((c) => c.id);
    await db.insert(S.envelopes).values({ userId: auth.userId, mode: 'jars', name: '', key: j.key, icon: j.icon, color: j.color, categoryIds: ids, pct: j.pct, targetMinor: j.target === 'months3' ? Math.max(avg * 3, 0) || null : null, sort: sort++ });
  }
  const jars = { start: new Date().toISOString(), startMinor, preset };
  await saveCfg(auth.userId, { jars });
  return envelopesData({ ...auth.user, budgetCfg: { ...cfgOf(auth.user), jars } }, 'jars');
}

async function ownEnvelope(userId: number, id: number) {
  const { db } = await getDb();
  const [e] = await db.select().from(S.envelopes).where(and(eq(S.envelopes.id, id), eq(S.envelopes.userId, userId), eq(S.envelopes.archived, false))).limit(1);
  if (!e) throw notFound();
  return e;
}

async function checkEnvelope(userId: number, body: Record<string, unknown>, mode: Mode) {
  const out: Partial<typeof S.envelopes.$inferInsert> = {};
  if (body.name !== undefined) out.name = v.reqStr(body.name, 'name', 40);
  if (body.icon !== undefined) out.icon = v.reqStr(body.icon, 'icon', 20);
  if (body.color !== undefined) out.color = v.color(body.color);
  if (body.rollover !== undefined) out.rollover = v.bool(body.rollover, 'rollover');
  if (body.targetMinor !== undefined) out.targetMinor = v.amount(body.targetMinor, 'targetMinor', true);
  if (body.pct !== undefined && mode === 'jars') out.pct = v.reqInt(body.pct, 'pct', { min: 0, max: 100 });
  if (body.categoryIds !== undefined) {
    if (!Array.isArray(body.categoryIds) || body.categoryIds.length > 60) throw bad('invalid', { field: 'categoryIds' });
    const mine = new Set((await listCategories(userId)).filter((c) => c.kind === 'expense').map((c) => c.id));
    const ids = [...new Set(body.categoryIds.map((x) => v.id(x, 'categoryIds')))];
    if (ids.some((x) => !mine.has(x))) throw bad('invalid', { field: 'categoryIds' });
    out.categoryIds = ids;
  }
  return out;
}

async function checkJarTotal(userId: number) {
  const jars = await envelopesOf(userId, 'jars');
  if (jars.length && jars.reduce((s, j) => s + (j.pct ?? 0), 0) !== 100) throw bad('split_100');
}

export async function createEnvelope(auth: Auth, mode: Mode, body: Record<string, unknown>) {
  const data = await checkEnvelope(auth.userId, body, mode);
  if (!data.name) throw bad('invalid', { field: 'name' });
  const { db } = await getDb();
  const n = (await envelopesOf(auth.userId, mode)).length;
  if (n >= 30) throw bad('too_many');
  const [e] = await db.insert(S.envelopes).values({ userId: auth.userId, mode, name: data.name, sort: n, ...data, pct: mode === 'jars' ? (data.pct ?? 0) : null }).returning();
  return e;
}

export async function updateEnvelope(auth: Auth, id: number, body: Record<string, unknown>) {
  const e = await ownEnvelope(auth.userId, id);
  const data = await checkEnvelope(auth.userId, body, e.mode as Mode);
  const { db } = await getDb();
  const [r] = await db.update(S.envelopes).set(data).where(eq(S.envelopes.id, e.id)).returning();
  if (e.mode === 'jars' && body.pct !== undefined) {
    // Jars must still add up to 100%: undo if they don't.
    try {
      await checkJarTotal(auth.userId);
    } catch (err) {
      await db.update(S.envelopes).set({ pct: e.pct }).where(eq(S.envelopes.id, e.id));
      throw err;
    }
  }
  return r;
}

/** Removing an envelope: its balance goes back to "left to assign". */
export async function deleteEnvelope(auth: Auth, id: number) {
  const e = await ownEnvelope(auth.userId, id);
  const data = await envelopesData(auth.user, e.mode as Mode);
  const bal = data.envelopes.find((x) => x.id === e.id)?.balanceMinor ?? 0;
  const { db } = await getDb();
  if (bal !== 0 && e.mode === 'envelopes') await db.insert(S.envelopeMoves).values({ userId: auth.userId, envelopeId: e.id, amountMinor: -bal, kind: 'move', month: monthKey(new Date()) });
  await db.update(S.envelopes).set({ archived: true }).where(eq(S.envelopes.id, e.id));
  return { deleted: true };
}

/** Give money to an envelope (+) from "left to assign", or take it back (−). */
export async function assign(auth: Auth, body: Record<string, unknown>) {
  const e = await ownEnvelope(auth.userId, v.id(body.envelopeId, 'envelopeId'));
  if (e.mode !== 'envelopes') throw bad('invalid', { field: 'envelopeId' });
  const amount = v.reqInt(body.amountMinor, 'amountMinor', { min: -1e14, max: 1e14 });
  if (amount === 0) throw bad('invalid_amount');
  const data = await envelopesData(auth.user, 'envelopes');
  if (!data.started) throw bad('envelopes_not_started');
  if (amount > 0 && amount > data.toAssignMinor) throw bad('not_enough_to_assign');
  const bal = data.envelopes.find((x) => x.id === e.id)?.balanceMinor ?? 0;
  if (amount < 0 && -amount > Math.max(0, bal)) throw bad('not_enough_in_envelope');
  const { db } = await getDb();
  await db.insert(S.envelopeMoves).values({ userId: auth.userId, envelopeId: e.id, amountMinor: amount, kind: 'assign', month: monthKey(new Date()) });
  return envelopesData(auth.user, 'envelopes');
}

/** Move money between two envelopes or jars (e.g. to cover overspending). */
export async function moveBetween(auth: Auth, body: Record<string, unknown>) {
  const from = await ownEnvelope(auth.userId, v.id(body.fromId, 'fromId'));
  const to = await ownEnvelope(auth.userId, v.id(body.toId, 'toId'));
  if (from.id === to.id || from.mode !== to.mode) throw bad('invalid', { field: 'toId' });
  const amount = v.reqAmount(body.amountMinor);
  const data = await envelopesData(auth.user, from.mode as Mode);
  const bal = data.envelopes.find((x) => x.id === from.id)?.balanceMinor ?? 0;
  if (amount > Math.max(0, bal)) throw bad('not_enough_in_envelope');
  const { db } = await getDb();
  const month = monthKey(new Date());
  await db.insert(S.envelopeMoves).values([
    { userId: auth.userId, envelopeId: from.id, amountMinor: -amount, kind: 'move', month },
    { userId: auth.userId, envelopeId: to.id, amountMinor: amount, kind: 'move', month },
  ]);
  return envelopesData(auth.user, from.mode as Mode);
}

/** 1st of the month: envelopes that don't roll over give last month's leftover back to "left to assign". */
export async function envelopesMonthEnd(now = new Date()) {
  const has = await (await import('./features')).checker();
  if (tashkentParts(now).day !== 1) return 0;
  const { db } = await getDb();
  const rows = await db.select().from(S.envelopes).where(and(eq(S.envelopes.mode, 'envelopes'), eq(S.envelopes.rollover, false), eq(S.envelopes.archived, false))).limit(2000);
  const prev = prevMonthKey(monthKey(now));
  let n = 0;
  for (const uid of new Set(rows.map((r) => r.userId))) {
    const [u] = await db.select().from(S.users).where(eq(S.users.id, uid)).limit(1);
    if (!u || !cfgOf(u).envelopes.start || !has(u, 'methods')) continue;
    const data = await envelopesData(u, 'envelopes', now);
    for (const e of data.envelopes) {
      if (e.rollover || !(await claim(`envme:${e.id}:${prev}`))) continue;
      const leftover = e.balanceMinor - e.monthAssignedMinor + e.monthSpentMinor; // the balance when last month ended
      if (leftover > 0) {
        await db.insert(S.envelopeMoves).values({ userId: uid, envelopeId: e.id, amountMinor: -leftover, kind: 'month_end', month: prev });
        n++;
      }
    }
  }
  return n;
}

// ───────────────────────────── Big known costs ─────────────────────────────

function defaultDue(kind: B.BigKind, now: Date): string | null {
  const today = dayKey(now);
  if (kind === 'ramadan') {
    const d = nextHijriDate(HIJRI_EVENTS.ramadan.month, HIJRI_EVENTS.ramadan.day, now);
    return d ? dayKey(d) : null;
  }
  return B.nextFixedDate(kind, today);
}

export async function listBigCosts(user: UserRow, now = new Date()) {
  const { db } = await getDb();
  const rows = await db.select().from(S.bigCosts).where(and(eq(S.bigCosts.userId, user.id), eq(S.bigCosts.archived, false))).orderBy(asc(S.bigCosts.dueDate));
  const { convert } = await converter(user);
  const main = user.mainCurrency as Currency;
  const today = dayKey(now);
  const items = rows.map((r) => {
    const p = B.bigCostPlan(r.amountMinor, r.savedMinor, today, String(r.dueDate));
    return { ...r, dueDate: String(r.dueDate), ...p, perMonthMainMinor: convert(p.perMonthMinor, r.currency as Currency, main) ?? 0 };
  });
  return { items, monthlyMinor: items.reduce((s, x) => s + x.perMonthMainMinor, 0), inSafe: cfgOf(user).bigInSafe };
}

/** For "safe to spend": the month's set-aside for big costs, when the person switched it on. */
export async function bigCostsCommitted(user: UserRow, now = new Date()) {
  if (!cfgOf(user).bigInSafe) return 0;
  return (await listBigCosts(user, now)).monthlyMinor;
}

async function ownBigCost(userId: number, id: number) {
  const { db } = await getDb();
  const [r] = await db.select().from(S.bigCosts).where(and(eq(S.bigCosts.id, id), eq(S.bigCosts.userId, userId))).limit(1);
  if (!r) throw notFound();
  return r;
}

export async function createBigCost(auth: Auth, body: Record<string, unknown>) {
  const kind = v.oneOf(body.kind ?? 'custom', B.BIG_KINDS, 'kind');
  const due = v.dayKeyValue(body.dueDate, 'dueDate', true) ?? defaultDue(kind, new Date());
  if (!due) throw bad('invalid', { field: 'dueDate' });
  if (due < dayKey(new Date())) throw bad('date_past');
  const { db } = await getDb();
  const [r] = await db
    .insert(S.bigCosts)
    .values({
      userId: auth.userId,
      kind,
      name: v.str(body.name, 'name', { max: 40, optional: true }) ?? '',
      amountMinor: v.reqAmount(body.amountMinor),
      currency: v.currency(body.currency ?? auth.user.mainCurrency),
      dueDate: due,
      yearly: body.yearly === undefined ? kind !== 'custom' && kind !== 'toy' && kind !== 'umrah' : v.bool(body.yearly, 'yearly'),
    })
    .returning();
  return r;
}

export async function updateBigCost(auth: Auth, id: number, body: Record<string, unknown>) {
  const r = await ownBigCost(auth.userId, id);
  const patch: Partial<typeof S.bigCosts.$inferInsert> = {};
  if (body.name !== undefined) patch.name = v.str(body.name, 'name', { max: 40, optional: true }) ?? '';
  if (body.amountMinor !== undefined) patch.amountMinor = v.reqAmount(body.amountMinor);
  if (body.dueDate !== undefined) patch.dueDate = v.dayKeyValue(body.dueDate, 'dueDate') as string;
  if (body.yearly !== undefined) patch.yearly = v.bool(body.yearly, 'yearly');
  if (body.archived !== undefined) patch.archived = v.bool(body.archived, 'archived');
  const { db } = await getDb();
  const [x] = await db.update(S.bigCosts).set(patch).where(eq(S.bigCosts.id, r.id)).returning();
  return x;
}

export async function deleteBigCost(auth: Auth, id: number) {
  const r = await ownBigCost(auth.userId, id);
  const { db } = await getDb();
  await db.delete(S.bigCosts).where(eq(S.bigCosts.id, r.id));
  return { deleted: true };
}

/** "I set aside" (+) or "I took some back" (−). */
export async function bigCostAside(auth: Auth, id: number, body: Record<string, unknown>) {
  const r = await ownBigCost(auth.userId, id);
  const amount = v.reqInt(body.amountMinor, 'amountMinor', { min: -1e14, max: 1e14 });
  if (amount === 0 || r.savedMinor + amount < 0) throw bad('invalid_amount');
  const { db } = await getDb();
  const [x] = await db.update(S.bigCosts).set({ savedMinor: r.savedMinor + amount }).where(eq(S.bigCosts.id, r.id)).returning();
  return x;
}

/** Daily: a big cost whose date passed starts again next year (yearly) or is put away. 30 days before, a reminder. */
export async function bigCostsDaily(now = new Date()) {
  const has = await (await import('./features')).checker();
  const { db } = await getDb();
  const today = dayKey(now);
  let n = 0;
  for (const r of await db.select().from(S.bigCosts).where(and(eq(S.bigCosts.archived, false), lt(S.bigCosts.dueDate, today))).limit(1000)) {
    let next: string | null = null;
    if (r.yearly) {
      next = r.kind === 'ramadan' || B.nextFixedDate(r.kind as B.BigKind, today) ? defaultDue(r.kind as B.BigKind, now) : `${Number(String(r.dueDate).slice(0, 4)) + 1}${String(r.dueDate).slice(4)}`;
      while (next && next < today) next = `${Number(next.slice(0, 4)) + 1}${next.slice(4)}`;
    }
    await db.update(S.bigCosts).set(next ? { dueDate: next, savedMinor: 0 } : { archived: true }).where(eq(S.bigCosts.id, r.id));
    n++;
  }
  const soon = dayKey(addDays(dayKeyToDate(today), 30));
  for (const r of await db.select().from(S.bigCosts).where(and(eq(S.bigCosts.archived, false), eq(S.bigCosts.dueDate, soon))).limit(1000)) {
    if (r.savedMinor >= r.amountMinor || !(await claim(`bigsoon:${r.id}:${soon}`))) continue;
    const [u] = await db.select().from(S.users).where(eq(S.users.id, r.userId)).limit(1);
    if (!u || u.status !== 'active' || !u.botStarted || !has(u, 'tools')) continue;
    await sendSafe(u.telegramId, msg(u.lang, 'big_soon', { name: esc(r.name || msg(u.lang, `big_${r.kind}` as never)), saved: fmt(r.savedMinor, r.currency, u.lang), amount: fmt(r.amountMinor, r.currency, u.lang) }), { reply_markup: await openAppKeyboard(u.lang, 'bigcosts') });
    n++;
  }
  return n;
}

// ───────────────────────────── 30-day wish list ─────────────────────────────

export async function listWishes(user: UserRow, now = new Date()) {
  const { db } = await getDb();
  const rows = await db.select().from(S.wishes).where(eq(S.wishes.userId, user.id)).orderBy(desc(S.wishes.id)).limit(200);
  const { convert } = await converter(user);
  const main = user.mainCurrency as Currency;
  const yearStart = tashkentMidnight(tashkentParts(now).year, 1, 1);
  const inYear = (status: string) => rows.filter((w) => w.status === status && w.decidedAt && w.decidedAt >= yearStart).reduce((s, w) => s + (convert(w.priceMinor, w.currency as Currency, main) ?? 0), 0);
  const today = dayKey(now);
  return {
    waiting: rows.filter((w) => w.status === 'waiting').sort((a, b) => String(a.decideOn).localeCompare(String(b.decideOn))).map((w) => ({ ...w, decideOn: String(w.decideOn), ready: String(w.decideOn) <= today, daysLeft: Math.max(0, Math.round((Date.parse(String(w.decideOn)) - Date.parse(today)) / 86400000)) })),
    decided: rows.filter((w) => w.status !== 'waiting').slice(0, 30).map((w) => ({ ...w, decideOn: String(w.decideOn) })),
    skippedYearMinor: inYear('skipped'),
    boughtYearMinor: inYear('bought'),
  };
}

export async function createWish(auth: Auth, body: Record<string, unknown>) {
  const waitDays = v.reqInt(body.waitDays ?? 30, 'waitDays', { min: 1, max: 365 });
  const { db } = await getDb();
  const waiting = await db.select({ id: S.wishes.id }).from(S.wishes).where(and(eq(S.wishes.userId, auth.userId), eq(S.wishes.status, 'waiting')));
  if (waiting.length >= 50) throw bad('too_many');
  const [w] = await db
    .insert(S.wishes)
    .values({ userId: auth.userId, name: v.reqStr(body.name, 'name', 60), priceMinor: v.reqAmount(body.priceMinor, 'priceMinor'), currency: v.currency(body.currency ?? auth.user.mainCurrency), waitDays, decideOn: dayKey(addDays(new Date(), waitDays)) })
    .returning();
  return w;
}

async function ownWish(userId: number, id: number) {
  const { db } = await getDb();
  const [w] = await db.select().from(S.wishes).where(and(eq(S.wishes.id, id), eq(S.wishes.userId, userId))).limit(1);
  if (!w) throw notFound();
  return w;
}

/** Buy (records the expense), skip (counted as not spent) or wait more. */
export async function decideWish(auth: Auth, id: number, body: Record<string, unknown>) {
  const w = await ownWish(auth.userId, id);
  if (w.status !== 'waiting') throw bad('already_decided');
  const action = v.oneOf(body.action, ['buy', 'skip', 'wait'] as const, 'action');
  const { db } = await getDb();
  if (action === 'wait') {
    const days = v.reqInt(body.days ?? 7, 'days', { min: 1, max: 90 });
    const base = String(w.decideOn) > dayKey(new Date()) ? dayKeyToDate(String(w.decideOn)) : new Date();
    const [r] = await db.update(S.wishes).set({ decideOn: dayKey(addDays(base, days)) }).where(eq(S.wishes.id, w.id)).returning();
    return r;
  }
  let operationId: number | null = null;
  if (action === 'buy' && body.record !== false) {
    const accts = (await listAccounts(auth.userId)).filter((a) => !a.archived);
    const account = body.accountId !== undefined ? await ownAccount(auth.userId, v.id(body.accountId, 'accountId')) : (accts.find((a) => a.currency === w.currency) ?? accts[0]);
    if (!account) throw bad('account_required');
    const cats = await listCategories(auth.userId);
    const cat = cats.find((c) => c.key === 'shopping' && c.kind === 'expense' && !c.hidden);
    const amount = account.currency === w.currency ? w.priceMinor : ((await converter(auth.user)).convert(w.priceMinor, w.currency as Currency, account.currency as Currency) ?? w.priceMinor);
    const op = await createOperation(auth.userId, { type: 'expense', amountMinor: amount, accountId: account.id, categoryId: cat?.id ?? null, note: w.name }, { auth, source: body.via === 'bot' ? 'bot' : 'app' });
    operationId = op.id;
  }
  // Only the first decision counts (a double press in the bot can't record twice).
  const [r] = await db
    .update(S.wishes)
    .set({ status: action === 'buy' ? 'bought' : 'skipped', decidedAt: new Date(), operationId })
    .where(and(eq(S.wishes.id, w.id), eq(S.wishes.status, 'waiting')))
    .returning();
  return r ?? w;
}

export async function deleteWish(auth: Auth, id: number) {
  const w = await ownWish(auth.userId, id);
  const { db } = await getDb();
  await db.delete(S.wishes).where(eq(S.wishes.id, w.id));
  return { deleted: true };
}

/** Tick: the waiting time is over — the bot asks "still want it?" once. */
export async function wishReminders(now = new Date()) {
  const has = await (await import('./features')).checker();
  const { db } = await getDb();
  const today = dayKey(now);
  let n = 0;
  for (const w of await db.select().from(S.wishes).where(and(eq(S.wishes.status, 'waiting'), lte(S.wishes.decideOn, today))).limit(500)) {
    if (!(await claim(`wish:${w.id}:${String(w.decideOn)}`))) continue;
    const [u] = await db.select().from(S.users).where(eq(S.users.id, w.userId)).limit(1);
    if (!u || u.status !== 'active' || !u.botStarted || !has(u, 'tools')) continue;
    await sendSafe(u.telegramId, msg(u.lang, 'wish_ask', { name: esc(w.name), price: fmt(w.priceMinor, w.currency, u.lang), days: w.waitDays }), {
      reply_markup: {
        inline_keyboard: [
          [
            { text: msg(u.lang, 'wish_buy'), callback_data: `wb:${w.id}` },
            { text: msg(u.lang, 'wish_skip'), callback_data: `ws:${w.id}` },
          ],
          [{ text: msg(u.lang, 'wish_wait'), callback_data: `ww:${w.id}` }],
        ],
      },
    });
    n++;
  }
  return n;
}

export async function answerWish(user: UserRow, id: number, action: 'buy' | 'skip' | 'wait'): Promise<string> {
  try {
    const w = await decideWish(self(user), id, { action, days: 7, via: 'bot' });
    if (action === 'wait') return msg(user.lang, 'wish_waiting', { date: String(w.decideOn).split('-').reverse().join('.') });
    if (w.status === 'waiting') return msg(user.lang, 'pf_already');
    return msg(user.lang, action === 'buy' ? 'wish_bought' : 'wish_skipped', { price: fmt(w.priceMinor, w.currency, user.lang) });
  } catch {
    return msg(user.lang, 'pf_already');
  }
}

// ───────────────────────────── Savings challenges ─────────────────────────────

interface Week52Cfg {
  stepMinor: number;
  reverse: boolean;
  currency: string;
}
interface NoSpendCfg {
  days: number;
  allowed: number[];
}

export async function listChallenges(user: UserRow, now = new Date()) {
  const { db } = await getDb();
  const rows = await db.select().from(S.personalChallenges).where(eq(S.personalChallenges.userId, user.id)).orderBy(desc(S.personalChallenges.id)).limit(30);
  if (!rows.length) return [];
  const marks = await db.select().from(S.challengeMarks).where(inArray(S.challengeMarks.challengeId, rows.map((r) => r.id)));
  const today = dayKey(now);
  const out = [];
  for (const r of rows) {
    const start = String(r.startDate);
    if (r.kind === 'week52') {
      const c = r.cfg as Week52Cfg;
      const mine = marks.filter((m) => m.challengeId === r.id);
      const week = B.weekNo(start, today);
      out.push({
        id: r.id,
        kind: 'week52' as const,
        startDate: start,
        endedAt: r.endedAt,
        cfg: c,
        week,
        marked: mine.map((m) => m.n).sort((a, b) => a - b),
        savedMinor: mine.reduce((s, m) => s + m.amountMinor, 0),
        totalMinor: B.week52Total(c.stepMinor),
        thisWeekMinor: week <= 52 ? B.week52Amount(week, c.stepMinor, c.reverse) : 0,
        finished: week > 52 || mine.length >= 52,
      });
    } else {
      const c = r.cfg as NoSpendCfg;
      const end = dayKey(addDays(dayKeyToDate(start), c.days));
      const exps = await opsInMain(user, 'expense', dayKeyToDate(start), today < end ? addDays(dayKeyToDate(today), 1) : dayKeyToDate(end));
      const allowed = new Set(c.allowed ?? []);
      const spendDays = new Set(exps.filter((e) => !(e.categoryId && allowed.has(e.categoryId))).map((e) => dayKey(e.at)));
      out.push({ id: r.id, kind: 'nospend' as const, startDate: start, endedAt: r.endedAt, cfg: c, ...B.noSpend(start, c.days, today, spendDays) });
    }
  }
  return out;
}

export async function createChallenge(auth: Auth, body: Record<string, unknown>) {
  const kind = v.oneOf(body.kind, ['week52', 'nospend'] as const, 'kind');
  const startDate = v.dayKeyValue(body.startDate, 'startDate', true) ?? dayKey(new Date());
  let cfg: Week52Cfg | NoSpendCfg;
  if (kind === 'week52') {
    cfg = { stepMinor: v.reqAmount(body.stepMinor ?? B.WEEK52_DEFAULT_STEP, 'stepMinor'), reverse: body.reverse === true, currency: v.currency(body.currency ?? auth.user.mainCurrency) };
  } else {
    const mine = new Set((await listCategories(auth.userId)).map((c) => c.id));
    const allowed = Array.isArray(body.allowed) ? [...new Set(body.allowed.map((x) => v.id(x, 'allowed')))].filter((x) => mine.has(x)) : [];
    cfg = { days: v.reqInt(body.days ?? 7, 'days', { min: 1, max: 90 }), allowed };
  }
  const { db } = await getDb();
  const [r] = await db.insert(S.personalChallenges).values({ userId: auth.userId, kind, startDate, cfg }).returning();
  return r;
}

async function ownChallenge(userId: number, id: number) {
  const { db } = await getDb();
  const [r] = await db.select().from(S.personalChallenges).where(and(eq(S.personalChallenges.id, id), eq(S.personalChallenges.userId, userId))).limit(1);
  if (!r) throw notFound();
  return r;
}

/** 52-week: "I put it aside" for week n (or undo it). */
export async function markWeek(auth: Auth, id: number, body: Record<string, unknown>) {
  const r = await ownChallenge(auth.userId, id);
  if (r.kind !== 'week52') throw bad('invalid', { field: 'kind' });
  const n = v.reqInt(body.n, 'n', { min: 1, max: 52 });
  const c = r.cfg as Week52Cfg;
  const { db } = await getDb();
  if (body.undo === true) await db.delete(S.challengeMarks).where(and(eq(S.challengeMarks.challengeId, r.id), eq(S.challengeMarks.n, n)));
  else await db.insert(S.challengeMarks).values({ userId: auth.userId, challengeId: r.id, n, amountMinor: B.week52Amount(n, c.stepMinor, c.reverse) }).onConflictDoNothing();
  return (await listChallenges(auth.user)).find((x) => x.id === r.id);
}

export async function deleteChallenge(auth: Auth, id: number) {
  const r = await ownChallenge(auth.userId, id);
  const { db } = await getDb();
  await db.delete(S.challengeMarks).where(eq(S.challengeMarks.challengeId, r.id));
  await db.delete(S.personalChallenges).where(eq(S.personalChallenges.id, r.id));
  return { deleted: true };
}

/** Tick: once a week, the bot reminds about this week's 52-week amount (until it's marked). */
export async function week52Reminders(now = new Date()) {
  const has = await (await import('./features')).checker();
  if (tashkentParts(now).hour < 10) return 0;
  const { db } = await getDb();
  const today = dayKey(now);
  let n = 0;
  for (const r of await db.select().from(S.personalChallenges).where(and(eq(S.personalChallenges.kind, 'week52'), isNull(S.personalChallenges.endedAt))).limit(1000)) {
    const week = B.weekNo(String(r.startDate), today);
    if (week > 52 || String(r.startDate) > today) continue;
    const [done] = await db.select().from(S.challengeMarks).where(and(eq(S.challengeMarks.challengeId, r.id), eq(S.challengeMarks.n, week))).limit(1);
    if (done || !(await claim(`w52:${r.id}:${week}`))) continue;
    const [u] = await db.select().from(S.users).where(eq(S.users.id, r.userId)).limit(1);
    if (!u || u.status !== 'active' || !u.botStarted || !has(u, 'tools')) continue;
    const c = r.cfg as Week52Cfg;
    await sendSafe(u.telegramId, msg(u.lang, 'w52_ask', { n: week, amount: fmt(B.week52Amount(week, c.stepMinor, c.reverse), c.currency, u.lang) }), {
      reply_markup: { inline_keyboard: [[{ text: msg(u.lang, 'w52_btn'), callback_data: `wk:${r.id}:${week}` }]] },
    });
    n++;
  }
  return n;
}

export async function answerWeek(user: UserRow, id: number, n: number): Promise<string> {
  try {
    const r = await markWeek(self(user), id, { n });
    const saved = r?.kind === 'week52' ? r.savedMinor : 0;
    const cur = r?.kind === 'week52' ? r.cfg.currency : user.mainCurrency;
    return msg(user.lang, 'w52_done', { saved: fmt(saved, cur, user.lang) });
  } catch {
    return msg(user.lang, 'pf_already');
  }
}

// ───────────────────────────── Debt payoff plan ─────────────────────────────

export async function debtPlanData(user: UserRow, now = new Date()) {
  const cfg = cfgOf(user).debtPlan;
  const { db } = await getDb();
  const list = await db.select().from(S.debts).where(and(eq(S.debts.userId, user.id), eq(S.debts.direction, 'i_owe'), isNull(S.debts.settledAt)));
  const pays = list.length ? await db.select().from(S.debtPayments).where(inArray(S.debtPayments.debtId, list.map((d) => d.id))) : [];
  const { convert } = await converter(user);
  const main = user.mainCurrency as Currency;
  const debts = list
    .map((d) => {
      const left = Math.max(0, d.amountMinor - pays.filter((p) => p.debtId === d.id).reduce((s, p) => s + p.amountMinor, 0));
      return {
        id: d.id,
        name: d.person,
        currency: d.currency,
        remainingMinor: left,
        balanceMinor: convert(left, d.currency as Currency, main) ?? 0,
        interestBp: d.interestBp,
        minPaymentMinor: d.minPaymentMinor === null ? null : (convert(d.minPaymentMinor, d.currency as Currency, main) ?? 0),
        dueDate: d.dueDate ? String(d.dueDate) : null,
      };
    })
    .filter((d) => d.remainingMinor > 0);
  // Stage K: bank loans and nasiya join the plan, at their REAL yearly rate (negative ids).
  const { loansForDebtPlan } = await import('./loans');
  const { allowed } = await import('./features');
  if (await allowed(user, 'loans')) debts.push(...(await loansForDebtPlan(user)));
  const minimums = debts.reduce((s, d) => s + Math.min(d.minPaymentMinor ?? 0, d.balanceMinor), 0);
  const monthly = cfg.monthlyMinor;
  const sim = (order: B.PayoffOrder) => (monthly ? B.simulatePayoff(debts, monthly, order) : null);
  const snowball = sim('snowball');
  const avalanche = sim('avalanche');
  const chosen = cfg.order === 'snowball' ? snowball : avalanche;
  const p = tashkentParts(now);
  const freeMonth = chosen?.ok && chosen.months ? (() => {
    const m0 = p.month - 1 + chosen.months - 1;
    return `${p.year + Math.floor(m0 / 12)}-${String((m0 % 12) + 1).padStart(2, '0')}`;
  })() : null;
  return { cfg, debts, totalMinor: debts.reduce((s, d) => s + d.balanceMinor, 0), minimumsMinor: minimums, snowball, avalanche, chosen, debtFreeMonth: freeMonth };
}

// ───────────────────────────── Kakeibo reminders ─────────────────────────────

/** Tick: Kakeibo opens each month (1st, from 10:00) and closes it (last day, from 19:00) in the bot. */
export async function kakeiboReminders(now = new Date()) {
  const has = await (await import('./features')).checker();
  const p = tashkentParts(now);
  const first = p.day === 1 && p.hour >= 10;
  const last = p.day === daysInMonth(p.year, p.month) && p.hour >= 19;
  if (!first && !last) return 0;
  const { db } = await getDb();
  const mk = monthKey(now);
  let n = 0;
  for (const u of await db.select().from(S.users).where(and(eq(S.users.status, 'active'), eq(S.users.budgetMethod, 'kakeibo'), eq(S.users.botStarted, true))).limit(2000)) {
    if (!has(u, 'methods')) continue;
    if (!(await claim(`${first ? 'kks' : 'kke'}:${u.id}:${mk}`))) continue;
    const k = await kakeiboData(u, mk, now);
    const cur = u.mainCurrency;
    const text = first
      ? msg(u.lang, 'kk_start', { have: fmt(k.suggestedHaveMinor ?? 0, cur, u.lang) })
      : msg(u.lang, 'kk_end', {
          spent: fmt(k.spentMinor, cur, u.lang),
          survival: fmt(k.byGroup.survival, cur, u.lang),
          optional: fmt(k.byGroup.optional, cur, u.lang),
          culture: fmt(k.byGroup.culture, cur, u.lang),
          unexpected: fmt(k.byGroup.unexpected, cur, u.lang),
          result: k.leftMinor === null ? '' : msg(u.lang, k.onTrack === false ? 'kk_end_short' : 'kk_end_saved', { left: fmt(k.leftMinor, cur, u.lang), target: fmt(k.saveMinor ?? 0, cur, u.lang) }),
        });
    await sendSafe(u.telegramId, text, { reply_markup: await openAppKeyboard(u.lang, first ? 'kakeibo' : 'kakeibo_end') });
    n++;
  }
  return n;
}
