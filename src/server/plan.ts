import { and, asc, desc, eq, gte, inArray, isNull, lt, lte, sql } from 'drizzle-orm';
import { getDb, rowsOf } from '@/db';
import { budgets, categories, debtPayments, debts, goalEntries, goals, operations, recurring, sentKeys, templates, users } from '@/db/schema';
import { addDays, dayKey, dayKeyToDate, formatDate, monthDay, monthKey, nextMonthlyAfter, nextMonthlyOnOrAfter, startOfMonth, startOfWeek, tashkentParts, weekKey } from '@/lib/dates';
import { formatMoney, type Currency } from '@/lib/money';
import { claim } from './store';
import type { Auth, UserRow } from './auth';
import { asLang, msg } from './messages';
import { createOperation, ownAccount, ownCategory, onOperationSaved, type OperationRow } from './money';
import { converter } from './rates';
import { bad, notFound } from './router';
import { esc, sendSafe } from './telegram';
import * as v from './validate';

const fmt = (minor: number, cur: string, lang: string) => esc(formatMoney(minor, cur as Currency, asLang(lang)));

// ───────────────────────────── Budgets (D1) ─────────────────────────────

/** Spending per category this month, in the main currency. */
async function monthSpendByCategory(userId: number, main: Currency, now = new Date()) {
  const { db } = await getDb();
  const rows = await db
    .select({ categoryId: operations.categoryId, amount: operations.amountMinor, currency: operations.currency })
    .from(operations)
    .where(and(eq(operations.userId, userId), eq(operations.type, 'expense'), isNull(operations.deletedAt), gte(operations.occurredAt, startOfMonth(now))));
  const { convert } = await converter(userId);
  const m = new Map<number, number>();
  for (const r of rows) if (r.categoryId) m.set(r.categoryId, (m.get(r.categoryId) ?? 0) + (convert(r.amount, r.currency as Currency, main) ?? 0));
  return m;
}

export async function listBudgets(user: UserRow) {
  const { db } = await getDb();
  const list = await db.select().from(budgets).where(eq(budgets.userId, user.id)).orderBy(asc(budgets.id));
  const spent = await monthSpendByCategory(user.id, user.mainCurrency as Currency);
  return list.map((b) => {
    const s = spent.get(b.categoryId) ?? 0;
    return { ...b, spentMinor: s, pct: b.amountMinor > 0 ? Math.round((s / b.amountMinor) * 1000) / 10 : 0 };
  });
}

export async function saveBudget(auth: Auth, body: Record<string, unknown>) {
  const c = await ownCategory(auth.userId, v.id(body.categoryId, 'categoryId'));
  if (c.kind !== 'expense') throw bad('category_kind');
  const amountMinor = v.reqAmount(body.amountMinor);
  const { db } = await getDb();
  const [b] = await db
    .insert(budgets)
    .values({ userId: auth.userId, categoryId: c.id, amountMinor })
    .onConflictDoUpdate({ target: [budgets.userId, budgets.categoryId], set: { amountMinor } })
    .returning();
  return b;
}

export async function deleteBudget(auth: Auth, budgetId: number) {
  const { db } = await getDb();
  const r = await db.delete(budgets).where(and(eq(budgets.id, budgetId), eq(budgets.userId, auth.userId))).returning();
  if (!r.length) throw notFound();
}

/** After an expense is saved: warn once at 80% and once at 100% of the month's budget. */
async function budgetAlert(userId: number, op: OperationRow) {
  if (op.type !== 'expense' || !op.categoryId || op.deletedAt || op.occurredAt < startOfMonth(new Date())) return;
  const { db } = await getDb();
  const [u] = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  if (!u || !u.notifyBudget || !u.botStarted) return;
  const [b] = await db.select().from(budgets).where(and(eq(budgets.userId, userId), eq(budgets.categoryId, op.categoryId))).limit(1);
  if (!b) return;
  const spent = (await monthSpendByCategory(userId, u.mainCurrency as Currency)).get(b.categoryId) ?? 0;
  const pct = (spent / b.amountMinor) * 100;
  const month = monthKey(new Date());
  const [cat] = await db.select().from(categories).where(eq(categories.id, b.categoryId)).limit(1);
  const vars = { category: esc(cat?.name ?? ''), spent: fmt(spent, u.mainCurrency, u.lang), limit: fmt(b.amountMinor, u.mainCurrency, u.lang) };
  if (pct >= 100) {
    if (await claim(`b100:${b.id}:${month}`)) await sendSafe(u.telegramId, msg(u.lang, 'budget100', { ...vars, over: fmt(spent - b.amountMinor, u.mainCurrency, u.lang) }));
  } else if (pct >= 80) {
    if (await claim(`b80:${b.id}:${month}`)) await sendSafe(u.telegramId, msg(u.lang, 'budget80', { ...vars, pct: Math.floor(pct) }));
  }
}
onOperationSaved(budgetAlert);

