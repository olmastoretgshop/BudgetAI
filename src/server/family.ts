import { and, desc, eq, gte, inArray, isNull, lt, lte, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import * as S from '@/db/schema';
import { DEFAULT_CATEGORIES } from '@/lib/categories';
import { GIVING_KEYS, ISLAMIC_CATEGORIES } from '@/lib/islamic';
import { formatMoney, isCurrency, type Currency } from '@/lib/money';
import { addDays, dayKey, dayKeyToDate, monthDay, startOfMonth, tashkentParts } from '@/lib/dates';
import { claim } from './store';
import type { Auth } from './auth';
import { access, activeMembers, badgeLevels, featuresOf, voteOf, voters, memberOf, need, needFeature, notifyCircle, notifyUser, rightsOf, type CircleRow, type MemberRow } from './circles';
import type { Right } from '@/lib/circlePerms';
import { createOperation, listAccounts, operationsInMain, ownAccount } from './money';
import { converter } from './rates';
import { bad, HttpError, notFound } from './router';
import { esc } from './telegram';
import * as v from './validate';
import { KID_JARS, splitPocket, validKidSplit, type KidJar } from '@/lib/budgeting';

/**
 * Stage F, family only: family accounts and budget, family goals, the to'yona book, pocket money,
 * the shopping list, what each person chooses to share, and the monthly family summary.
 *
 * Adults: everything. Children: the shopping list, family goals (they can put money in) and their own
 * pocket money. Personal Puldon stays private unless the person sets their share level.
 */

const money = (m: number, c: string, lang: string) => formatMoney(m, c as Currency, (lang === 'ru' || lang === 'en' ? lang : 'uz') as 'uz' | 'ru' | 'en');
const EXPENSE_KEYS = DEFAULT_CATEGORIES.filter((c) => c.kind === 'expense').map((c) => c.key);
const INCOME_KEYS = DEFAULT_CATEGORIES.filter((c) => c.kind === 'income').map((c) => c.key);

/** A family member, with a right to check (owner: all; admins: chosen; others: the family's member rights; children: the list only). */
export async function familyAccess(userId: number, circleId: number, right?: Right) {
  const a = await access(userId, circleId);
  if (a.circle.kind !== 'family') throw new HttpError(403, 'family_only');
  if (right) need(a.circle, a.me, right);
  return a;
}

// ───────────────────────────── Accounts and operations ─────────────────────────────

async function familyAccount(circleId: number, id: number) {
  const { db } = await getDb();
  const [a] = await db.select().from(S.familyAccounts).where(and(eq(S.familyAccounts.id, id), eq(S.familyAccounts.circleId, circleId))).limit(1);
  if (!a) throw bad('invalid', { field: 'accountId' });
  return a;
}

export async function accountsWithBalances(circleId: number) {
  const { db } = await getDb();
  const accts = await db.select().from(S.familyAccounts).where(eq(S.familyAccounts.circleId, circleId)).orderBy(S.familyAccounts.id);
  const sums = await db
    .select({ accountId: S.familyOps.accountId, type: S.familyOps.type, total: sql<string>`sum(${S.familyOps.amountMinor})` })
    .from(S.familyOps)
    .where(and(eq(S.familyOps.circleId, circleId), isNull(S.familyOps.deletedAt)))
    .groupBy(S.familyOps.accountId, S.familyOps.type);
  return accts.map((a) => {
    const get = (t: string) => Number(sums.find((x) => x.accountId === a.id && x.type === t)?.total ?? 0);
    return { ...a, balanceMinor: a.initialMinor + get('income') - get('expense') };
  });
}

export async function addFamilyAccount(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle } = await familyAccess(auth.userId, circleId, 'manage_money');
  const { db } = await getDb();
  const n = (await db.select().from(S.familyAccounts).where(eq(S.familyAccounts.circleId, circle.id))).length;
  if (n >= 10) throw new HttpError(409, 'too_many');
  const [a] = await db
    .insert(S.familyAccounts)
    .values({ circleId: circle.id, name: v.reqStr(body.name, 'name', 40), currency: body.currency !== undefined ? v.currency(body.currency) : circle.currency, initialMinor: v.int(body.initialMinor ?? 0, 'initialMinor', { min: -1e14, max: 1e14 }) ?? 0 })
    .returning();
  return a;
}

export async function updateFamilyAccount(auth: Auth, circleId: number, id: number, body: Record<string, unknown>) {
  const { circle } = await familyAccess(auth.userId, circleId, 'manage_money');
  const a = await familyAccount(circle.id, id);
  const patch: Partial<typeof S.familyAccounts.$inferInsert> = {};
  if (body.name !== undefined) patch.name = v.reqStr(body.name, 'name', 40);
  if (body.initialMinor !== undefined) patch.initialMinor = v.reqInt(body.initialMinor, 'initialMinor', { min: -1e14, max: 1e14 });
  if (body.archived !== undefined) patch.archived = v.bool(body.archived, 'archived');
  const { db } = await getDb();
  const [r] = await db.update(S.familyAccounts).set(patch).where(eq(S.familyAccounts.id, a.id)).returning();
  return r;
}