// ───────────────────────────── Regular payments (D2) ─────────────────────────────

export async function listRecurring(userId: number) {
  const { db } = await getDb();
  return db.select().from(recurring).where(eq(recurring.userId, userId)).orderBy(asc(recurring.nextDate), asc(recurring.id));
}

async function checkRecurring(userId: number, body: Record<string, unknown>, existing?: typeof recurring.$inferSelect) {
  const type = v.oneOf(body.type ?? existing?.type, ['expense', 'income'] as const, 'type');
  const account = await ownAccount(userId, v.id(body.accountId ?? existing?.accountId, 'accountId'));
  let categoryId: number | null = null;
  const rawCat = body.categoryId !== undefined ? body.categoryId : existing?.categoryId;
  if (rawCat !== null && rawCat !== undefined) {
    const c = await ownCategory(userId, v.id(rawCat, 'categoryId'));
    if (c.kind !== type) throw bad('category_kind');
    categoryId = c.id;
  }
  const dayOfMonth = v.reqInt(body.dayOfMonth ?? existing?.dayOfMonth, 'dayOfMonth', { min: 1, max: 31 });
  return {
    type,
    amountMinor: v.reqAmount(body.amountMinor ?? existing?.amountMinor),
    currency: account.currency,
    accountId: account.id,
    categoryId,
    note: v.reqStr(body.note ?? existing?.note, 'note', 60),
    dayOfMonth,
    mode: v.oneOf(body.mode ?? existing?.mode ?? 'confirm', ['auto', 'confirm'] as const, 'mode'),
    active: body.active === undefined ? (existing?.active ?? true) : v.bool(body.active, 'active'),
  };
}

export async function createRecurring(auth: Auth, body: Record<string, unknown>) {
  const input = await checkRecurring(auth.userId, body);
  const { db } = await getDb();
  const [{ n }] = rowsOf<{ n: number }>(await db.execute(sql`select count(*)::int as n from recurring where user_id = ${auth.userId}`));
  if (Number(n) >= 50) throw bad('too_many');
  const [r] = await db
    .insert(recurring)
    .values({ userId: auth.userId, ...input, nextDate: nextMonthlyOnOrAfter(dayKey(new Date()), input.dayOfMonth) })
    .returning();
  return r;
}

export async function updateRecurring(auth: Auth, rid: number, body: Record<string, unknown>) {
  const { db } = await getDb();
  const [existing] = await db.select().from(recurring).where(and(eq(recurring.id, rid), eq(recurring.userId, auth.userId))).limit(1);
  if (!existing) throw notFound();
  const input = await checkRecurring(auth.userId, body, existing);
  const nextDate = input.dayOfMonth !== existing.dayOfMonth ? nextMonthlyOnOrAfter(dayKey(new Date()), input.dayOfMonth) : existing.nextDate;
  const [r] = await db.update(recurring).set({ ...input, nextDate }).where(eq(recurring.id, rid)).returning();
  return r;
}

export async function deleteRecurring(auth: Auth, rid: number) {
  const { db } = await getDb();
  const r = await db.delete(recurring).where(and(eq(recurring.id, rid), eq(recurring.userId, auth.userId))).returning();
  if (!r.length) throw notFound();
}