/** giving: with Islamic finance on, family expenses can also be zakat al-fitr, sadaqa, qurbonlik… */
function readFamilyOp(body: Record<string, unknown>, giving = false) {
  const type = v.oneOf(body.type ?? 'expense', ['expense', 'income'] as const, 'type');
  const keys = type === 'expense' ? (giving ? [...EXPENSE_KEYS, ...GIVING_KEYS] : EXPENSE_KEYS) : INCOME_KEYS;
  const categoryKey = body.categoryKey === undefined || body.categoryKey === null ? null : v.oneOf(body.categoryKey, keys, 'categoryKey');
  return {
    type,
    amountMinor: v.reqAmount(body.amountMinor),
    categoryKey,
    note: v.str(body.note, 'note', { max: 200, optional: true }),
    occurredAt: body.occurredAt !== undefined ? v.isoDate(body.occurredAt, 'occurredAt') : new Date(),
  };
}

export async function addFamilyOp(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle, me } = await familyAccess(auth.userId, circleId, 'manage_money');
  const acc = await familyAccount(circle.id, v.id(body.accountId, 'accountId'));
  if (acc.archived) throw new HttpError(409, 'account_archived');
  const op = readFamilyOp(body, featuresOf(circle).islamic);
  const { db } = await getDb();
  const [r] = await db.insert(S.familyOps).values({ circleId: circle.id, accountId: acc.id, ...op, memberId: me.id }).returning();
  await budgetAlerts(circle, r);
  return r;
}

export async function updateFamilyOp(auth: Auth, circleId: number, id: number, body: Record<string, unknown>) {
  const { circle } = await familyAccess(auth.userId, circleId, 'manage_money');
  const { db } = await getDb();
  const [old] = await db.select().from(S.familyOps).where(and(eq(S.familyOps.id, id), eq(S.familyOps.circleId, circle.id), isNull(S.familyOps.deletedAt))).limit(1);
  if (!old) throw notFound();
  const acc = body.accountId !== undefined ? await familyAccount(circle.id, v.id(body.accountId, 'accountId')) : null;
  const op = readFamilyOp({ type: old.type, amountMinor: old.amountMinor, categoryKey: old.categoryKey, note: old.note, occurredAt: old.occurredAt.toISOString(), ...body }, featuresOf(circle).islamic || (GIVING_KEYS as readonly string[]).includes(old.categoryKey ?? ''));
  const [r] = await db.update(S.familyOps).set({ ...op, ...(acc ? { accountId: acc.id } : {}) }).where(eq(S.familyOps.id, old.id)).returning();
  return r;
}

export async function deleteFamilyOp(auth: Auth, circleId: number, id: number, restore = false) {
  const { circle } = await familyAccess(auth.userId, circleId, 'manage_money');
  const { db } = await getDb();
  const [r] = await db
    .update(S.familyOps)
    .set({ deletedAt: restore ? null : new Date() })
    .where(and(eq(S.familyOps.id, id), eq(S.familyOps.circleId, circle.id)))
    .returning();
  if (!r) throw notFound();
  return { deleted: !restore };
}

/** Put money from my own account into a family account: my expense + the family's income, linked. */
export async function topUp(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle, me } = await familyAccess(auth.userId, circleId, 'manage_money');
  const fam = await familyAccount(circle.id, v.id(body.familyAccountId, 'familyAccountId'));
  const mine = await ownAccount(auth.userId, v.id(body.accountId, 'accountId'));
  if (mine.currency !== fam.currency) throw new HttpError(409, 'currency_mismatch', { currency: fam.currency });
  const amountMinor = v.reqAmount(body.amountMinor);
  const { db } = await getDb();
  const [home] = await db.select().from(S.categories).where(and(eq(S.categories.userId, auth.userId), eq(S.categories.key, 'home'))).limit(1);
  const op = await createOperation(auth.userId, { type: 'expense', amountMinor, accountId: mine.id, categoryId: home?.id ?? null, note: `🏠 ${circle.name}: ${fam.name}`.slice(0, 200) }, { auth });
  const [r] = await db.insert(S.familyOps).values({ circleId: circle.id, accountId: fam.id, type: 'income', amountMinor, categoryKey: 'gift_income', note: me.name, occurredAt: new Date(), memberId: me.id, personalOpId: op.id }).returning();
  return r;
}

// ───────────────────────────── Budget ─────────────────────────────

export async function setFamilyBudget(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle } = await familyAccess(auth.userId, circleId, 'manage_money');
  const categoryKey = v.oneOf(body.categoryKey, EXPENSE_KEYS, 'categoryKey');
  const { db } = await getDb();
  if (body.amountMinor === null) {
    await db.delete(S.familyBudgets).where(and(eq(S.familyBudgets.circleId, circle.id), eq(S.familyBudgets.categoryKey, categoryKey)));
    return { removed: true };
  }
  const amountMinor = v.reqAmount(body.amountMinor);
  const [b] = await db
    .insert(S.familyBudgets)
    .values({ circleId: circle.id, categoryKey, amountMinor })
    .onConflictDoUpdate({ target: [S.familyBudgets.circleId, S.familyBudgets.categoryKey], set: { amountMinor } })
    .returning();
  return b;
}

/** This month's family spending by category, in the family currency. */
export async function monthSpend(circle: CircleRow, from: Date, to: Date) {
  const { db } = await getDb();
  const ops = await db
    .select({ op: S.familyOps, currency: S.familyAccounts.currency })
    .from(S.familyOps)
    .innerJoin(S.familyAccounts, eq(S.familyAccounts.id, S.familyOps.accountId))
    .where(and(eq(S.familyOps.circleId, circle.id), isNull(S.familyOps.deletedAt), gte(S.familyOps.occurredAt, from), lt(S.familyOps.occurredAt, to)));
  const { convert } = await converter();
  const byCat = new Map<string, number>();
  let spent = 0;
  let income = 0;
  for (const r of ops) {
    const m = convert(r.op.amountMinor, r.currency as Currency, circle.currency as Currency) ?? 0;
    if (r.op.type === 'expense') {
      spent += m;
      const k = r.op.categoryKey ?? 'other_expense';
      byCat.set(k, (byCat.get(k) ?? 0) + m);
    } else income += m;
  }
  return { spent, income, byCat };
}

/** The bot warns adults when a family category passes 80% and 100% of its monthly limit (once each per month). */
async function budgetAlerts(circle: CircleRow, op: typeof S.familyOps.$inferSelect) {
  if (op.type !== 'expense' || !op.categoryKey) return;
  const { db } = await getDb();
  const [b] = await db.select().from(S.familyBudgets).where(and(eq(S.familyBudgets.circleId, circle.id), eq(S.familyBudgets.categoryKey, op.categoryKey))).limit(1);
  if (!b) return;
  const now = new Date();
  const { byCat } = await monthSpend(circle, startOfMonth(now), new Date(now.getTime() + 1));
  const pct = Math.round(((byCat.get(op.categoryKey) ?? 0) / b.amountMinor) * 100);
  const level = pct >= 100 ? 100 : pct >= 80 ? 80 : 0;
  if (!level) return;
  const p = tashkentParts(now);
  if (!(await claim(`fambudget:${circle.id}:${op.categoryKey}:${p.year}-${p.month}:${level}`))) return;
  await notifyCircle(circle, [], 'fam_budget', () => (lang: string) => ({ group: esc(circle.name), cat: catName(op.categoryKey!, lang), pct, limit: money(b.amountMinor, circle.currency, lang) }), { adultsOnly: true });
}

function catName(key: string, lang: string) {
  const c = [...DEFAULT_CATEGORIES, ...ISLAMIC_CATEGORIES].find((x) => x.key === key);
  if (!c) return key;
  return lang === 'ru' ? c.name.ru : lang === 'en' ? c.name.en : c.name.uz;
}

// ───────────────────────────── Overview ─────────────────────────────

export async function familyOverview(auth: Auth, circleId: number) {
  const { circle, me } = await familyAccess(auth.userId, circleId);
  const { db } = await getDb();
  const members = await activeMembers(circle.id);
  const adult = me.role === 'adult';
  const now = new Date();
  const goals = await goalsWithProgress(circle.id);
  const list = await db.select().from(S.listItems).where(eq(S.listItems.circleId, circle.id)).orderBy(S.listItems.doneAt, desc(S.listItems.id)).limit(200);
  const pocket = await pocketBalances(circle.id);
  const feats = featuresOf(circle);
  const badges = await badgeLevels(members);
  const base = {
    circle,
    me,
    rights: rightsOf(circle, me),
    features: feats,
    vote: voteOf(circle) ? { ...voteOf(circle)!, need: voters(members) } : null,
    members: members.map((m) => ({ ...m, pocketMinor: m.role === 'child' ? (pocket.get(m.id) ?? 0) : null, badge: badges.get(m.id) ?? 0 })),
    goals: feats.goals ? goals : [],
    list: feats.list ? list : [],
  };
  if (!adult) {
    // A child sees their own pocket money only.
    const mine = await db.select().from(S.pocketEntries).where(and(eq(S.pocketEntries.circleId, circle.id), eq(S.pocketEntries.childMember, me.id))).orderBy(desc(S.pocketEntries.id)).limit(50);
    return { ...base, pocket: { balanceMinor: pocket.get(me.id) ?? 0, entries: mine, jars: (await pocketJars(circle.id)).get(me.id) ?? null, split: await kidSplit(circle.id, me.id) } };
  }
  const { spent, income, byCat } = await monthSpend(circle, startOfMonth(now), new Date(now.getTime() + 1));
  const budgets = await db.select().from(S.familyBudgets).where(eq(S.familyBudgets.circleId, circle.id));
  const ops = await db.select().from(S.familyOps).where(and(eq(S.familyOps.circleId, circle.id), isNull(S.familyOps.deletedAt))).orderBy(desc(S.familyOps.occurredAt), desc(S.familyOps.id)).limit(50);
  const allowances = await db.select().from(S.allowances).where(eq(S.allowances.circleId, circle.id));
  return {
    ...base,
    accounts: feats.money ? await accountsWithBalances(circle.id) : [],
    month: { spentMinor: spent, incomeMinor: income, byCategory: [...byCat].map(([key, amountMinor]) => ({ key, amountMinor })).sort((a, b) => b.amountMinor - a.amountMinor) },
    budgets: feats.money ? budgets.map((b) => ({ ...b, spentMinor: byCat.get(b.categoryKey) ?? 0 })) : [],
    ops: feats.money ? ops : [],
    allowances,
    shared: await sharedSummaries(members, me),
  };
}