/** Regular expenses still due this month (they're set aside in "safe to spend"). */
export async function committedThisMonth(userId: number, main: Currency, now = new Date(), untilExclusive?: string): Promise<number> {
  const { db } = await getDb();
  const p = tashkentParts(now);
  const monthEnd = monthDay(p.year, p.month, 31);
  const rows = await db
    .select()
    .from(recurring)
    .where(
      and(
        eq(recurring.userId, userId),
        eq(recurring.active, true),
        eq(recurring.type, 'expense'),
        untilExclusive ? lt(recurring.nextDate, untilExclusive) : lte(recurring.nextDate, monthEnd),
      ),
    );
  const { convert } = await converter(userId);
  return rows.reduce((s, r) => s + (convert(r.amountMinor, r.currency as Currency, main) ?? 0), 0);
}

/** The moment to record a recurring item: now if it's today, else noon of its day (Tashkent). */
const recordMoment = (day: string) => (day === dayKey(new Date()) ? new Date() : new Date(dayKeyToDate(day).getTime() + 12 * 3600000));

/** Daily job: records "auto" items, asks about "confirm" items. Each date is handled once (claim). */
export async function processDueRecurring(now = new Date()) {
  const { db } = await getDb();
  const today = dayKey(now);
  const due = await db.select().from(recurring).where(and(eq(recurring.active, true), lte(recurring.nextDate, today))).limit(500);
  let handled = 0;
  for (const r of due) {
    const date = String(r.nextDate);
    const next = nextMonthlyAfter(date, r.dayOfMonth);
    // Move the date forward first, so a crash can't repeat the same occurrence.
    const moved = await db.update(recurring).set({ nextDate: next }).where(and(eq(recurring.id, r.id), eq(recurring.nextDate, date))).returning();
    if (!moved.length || !(await claim(`rec:${r.id}:${date}`))) continue;
    const [u] = await db.select().from(users).where(eq(users.id, r.userId)).limit(1);
    if (!u || u.status !== 'active') continue;
    const amount = (r.type === 'income' ? '+' : '−') + fmt(r.amountMinor, r.currency, u.lang);
    if (r.mode === 'auto') {
      try {
        await createOperation(u.id, { type: r.type, amountMinor: r.amountMinor, accountId: r.accountId, categoryId: r.categoryId, note: r.note, occurredAt: recordMoment(date).toISOString() }, { source: 'recurring', recurringId: r.id });
        if (u.notifyRecurring && u.botStarted) await sendSafe(u.telegramId, msg(u.lang, 'recurring_auto', { note: esc(r.note), amount }));
      } catch (err) {
        console.error('[recurring] auto record failed:', err instanceof Error ? err.message : err);
      }
    } else if (u.botStarted) {
      await sendSafe(u.telegramId, msg(u.lang, 'recurring_confirm', { note: esc(r.note), amount }), {
        reply_markup: { inline_keyboard: [[{ text: msg(u.lang, 'record'), callback_data: `rc:${r.id}:${date}` }, { text: msg(u.lang, 'skip'), callback_data: `rs:${r.id}:${date}` }]] },
      });
    }
    handled++;
  }
  return handled;
}

/** "Record" / "Skip" pressed in the bot. */
export async function answerRecurring(user: UserRow, rid: number, date: string, record: boolean): Promise<'recorded' | 'skipped' | 'already' | 'not_found'> {
  const { db } = await getDb();
  const [r] = await db.select().from(recurring).where(and(eq(recurring.id, rid), eq(recurring.userId, user.id))).limit(1);
  if (!r) return 'not_found';
  if (!(await claim(`recdone:${rid}:${date}`))) return 'already';
  if (!record) return 'skipped';
  try {
    await createOperation(user.id, { type: r.type, amountMinor: r.amountMinor, accountId: r.accountId, categoryId: r.categoryId, note: r.note, occurredAt: recordMoment(date).toISOString() }, { source: 'recurring', recurringId: r.id });
  } catch (err) {
    // Give the button back, so pressing it again can work.
    await db.delete(sentKeys).where(eq(sentKeys.key, `recdone:${rid}:${date}`));
    throw err;
  }
  return 'recorded';
}

// ───────────────────────────── Goals (D3) ─────────────────────────────