/** What each other adult chose to share: nothing, totals, or everything (read-only). */
async function sharedSummaries(members: MemberRow[], me: MemberRow) {
  const out = [];
  const now = new Date();
  for (const m of members) {
    if (!m.userId || m.id === me.id || m.shareLevel === 'none') continue;
    out.push({ memberId: m.id, ...(await personalSummary(m.userId, m.shareLevel as 'totals' | 'full', now)) });
  }
  return out;
}

export async function personalSummary(userId: number, level: 'totals' | 'full', now: Date) {
  const { db } = await getDb();
  const [u] = await db.select().from(S.users).where(eq(S.users.id, userId)).limit(1);
  const main = (u?.mainCurrency ?? 'UZS') as Currency;
  const { ops } = await operationsInMain(userId, main, startOfMonth(now), new Date(now.getTime() + 1));
  const accts = (await listAccounts(userId)).filter((a) => !a.archived);
  const { convert } = await converter(u);
  const total = accts.reduce((s, a) => s + (convert(a.balanceMinor, a.currency as Currency, main) ?? 0), 0);
  const summary = {
    level,
    currency: main,
    spentMinor: ops.filter((o) => o.type === 'expense').reduce((s, o) => s + o.main, 0),
    incomeMinor: ops.filter((o) => o.type === 'income').reduce((s, o) => s + o.main, 0),
    totalMinor: total,
  };
  if (level === 'totals') return summary;
  const recent = await db
    .select({ id: S.operations.id, type: S.operations.type, amountMinor: S.operations.amountMinor, currency: S.operations.currency, note: S.operations.note, occurredAt: S.operations.occurredAt, categoryId: S.operations.categoryId })
    .from(S.operations)
    .where(and(eq(S.operations.userId, userId), isNull(S.operations.deletedAt)))
    .orderBy(desc(S.operations.occurredAt))
    .limit(20);
  const cats = await db.select({ id: S.categories.id, name: S.categories.name }).from(S.categories).where(eq(S.categories.userId, userId));
  const catName = new Map(cats.map((c) => [c.id, c.name]));
  return {
    ...summary,
    accounts: accts.map((a) => ({ name: a.name, currency: a.currency, balanceMinor: a.balanceMinor })),
    recent: recent.map((o) => ({ ...o, category: o.categoryId ? (catName.get(o.categoryId) ?? null) : null })),
  };
}

// ───────────────────────────── Family goals ─────────────────────────────

export async function goalsWithProgress(circleId: number) {
  const { db } = await getDb();
  const goals = await db.select().from(S.familyGoals).where(and(eq(S.familyGoals.circleId, circleId), eq(S.familyGoals.archived, false))).orderBy(S.familyGoals.id);
  if (!goals.length) return [];
  const entries = await db.select().from(S.familyGoalEntries).where(inArray(S.familyGoalEntries.goalId, goals.map((g) => g.id))).orderBy(desc(S.familyGoalEntries.id));
  return goals.map((g) => {
    const mine = entries.filter((e) => e.goalId === g.id);
    const saved = mine.reduce((s, e) => s + e.amountMinor, 0);
    const byMember = new Map<number, number>();
    for (const e of mine) byMember.set(e.memberId, (byMember.get(e.memberId) ?? 0) + e.amountMinor);
    return { ...g, savedMinor: saved, pct: g.targetMinor ? Math.min(100, (saved / g.targetMinor) * 100) : 0, byMember: [...byMember].map(([memberId, amountMinor]) => ({ memberId, amountMinor })), entries: mine.slice(0, 20) };
  });
}

export async function addFamilyGoal(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle } = await familyAccess(auth.userId, circleId, 'manage_goals');
  const { db } = await getDb();
  const [g] = await db
    .insert(S.familyGoals)
    .values({ circleId: circle.id, name: v.reqStr(body.name, 'name', 40), targetMinor: v.reqAmount(body.targetMinor, 'targetMinor'), deadline: v.dayKeyValue(body.deadline, 'deadline', true), createdBy: auth.userId })
    .returning();
  return g;
}

export async function updateFamilyGoal(auth: Auth, circleId: number, id: number, body: Record<string, unknown>) {
  const { circle } = await familyAccess(auth.userId, circleId, 'manage_goals');
  const { db } = await getDb();
  const patch: Partial<typeof S.familyGoals.$inferInsert> = {};
  if (body.name !== undefined) patch.name = v.reqStr(body.name, 'name', 40);
  if (body.targetMinor !== undefined) patch.targetMinor = v.reqAmount(body.targetMinor, 'targetMinor');
  if (body.deadline !== undefined) patch.deadline = v.dayKeyValue(body.deadline, 'deadline', true);
  if (body.archived !== undefined) patch.archived = v.bool(body.archived, 'archived');
  const [g] = await db.update(S.familyGoals).set(patch).where(and(eq(S.familyGoals.id, id), eq(S.familyGoals.circleId, circle.id))).returning();
  if (!g) throw notFound();
  return g;
}

/** Put money in (anyone, children too) or take out (adults). */
export async function goalEntry(auth: Auth, circleId: number, goalId: number, body: Record<string, unknown>) {
  const { circle, me } = await familyAccess(auth.userId, circleId);
  const { db } = await getDb();
  const [g] = await db.select().from(S.familyGoals).where(and(eq(S.familyGoals.id, goalId), eq(S.familyGoals.circleId, circle.id))).limit(1);
  if (!g) throw notFound();
  const amount = v.reqInt(body.amountMinor, 'amountMinor', { min: -1e14, max: 1e14 });
  if (!amount) throw bad('invalid_amount');
  needFeature(circle, 'goals');
  if (amount < 0) need(circle, me, 'manage_goals');
  const [e] = await db.insert(S.familyGoalEntries).values({ goalId: g.id, memberId: me.id, amountMinor: amount, note: v.str(body.note, 'note', { max: 100, optional: true }) }).returning();
  if (amount > 0) await notifyCircle(circle, [auth.userId], 'fam_goal_put', () => (lang: string) => ({ who: esc(me.name), amount: money(amount, circle.currency, lang), goal: esc(g.name) }));
  return e;
}

// ───────────────────────────── To'yona book ─────────────────────────────

const OCCASIONS = ['wedding', 'birth', 'birthday', 'housewarming', 'funeral', 'other'] as const;

function readGift(body: Record<string, unknown>) {
  const amountMinor = body.amountMinor === undefined || body.amountMinor === null ? null : v.reqAmount(body.amountMinor);
  const item = v.str(body.item, 'item', { max: 100, optional: true });
  if (!amountMinor && !item) throw bad('gift_empty');
  const currency = amountMinor ? (isCurrency(body.currency) ? body.currency : null) : null;
  return {
    direction: v.oneOf(body.direction, ['given', 'received'] as const, 'direction'),
    person: v.reqStr(body.person, 'person', 60),
    occasion: v.oneOf(body.occasion ?? 'wedding', OCCASIONS, 'occasion'),
    eventDate: v.dayKeyValue(body.eventDate ?? dayKey(new Date()), 'eventDate') as string,
    amountMinor,
    currency,
    item,
    note: v.str(body.note, 'note', { max: 200, optional: true }),
    returned: body.returned === undefined ? false : v.bool(body.returned, 'returned'),
  };
}

export async function listGifts(auth: Auth, circleId: number) {
  const { circle } = await familyAccess(auth.userId, circleId, 'toyona');
  const { db } = await getDb();
  const gifts = await db.select().from(S.familyGifts).where(eq(S.familyGifts.circleId, circle.id)).orderBy(desc(S.familyGifts.eventDate), desc(S.familyGifts.id));
  // Per person: what we gave and what we received, so it's easy to know what to give back.
  const people = new Map<string, { person: string; given: number; received: number; open: number }>();
  for (const g of gifts) {
    const k = g.person.trim().toLowerCase();
    const p = people.get(k) ?? { person: g.person, given: 0, received: 0, open: 0 };
    if (g.direction === 'given') p.given++;
    else {
      p.received++;
      if (!g.returned) p.open++;
    }
    people.set(k, p);
  }
  return { gifts, people: [...people.values()].sort((a, b) => b.open - a.open || a.person.localeCompare(b.person)) };
}