export async function listGoals(userId: number) {
  const { db } = await getDb();
  const list = await db.select().from(goals).where(eq(goals.userId, userId)).orderBy(asc(goals.archived), asc(goals.id));
  if (!list.length) return [];
  const entries = await db.select().from(goalEntries).where(inArray(goalEntries.goalId, list.map((g) => g.id)));
  const since = Date.now() - 90 * 86400000;
  return list.map((g) => {
    const mine = entries.filter((e) => e.goalId === g.id);
    const saved = mine.reduce((s, e) => s + e.amountMinor, 0);
    const recent = mine.filter((e) => e.createdAt.getTime() >= since).reduce((s, e) => s + e.amountMinor, 0);
    const monthly = recent > 0 ? recent / 3 : 0;
    const left = Math.max(0, g.targetMinor - saved);
    return {
      ...g,
      savedMinor: saved,
      pct: g.targetMinor > 0 ? Math.min(100, Math.round((saved / g.targetMinor) * 1000) / 10) : 0,
      monthlyMinor: Math.round(monthly),
      etaMonths: left === 0 ? 0 : monthly > 0 ? Math.ceil(left / monthly) : null,
    };
  });
}

async function ownGoal(userId: number, goalId: number) {
  const { db } = await getDb();
  const [g] = await db.select().from(goals).where(and(eq(goals.id, goalId), eq(goals.userId, userId))).limit(1);
  if (!g) throw notFound();
  return g;
}

export async function createGoal(auth: Auth, body: Record<string, unknown>) {
  const { db } = await getDb();
  const [g] = await db
    .insert(goals)
    .values({
      userId: auth.userId,
      name: v.reqStr(body.name, 'name', 40),
      targetMinor: v.reqAmount(body.targetMinor, 'targetMinor'),
      currency: v.currency(body.currency),
      deadline: v.dayKeyValue(body.deadline, 'deadline', true),
    })
    .returning();
  return g;
}

export async function updateGoal(auth: Auth, goalId: number, body: Record<string, unknown>) {
  const g = await ownGoal(auth.userId, goalId);
  const patch: Partial<typeof goals.$inferInsert> = {};
  if (body.name !== undefined) patch.name = v.reqStr(body.name, 'name', 40);
  if (body.targetMinor !== undefined) patch.targetMinor = v.reqAmount(body.targetMinor, 'targetMinor');
  if (body.deadline !== undefined) patch.deadline = v.dayKeyValue(body.deadline, 'deadline', true);
  if (body.archived !== undefined) patch.archived = v.bool(body.archived, 'archived');
  const { db } = await getDb();
  const [r] = await db.update(goals).set(patch).where(eq(goals.id, g.id)).returning();
  return r;
}

export async function deleteGoal(auth: Auth, goalId: number) {
  const g = await ownGoal(auth.userId, goalId);
  const { db } = await getDb();
  await db.delete(goalEntries).where(eq(goalEntries.goalId, g.id));
  await db.delete(goals).where(eq(goals.id, g.id));
}

/** Put money in (positive) or take it out (negative). */
export async function addGoalEntry(auth: Auth, goalId: number, body: Record<string, unknown>) {
  const g = await ownGoal(auth.userId, goalId);
  const amount = v.reqInt(body.amountMinor, 'amountMinor', { min: -1e14, max: 1e14 });
  if (amount === 0) throw bad('invalid_amount');
  const { db } = await getDb();
  if (amount < 0) {
    const saved = (await listGoals(auth.userId)).find((x) => x.id === g.id)?.savedMinor ?? 0;
    if (saved + amount < 0) throw bad('invalid_amount'); // can't take out more than is in the jar
  }
  await db.insert(goalEntries).values({ goalId: g.id, userId: auth.userId, amountMinor: amount });
  return (await listGoals(auth.userId)).find((x) => x.id === g.id);
}

// ───────────────────────────── Debts (D4) ─────────────────────────────

export async function listDebts(userId: number) {
  const { db } = await getDb();
  const list = await db.select().from(debts).where(eq(debts.userId, userId)).orderBy(asc(debts.settledAt), desc(debts.id));
  if (!list.length) return [];
  const pays = await db.select().from(debtPayments).where(inArray(debtPayments.debtId, list.map((d) => d.id)));
  return list.map((d) => {
    const paid = pays.filter((p) => p.debtId === d.id).reduce((s, p) => s + p.amountMinor, 0);
    return { ...d, paidMinor: paid, remainingMinor: Math.max(0, d.amountMinor - paid) };
  });
}