export async function addGift(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle } = await familyAccess(auth.userId, circleId, 'toyona');
  const g = readGift(body);
  const { db } = await getDb();
  const [r] = await db.insert(S.familyGifts).values({ circleId: circle.id, ...g, currency: g.currency ?? (g.amountMinor ? circle.currency : null), createdBy: auth.userId }).returning();
  // Giving to someone who once gave to us: their gift counts as given back.
  if (r.direction === 'given') {
    await db
      .update(S.familyGifts)
      .set({ returned: true })
      .where(and(eq(S.familyGifts.circleId, circle.id), eq(S.familyGifts.direction, 'received'), eq(S.familyGifts.returned, false), sql`lower(${S.familyGifts.person}) = ${r.person.trim().toLowerCase()}`, lte(S.familyGifts.eventDate, r.eventDate)));
  }
  return r;
}

export async function updateGift(auth: Auth, circleId: number, id: number, body: Record<string, unknown>) {
  const { circle } = await familyAccess(auth.userId, circleId, 'toyona');
  const { db } = await getDb();
  const [old] = await db.select().from(S.familyGifts).where(and(eq(S.familyGifts.id, id), eq(S.familyGifts.circleId, circle.id))).limit(1);
  if (!old) throw notFound();
  const g = readGift({ ...old, ...body });
  const [r] = await db.update(S.familyGifts).set({ ...g, currency: g.currency ?? (g.amountMinor ? (old.currency ?? circle.currency) : null) }).where(eq(S.familyGifts.id, old.id)).returning();
  return r;
}

export async function deleteGift(auth: Auth, circleId: number, id: number) {
  const { circle } = await familyAccess(auth.userId, circleId, 'toyona');
  const { db } = await getDb();
  const r = await db.delete(S.familyGifts).where(and(eq(S.familyGifts.id, id), eq(S.familyGifts.circleId, circle.id))).returning();
  if (!r.length) throw notFound();
  return { deleted: true };
}

// ───────────────────────────── Pocket money ─────────────────────────────

export async function pocketBalances(circleId: number) {
  const { db } = await getDb();
  const rows = await db
    .select({ child: S.pocketEntries.childMember, total: sql<string>`sum(${S.pocketEntries.amountMinor})` })
    .from(S.pocketEntries)
    .where(eq(S.pocketEntries.circleId, circleId))
    .groupBy(S.pocketEntries.childMember);
  return new Map(rows.map((r) => [r.child, Number(r.total)]));
}

/** Kids' jars: each child's pocket money in Spend / Save / Give. */
export async function pocketJars(circleId: number) {
  const { db } = await getDb();
  const rows = await db
    .select({ child: S.pocketEntries.childMember, jar: S.pocketEntries.jar, total: sql<string>`sum(${S.pocketEntries.amountMinor})` })
    .from(S.pocketEntries)
    .where(eq(S.pocketEntries.circleId, circleId))
    .groupBy(S.pocketEntries.childMember, S.pocketEntries.jar);
  const out = new Map<number, Record<KidJar, number>>();
  for (const r of rows) {
    const j = out.get(r.child) ?? { spend: 0, save: 0, give: 0 };
    const k = (KID_JARS as readonly string[]).includes(r.jar ?? '') ? (r.jar as KidJar) : 'spend';
    j[k] += Number(r.total);
    out.set(r.child, j);
  }
  return out;
}

/** The split of the child's pocket money (from their pocket-money setting), or null = everything to Spend. */
async function kidSplit(circleId: number, childId: number): Promise<Record<KidJar, number> | null> {
  const { db } = await getDb();
  const [a] = await db.select().from(S.allowances).where(and(eq(S.allowances.circleId, circleId), eq(S.allowances.childMember, childId), eq(S.allowances.active, true))).limit(1);
  return (a?.split as Record<KidJar, number> | null) ?? null;
}

export async function childOf(circle: CircleRow, memberId: number) {
  const m = await memberOf(circle.id, memberId);
  if (m.role !== 'child') throw bad('not_a_child');
  return m;
}

export async function pocketHistory(auth: Auth, circleId: number, childId: number) {
  const { circle, me } = await familyAccess(auth.userId, circleId);
  const child = await childOf(circle, childId);
  needFeature(circle, 'pocket');
  if (me.id !== child.id) need(circle, me, 'pocket');
  const { db } = await getDb();
  const entries = await db.select().from(S.pocketEntries).where(and(eq(S.pocketEntries.circleId, circle.id), eq(S.pocketEntries.childMember, child.id))).orderBy(desc(S.pocketEntries.id)).limit(100);
  const split = await kidSplit(circle.id, child.id);
  return { child, balanceMinor: (await pocketBalances(circle.id)).get(child.id) ?? 0, entries, jars: (await pocketJars(circle.id)).get(child.id) ?? { spend: 0, save: 0, give: 0 }, split };
}

/** Give (adults) or record spending (adults, or the child themselves). */
export async function pocketEntry(auth: Auth, circleId: number, childId: number, body: Record<string, unknown>) {
  const { circle, me } = await familyAccess(auth.userId, circleId);
  const child = await childOf(circle, childId);
  const kind = v.oneOf(body.kind, ['give', 'spend'] as const, 'kind');
  needFeature(circle, 'pocket');
  if (kind === 'give' || me.id !== child.id) need(circle, me, 'pocket');
  const amount = v.reqAmount(body.amountMinor);
  const jar = body.jar === undefined || body.jar === null ? null : v.oneOf(body.jar, KID_JARS, 'jar');
  const note = v.str(body.note, 'note', { max: 100, optional: true });
  const { db } = await getDb();
  // Giving: into one jar, or split like the pocket money. Spending: from the Spend jar unless another is chosen.
  const parts = kind === 'give' ? (jar ? [{ jar, amountMinor: amount }] : splitPocket(amount, await kidSplit(circle.id, child.id))) : [{ jar: jar ?? 'spend', amountMinor: amount }];
  const rows = await db
    .insert(S.pocketEntries)
    .values(parts.map((p) => ({ circleId: circle.id, childMember: child.id, amountMinor: kind === 'give' ? p.amountMinor : -p.amountMinor, note, source: kind === 'give' ? 'manual' : 'spend', createdBy: me.id, jar: p.jar })))
    .returning();
  const e = rows[0];
  if (kind === 'give' && child.userId) {
    const bal = (await pocketBalances(circle.id)).get(child.id) ?? 0;
    await notifyUser(child.userId, 'pocket_given', (lang) => ({ amount: money(amount, circle.currency, lang), balance: money(bal, circle.currency, lang), who: esc(me.name) }), circle.id);
  }
  return e;
}

function nextAllowanceDate(period: 'weekly' | 'monthly', dayNo: number, fromKey: string) {
  if (period === 'monthly') {
    const [y, m] = fromKey.split('-').map(Number);
    const here = monthDay(y, m, dayNo);
    return here >= fromKey ? here : monthDay(y, m + 1, dayNo);
  }
  const d = dayKeyToDate(fromKey);
  const wd = tashkentParts(d).weekday; // 0 = Monday … 6 = Sunday
  const want = dayNo - 1;
  return dayKey(addDays(d, (want - wd + 7) % 7));
}

export async function setAllowance(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle } = await familyAccess(auth.userId, circleId, 'pocket');
  const child = await childOf(circle, v.id(body.childMember, 'childMember'));
  const { db } = await getDb();
  if (body.active === false) {
    await db.update(S.allowances).set({ active: false }).where(and(eq(S.allowances.circleId, circle.id), eq(S.allowances.childMember, child.id)));
    return { stopped: true };
  }
  const period = v.oneOf(body.period ?? 'weekly', ['weekly', 'monthly'] as const, 'period');
  const dayNo = v.reqInt(body.dayNo, 'dayNo', { min: 1, max: period === 'weekly' ? 7 : 28 });
  const amountMinor = v.reqAmount(body.amountMinor);
  let split: Record<KidJar, number> | null = null;
  if (body.split !== undefined && body.split !== null) {
    const raw = body.split as Record<string, unknown>;
    split = { spend: v.reqInt(raw?.spend, 'spend', { min: 0, max: 100 }), save: v.reqInt(raw?.save, 'save', { min: 0, max: 100 }), give: v.reqInt(raw?.give, 'give', { min: 0, max: 100 }) };
    if (!validKidSplit(split)) throw bad('split_100');
  } else if (body.split === undefined) split = (await kidSplit(circle.id, child.id)) ?? null; // editing keeps the split
  const nextDate = nextAllowanceDate(period, dayNo, dayKey(new Date()));
  await db.update(S.allowances).set({ active: false }).where(and(eq(S.allowances.circleId, circle.id), eq(S.allowances.childMember, child.id)));
  const [a] = await db.insert(S.allowances).values({ circleId: circle.id, childMember: child.id, amountMinor, period, dayNo, nextDate, createdBy: auth.userId, split }).returning();
  return a;
}