async function ownDebt(userId: number, debtId: number) {
  const { db } = await getDb();
  const [d] = await db.select().from(debts).where(and(eq(debts.id, debtId), eq(debts.userId, userId))).limit(1);
  if (!d) throw notFound();
  return d;
}

export async function createDebt(auth: Auth, body: Record<string, unknown>) {
  const { db } = await getDb();
  const [d] = await db
    .insert(debts)
    .values({
      userId: auth.userId,
      direction: v.oneOf(body.direction, ['owed_to_me', 'i_owe'] as const, 'direction'),
      person: v.reqStr(body.person, 'person', 40),
      amountMinor: v.reqAmount(body.amountMinor),
      currency: v.currency(body.currency),
      note: v.str(body.note, 'note', { max: 120, optional: true }),
      dueDate: v.dayKeyValue(body.dueDate, 'dueDate', true),
      remind: body.remind === undefined ? true : v.bool(body.remind, 'remind'),
      ...debtPlanFields(body),
    })
    .returning();
  return d;
}

/** Debt payoff plan (Stage H): yearly interest (e.g. 24.5 → 2450 basis points) and the smallest monthly payment. */
function debtPlanFields(body: Record<string, unknown>): Partial<typeof debts.$inferInsert> {
  const out: Partial<typeof debts.$inferInsert> = {};
  if (body.interestPct !== undefined) {
    if (body.interestPct === null || body.interestPct === '') out.interestBp = null;
    else {
      const n = typeof body.interestPct === 'number' ? body.interestPct : Number(String(body.interestPct).replace(',', '.'));
      if (!Number.isFinite(n) || n < 0 || n > 200) throw bad('invalid', { field: 'interestPct' });
      out.interestBp = Math.round(n * 100);
    }
  }
  if (body.minPaymentMinor !== undefined) out.minPaymentMinor = v.amount(body.minPaymentMinor, 'minPaymentMinor', true);
  return out;
}

export async function updateDebt(auth: Auth, debtId: number, body: Record<string, unknown>) {
  const d = await ownDebt(auth.userId, debtId);
  const patch: Partial<typeof debts.$inferInsert> = {};
  if (body.person !== undefined) patch.person = v.reqStr(body.person, 'person', 40);
  if (body.amountMinor !== undefined) patch.amountMinor = v.reqAmount(body.amountMinor);
  if (body.note !== undefined) patch.note = v.str(body.note, 'note', { max: 120, optional: true });
  if (body.dueDate !== undefined) patch.dueDate = v.dayKeyValue(body.dueDate, 'dueDate', true);
  if (body.remind !== undefined) patch.remind = v.bool(body.remind, 'remind');
  if (body.settled !== undefined) patch.settledAt = v.bool(body.settled, 'settled') ? new Date() : null;
  Object.assign(patch, debtPlanFields(body));
  // Lowering the amount to what's already paid (or less) settles the debt.
  if (patch.amountMinor !== undefined && body.settled === undefined) {
    const paid = (await listDebts(auth.userId)).find((x) => x.id === d.id)?.paidMinor ?? 0;
    patch.settledAt = paid >= patch.amountMinor ? (d.settledAt ?? new Date()) : null;
  }
  const { db } = await getDb();
  const [r] = await db.update(debts).set(patch).where(eq(debts.id, d.id)).returning();
  return r;
}

export async function deleteDebt(auth: Auth, debtId: number) {
  const d = await ownDebt(auth.userId, debtId);
  const { db } = await getDb();
  await db.delete(debtPayments).where(eq(debtPayments.debtId, d.id));
  await db.delete(debts).where(eq(debts.id, d.id));
}