/** Tick job: pays due pocket money (each date once), tells the child and the adults. */
export async function processAllowances(now = new Date()) {
  const { db } = await getDb();
  const today = dayKey(now);
  let n = 0;
  for (const a of await db.select().from(S.allowances).where(and(eq(S.allowances.active, true), lte(S.allowances.nextDate, today)))) {
    const next = nextAllowanceDate(a.period as 'weekly' | 'monthly', a.dayNo, dayKey(addDays(dayKeyToDate(a.nextDate), 1)));
    // Claim this date first: a second run (or a parallel one) does nothing.
    const moved = await db.update(S.allowances).set({ nextDate: next }).where(and(eq(S.allowances.id, a.id), eq(S.allowances.nextDate, a.nextDate))).returning();
    if (!moved.length) continue;
    const [circle] = await db.select().from(S.circles).where(eq(S.circles.id, a.circleId)).limit(1);
    const [child] = await db.select().from(S.circleMembers).where(eq(S.circleMembers.id, a.childMember)).limit(1);
    if (!circle || !child || child.leftAt) continue;
    const [giver] = await db.select().from(S.circleMembers).where(and(eq(S.circleMembers.circleId, circle.id), eq(S.circleMembers.userId, a.createdBy))).limit(1);
    const parts = splitPocket(a.amountMinor, (a.split as Record<KidJar, number> | null) ?? null);
    await db.insert(S.pocketEntries).values(parts.map((p) => ({ circleId: circle.id, childMember: child.id, amountMinor: p.amountMinor, note: null, source: 'allowance', createdBy: giver?.id ?? child.id, jar: p.jar })));
    n++;
    const bal = (await pocketBalances(circle.id)).get(child.id) ?? 0;
    if (child.userId) await notifyUser(child.userId, 'pocket_given', (lang) => ({ amount: money(a.amountMinor, circle.currency, lang), balance: money(bal, circle.currency, lang), who: '' }), circle.id);
  }
  return n;
}

// ───────────────────────────── Shopping list ─────────────────────────────

export async function addListItem(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle, me } = await familyAccess(auth.userId, circleId, 'list');
  const { db } = await getDb();
  const open = (await db.select().from(S.listItems).where(and(eq(S.listItems.circleId, circle.id), isNull(S.listItems.doneAt)))).length;
  if (open >= 200) throw new HttpError(409, 'too_many');
  const [it] = await db.insert(S.listItems).values({ circleId: circle.id, text: v.reqStr(body.text, 'text', 80), qty: v.str(body.qty, 'qty', { max: 20, optional: true }), addedBy: me.id }).returning();
  return it;
}

export async function toggleListItem(auth: Auth, circleId: number, id: number, done: boolean) {
  const { circle, me } = await familyAccess(auth.userId, circleId, 'list');
  const { db } = await getDb();
  const [it] = await db
    .update(S.listItems)
    .set(done ? { doneBy: me.id, doneAt: new Date() } : { doneBy: null, doneAt: null })
    .where(and(eq(S.listItems.id, id), eq(S.listItems.circleId, circle.id)))
    .returning();
  if (!it) throw notFound();
  return it;
}

export async function deleteListItem(auth: Auth, circleId: number, id: number | 'done') {
  const { circle } = await familyAccess(auth.userId, circleId, 'list');
  const { db } = await getDb();
  if (id === 'done') await db.delete(S.listItems).where(and(eq(S.listItems.circleId, circle.id), sql`${S.listItems.doneAt} is not null`));
  else await db.delete(S.listItems).where(and(eq(S.listItems.id, id), eq(S.listItems.circleId, circle.id)));
  return { deleted: true };
}

// ───────────────────────────── Monthly family summary ─────────────────────────────

/** Tick job, from the 1st of the month: last month in one message to every adult (once per family per month). */
export async function familySummaries(now = new Date()) {
  const p = tashkentParts(now);
  if (p.day > 3) return 0;
  const { db } = await getDb();
  const monthStart = startOfMonth(now);
  const prevStart = startOfMonth(addDays(monthStart, -1));
  const key = `${tashkentParts(prevStart).year}-${String(tashkentParts(prevStart).month).padStart(2, '0')}`;
  let sent = 0;
  for (const circle of await db.select().from(S.circles).where(eq(S.circles.kind, 'family'))) {
    const ops = await db.select({ n: sql<number>`count(*)::int` }).from(S.familyOps).where(and(eq(S.familyOps.circleId, circle.id), gte(S.familyOps.occurredAt, prevStart), lt(S.familyOps.occurredAt, monthStart)));
    const goals = await goalsWithProgress(circle.id);
    if (!Number(ops[0]?.n ?? 0) && !goals.length) continue;
    if (!(await claim(`famsum:${circle.id}:${key}`))) continue;
    const { spent, byCat } = await monthSpend(circle, prevStart, monthStart);
    const top = [...byCat].sort((a, b) => b[1] - a[1]).slice(0, 3);
    const open = (await db.select().from(S.listItems).where(and(eq(S.listItems.circleId, circle.id), isNull(S.listItems.doneAt)))).length;
    await notifyCircle(
      circle,
      [],
      'fam_summary',
      () => (lang: string) => ({
        group: esc(circle.name),
        month: key,
        spent: money(spent, circle.currency, lang),
        top: top.length ? '\n' + top.map(([k, m]) => `• ${catName(k, lang)}: ${money(m, circle.currency, lang)}`).join('\n') : '',
        goals: goals.length ? goals.map((g) => `${esc(g.name)} ${Math.round(g.pct)}%`).join(', ') : '—',
        items: open,
      }),
      { adultsOnly: true },
    );
    sent++;
  }
  return sent;
}