/** A partial or full payment. Paying the rest marks the debt settled. */
export async function payDebt(auth: Auth, debtId: number, body: Record<string, unknown>) {
  const d = await ownDebt(auth.userId, debtId);
  const wanted = v.reqAmount(body.amountMinor);
  const { db } = await getDb();
  // Under a lock on this debt: two payments at once can't overpay it.
  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(${900000000 + d.id})`);
    const paid = (await tx.select({ a: debtPayments.amountMinor }).from(debtPayments).where(eq(debtPayments.debtId, d.id))).reduce((s, p) => s + p.a, 0);
    const remaining = Math.max(0, d.amountMinor - paid);
    const amount = Math.min(wanted, remaining);
    if (amount <= 0) throw bad('already_settled');
    await tx.insert(debtPayments).values({ debtId: d.id, userId: auth.userId, amountMinor: amount });
    if (amount >= remaining) await tx.update(debts).set({ settledAt: new Date() }).where(eq(debts.id, d.id));
  });
  return (await listDebts(auth.userId)).find((x) => x.id === d.id);
}

/** Daily job: a reminder on the due date (once). */
export async function debtReminders(now = new Date()) {
  const { db } = await getDb();
  const today = dayKey(now);
  const due = await db.select().from(debts).where(and(eq(debts.dueDate, today), eq(debts.remind, true), isNull(debts.settledAt)));
  let sent = 0;
  for (const d of due) {
    if (!(await claim(`debt:${d.id}:${today}`))) continue;
    const [u] = await db.select().from(users).where(eq(users.id, d.userId)).limit(1);
    if (!u || u.status !== 'active' || !u.notifyDebts || !u.botStarted) continue;
    const remaining = (await listDebts(u.id)).find((x) => x.id === d.id)?.remainingMinor ?? d.amountMinor;
    await sendSafe(u.telegramId, msg(u.lang, d.direction === 'owed_to_me' ? 'debt_owed_to_me' : 'debt_i_owe', { person: esc(d.person), amount: fmt(remaining, d.currency, u.lang) }));
    sent++;
  }
  return sent;
}

// ───────────────────────────── Templates (D5) ─────────────────────────────

export async function listTemplates(userId: number) {
  const { db } = await getDb();
  return db.select().from(templates).where(eq(templates.userId, userId)).orderBy(asc(templates.sort), asc(templates.id));
}

async function checkTemplate(userId: number, body: Record<string, unknown>, existing?: typeof templates.$inferSelect) {
  const type = v.oneOf(body.type ?? existing?.type, ['expense', 'income'] as const, 'type');
  const account = await ownAccount(userId, v.id(body.accountId ?? existing?.accountId, 'accountId'));
  let categoryId: number | null = null;
  const rawCat = body.categoryId !== undefined ? body.categoryId : existing?.categoryId;
  if (rawCat !== null && rawCat !== undefined) {
    const c = await ownCategory(userId, v.id(rawCat, 'categoryId'));
    if (c.kind !== type) throw bad('category_kind');
    categoryId = c.id;
  }
  return {
    name: v.reqStr(body.name ?? existing?.name, 'name', 30),
    type,
    amountMinor: v.reqAmount(body.amountMinor ?? existing?.amountMinor),
    currency: account.currency,
    accountId: account.id,
    categoryId,
    note: v.str(body.note !== undefined ? body.note : existing?.note, 'note', { max: 200, optional: true }),
  };
}

export async function createTemplate(auth: Auth, body: Record<string, unknown>) {
  const input = await checkTemplate(auth.userId, body);
  const { db } = await getDb();
  const [{ n }] = rowsOf<{ n: number }>(await db.execute(sql`select count(*)::int as n from templates where user_id = ${auth.userId}`));
  if (Number(n) >= 30) throw bad('too_many');
  const [t] = await db.insert(templates).values({ userId: auth.userId, ...input, sort: Number(n) }).returning();
  return t;
}

export async function updateTemplate(auth: Auth, tid: number, body: Record<string, unknown>) {
  const { db } = await getDb();
  const [existing] = await db.select().from(templates).where(and(eq(templates.id, tid), eq(templates.userId, auth.userId))).limit(1);
  if (!existing) throw notFound();
  const input = await checkTemplate(auth.userId, body, existing);
  const [t] = await db.update(templates).set(input).where(eq(templates.id, tid)).returning();
  return t;
}

export async function deleteTemplate(auth: Auth, tid: number) {
  const { db } = await getDb();
  const r = await db.delete(templates).where(and(eq(templates.id, tid), eq(templates.userId, auth.userId))).returning();
  if (!r.length) throw notFound();
}

/** One tap: a new operation from a template, now. */
export async function useTemplate(auth: Auth, tid: number) {
  const { db } = await getDb();
  const [t] = await db.select().from(templates).where(and(eq(templates.id, tid), eq(templates.userId, auth.userId))).limit(1);
  if (!t) throw notFound();
  return createOperation(auth.userId, { type: t.type, amountMinor: t.amountMinor, accountId: t.accountId, categoryId: t.categoryId, note: t.note }, { source: 'template', auth });
}

// ───────────────────────────── Weekly summary (D6) ─────────────────────────────

/**
 * Sunday from 18:00 Tashkent: each person who wants it gets their week (Monday → now) compared with
 * the same part of last week. One claim per person per week; paced for Telegram's limits.
 */
export async function weeklySummaries(now = new Date(), budgetMs = 15000) {
  const p = tashkentParts(now);
  if (p.weekday !== 6 || p.hour < 18) return 0;
  const { db } = await getDb();
  const week = weekKey(now);
  const people = await db.select().from(users).where(and(eq(users.status, 'active'), eq(users.notifyWeekly, true), eq(users.botStarted, true)));
  const started = Date.now();
  let sent = 0;
  for (const u of people) {
    if (Date.now() - started > budgetMs) break;
    if (!(await claim(`weekly:${week}:${u.id}`))) continue;
    const text = await weeklyText(u, now);
    if (text) {
      await sendSafe(u.telegramId, text);
      sent++;
      await new Promise((r) => setTimeout(r, 40)); // ~25 messages a second at most
    }
  }
  return sent;
}

export async function weeklyText(u: UserRow, now = new Date()): Promise<string | null> {
  const main = u.mainCurrency as Currency;
  const start = startOfWeek(now);
  const prevStart = addDays(start, -7);
  const prevEnd = new Date(prevStart.getTime() + (now.getTime() - start.getTime()));
  const { db } = await getDb();
  const rows = await db
    .select()
    .from(operations)
    .where(and(eq(operations.userId, u.id), isNull(operations.deletedAt), inArray(operations.type, ['expense', 'income']), gte(operations.occurredAt, prevStart)));
  if (!rows.length) return null;
  const { convert } = await converter(u);
  let spent = 0;
  let income = 0;
  let prevSpent = 0;
  const byCat = new Map<number, number>();
  for (const o of rows) {
    const m = convert(o.amountMinor, o.currency as Currency, main) ?? 0;
    if (o.occurredAt >= start) {
      if (o.type === 'expense') {
        spent += m;
        if (o.categoryId) byCat.set(o.categoryId, (byCat.get(o.categoryId) ?? 0) + m);
      } else income += m;
    } else if (o.occurredAt < prevEnd && o.type === 'expense') prevSpent += m;
  }
  if (spent === 0 && income === 0) return null;
  let top = '';
  const best = [...byCat.entries()].sort((a, b) => b[1] - a[1])[0];
  if (best) {
    const [cat] = await db.select().from(categories).where(eq(categories.id, best[0])).limit(1);
    if (cat) top = msg(u.lang, 'weekly_top', { category: esc(cat.name), amount: fmt(best[1], main, u.lang) });
  }
  let cmp = '';
  if (prevSpent > 0 && spent > 0) {
    const pct = Math.round(((spent - prevSpent) / prevSpent) * 100);
    if (pct !== 0) cmp = msg(u.lang, pct > 0 ? 'weekly_cmp_up' : 'weekly_cmp_down', { pct: Math.abs(pct) });
  }
  const tip = (await (await import('./features')).allowed(u, 'learn')) ? (await import('./learn')).weeklyTipLine(u, now) : '';
  return msg(u.lang, 'weekly', { from: formatDate(start).slice(0, 5), to: formatDate(now).slice(0, 5), spent: fmt(spent, main, u.lang), income: fmt(income, main, u.lang), top, cmp }) + tip;
}
