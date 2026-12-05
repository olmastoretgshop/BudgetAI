import { and, asc, desc, eq, gte, ilike, inArray, isNull, lt, or, sql } from 'drizzle-orm';
import { getDb, rowsOf } from '@/db';
import { accounts, categories, operations, users } from '@/db/schema';
import { DEFAULT_CATEGORIES, defaultCategoryName, ICONS, REWARD_COLORS, REWARD_ICONS } from '@/lib/categories';
import type { Lang } from '@/lib/brand';
import type { Currency } from '@/lib/money';
import type { Auth } from './auth';
import { bad, notFound } from './router';
import { converter, latestRates, learnedRate, type MyRates } from './rates';
import * as v from './validate';

/**
 * Accounts, categories and operations. Every function takes the signed-in person and only ever
 * touches THEIR rows: ownership is checked on every id the page sends (person A can never reach B's data).
 */
export type AccountRow = typeof accounts.$inferSelect;
export type CategoryRow = typeof categories.$inferSelect;
export type OperationRow = typeof operations.$inferSelect;

// ───────────────────────────── Accounts ─────────────────────────────

export async function ownAccount(userId: number, accountId: number): Promise<AccountRow> {
  const { db } = await getDb();
  const [a] = await db.select().from(accounts).where(and(eq(accounts.id, accountId), eq(accounts.userId, userId))).limit(1);
  if (!a) throw notFound();
  return a;
}

/** Balances of all accounts: initial + income − expense − transfers out + transfers in. */
export async function accountBalances(userId: number): Promise<Map<number, number>> {
  const { db } = await getDb();
  const rows = rowsOf<{ id: number; balance: string | number }>(
    await db.execute(sql`
      SELECT a.id,
        a.initial_minor
        + COALESCE((SELECT sum(CASE WHEN o.type = 'income' THEN o.amount_minor WHEN o.type IN ('expense','transfer') THEN -o.amount_minor ELSE 0 END)
                    FROM operations o WHERE o.account_id = a.id AND o.deleted_at IS NULL), 0)
        + COALESCE((SELECT sum(o.to_amount_minor) FROM operations o
                    WHERE o.to_account_id = a.id AND o.type = 'transfer' AND o.deleted_at IS NULL), 0) AS balance
      FROM accounts a WHERE a.user_id = ${userId}`),
  );
  return new Map(rows.map((r) => [Number(r.id), Number(r.balance)]));
}

export async function listAccounts(userId: number) {
  const { db } = await getDb();
  const list = await db.select().from(accounts).where(eq(accounts.userId, userId)).orderBy(asc(accounts.sort), asc(accounts.id));
  const balances = await accountBalances(userId);
  return list.map((a) => ({ ...a, balanceMinor: balances.get(a.id) ?? a.initialMinor }));
}

const ACCOUNT_KINDS = ['cash', 'card', 'bank', 'savings', 'other'] as const;

export async function createAccount(auth: Auth, body: Record<string, unknown>) {
  const { db } = await getDb();
  const [{ n }] = rowsOf<{ n: number }>(await db.execute(sql`select count(*)::int as n from accounts where user_id = ${auth.userId}`));
  if (Number(n) >= 30) throw bad('too_many');
  const [a] = await db
    .insert(accounts)
    .values({
      userId: auth.userId,
      name: v.reqStr(body.name, 'name', 40),
      kind: v.oneOf(body.kind ?? 'cash', ACCOUNT_KINDS, 'kind'),
      currency: v.currency(body.currency),
      initialMinor: v.int(body.initialMinor ?? 0, 'initialMinor', { min: -1e14, max: 1e14 }) ?? 0,
      sort: Number(n),
    })
    .returning();
  return a;
}

export async function updateAccount(auth: Auth, accountId: number, body: Record<string, unknown>) {
  const a = await ownAccount(auth.userId, accountId);
  const patch: Partial<typeof accounts.$inferInsert> = {};
  if (body.name !== undefined) patch.name = v.reqStr(body.name, 'name', 40);
  if (body.kind !== undefined) patch.kind = v.oneOf(body.kind, ACCOUNT_KINDS, 'kind');
  if (body.initialMinor !== undefined) patch.initialMinor = v.reqInt(body.initialMinor, 'initialMinor', { min: -1e14, max: 1e14 });
  if (body.archived !== undefined) patch.archived = v.bool(body.archived, 'archived');
  if (body.sort !== undefined) patch.sort = v.reqInt(body.sort, 'sort', { min: 0, max: 1000 });
  if (body.currency !== undefined && body.currency !== a.currency) {
    // The currency can change only while the account has no operations.
    if (await accountUsed(a.id)) throw bad('account_has_operations');
    patch.currency = v.currency(body.currency);
  }
  const { db } = await getDb();
  const [u] = await db.update(accounts).set(patch).where(eq(accounts.id, a.id)).returning();
  return u;
}

async function accountUsed(accountId: number) {
  const { db } = await getDb();
  const r = rowsOf<{ n: number }>(
    await db.execute(sql`select (select count(*) from operations where account_id = ${accountId} or to_account_id = ${accountId})
      + (select count(*) from recurring where account_id = ${accountId})
      + (select count(*) from templates where account_id = ${accountId}) as n`),
  );
  return Number(r[0]?.n ?? 0) > 0;
}

export async function deleteAccount(auth: Auth, accountId: number) {
  const a = await ownAccount(auth.userId, accountId);
  const { db } = await getDb();
  if (await accountUsed(a.id)) {
    await db.update(accounts).set({ archived: true }).where(eq(accounts.id, a.id));
    return { archived: true };
  }
  await db.delete(accounts).where(eq(accounts.id, a.id));
  return { deleted: true };
}

// ───────────────────────────── Categories ─────────────────────────────

export async function ownCategory(userId: number, categoryId: number): Promise<CategoryRow> {
  const { db } = await getDb();
  const [c] = await db.select().from(categories).where(and(eq(categories.id, categoryId), eq(categories.userId, userId))).limit(1);
  if (!c) throw notFound();
  return c;
}

export async function listCategories(userId: number) {
  const { db } = await getDb();
  return db.select().from(categories).where(eq(categories.userId, userId)).orderBy(asc(categories.kind), asc(categories.sort), asc(categories.id));
}

/** Icons and colours beyond the basic set unlock with 3 active invited friends. */
function checkLook(body: Record<string, unknown>, extraUnlocked: boolean) {
  const out: { icon?: string; color?: string } = {};
  if (body.icon !== undefined) {
    const icon = v.oneOf(body.icon, ICONS, 'icon');
    if (REWARD_ICONS.has(icon) && !extraUnlocked) throw bad('reward_locked');
    out.icon = icon;
  }
  if (body.color !== undefined) {
    const color = v.color(body.color);
    if (REWARD_COLORS.includes(color) && !extraUnlocked) throw bad('reward_locked');
    out.color = color;
  }
  return out;
}

export async function createCategory(auth: Auth, body: Record<string, unknown>, extraUnlocked: boolean) {
  const { db } = await getDb();
  const kind = v.oneOf(body.kind, ['expense', 'income'] as const, 'kind');
  const [{ n }] = rowsOf<{ n: number }>(await db.execute(sql`select count(*)::int as n from categories where user_id = ${auth.userId}`));
  if (Number(n) >= 80) throw bad('too_many');
  const look = checkLook(body, extraUnlocked);
  const [c] = await db
    .insert(categories)
    .values({ userId: auth.userId, kind, name: v.reqStr(body.name, 'name', 40), icon: look.icon ?? 'dots', color: look.color ?? '#8A93A0', sort: Number(n) })
    .returning();
  return c;
}

export async function updateCategory(auth: Auth, categoryId: number, body: Record<string, unknown>, extraUnlocked: boolean) {
  const c = await ownCategory(auth.userId, categoryId);
  const patch: Partial<typeof categories.$inferInsert> = { ...checkLook(body, extraUnlocked) };
  if (body.name !== undefined) patch.name = v.reqStr(body.name, 'name', 40);
  if (body.hidden !== undefined) patch.hidden = v.bool(body.hidden, 'hidden');
  if (body.sort !== undefined) patch.sort = v.reqInt(body.sort, 'sort', { min: 0, max: 1000 });
  const { db } = await getDb();
  const [u] = await db.update(categories).set(patch).where(eq(categories.id, c.id)).returning();
  return u;
}

/** Deleting a used category only hides it, so history keeps its names. */
export async function deleteCategory(auth: Auth, categoryId: number) {
  const c = await ownCategory(auth.userId, categoryId);
  const { db } = await getDb();
  const used = rowsOf<{ n: number }>(
    await db.execute(sql`select (select count(*) from operations where category_id = ${c.id}) + (select count(*) from budgets where category_id = ${c.id})
      + (select count(*) from recurring where category_id = ${c.id}) + (select count(*) from templates where category_id = ${c.id}) as n`),
  );
  if (Number(used[0]?.n ?? 0) > 0) {
    await db.update(categories).set({ hidden: true }).where(eq(categories.id, c.id));
    return { hidden: true };
  }
  await db.delete(categories).where(eq(categories.id, c.id));
  return { deleted: true };
}

// ───────────────────────────── Operations ─────────────────────────────

export interface OperationInput {
  type: 'expense' | 'income' | 'transfer';
  amountMinor: number;
  accountId: number;
  toAccountId: number | null;
  toAmountMinor: number | null;
  categoryId: number | null;
  note: string | null;
  occurredAt: Date;
  unexpected: boolean; // Kakeibo: an unexpected expense
}

/** Checks a whole operation against the person's own accounts and categories. */
export async function checkOperation(userId: number, body: Record<string, unknown>, existing?: OperationRow, opts: { allowArchived?: boolean } = {}): Promise<OperationInput & { currency: Currency }> {
  const type = v.oneOf(body.type ?? existing?.type, ['expense', 'income', 'transfer'] as const, 'type');
  const amountMinor = v.reqAmount(body.amountMinor ?? existing?.amountMinor);
  const account = await ownAccount(userId, v.id(body.accountId ?? existing?.accountId, 'accountId'));
  // Regular payments and favourites keep working on a hidden account; new manual entries don't.
  if (account.archived && account.id !== existing?.accountId && !opts.allowArchived) throw bad('account_archived');
  const note = v.str(body.note !== undefined ? body.note : existing?.note, 'note', { max: 200, optional: true });
  const occurredAt = body.occurredAt !== undefined ? v.isoDate(body.occurredAt, 'occurredAt') : (existing?.occurredAt ?? new Date());

  if (type === 'transfer') {
    const toId = body.toAccountId ?? existing?.toAccountId;
    if (toId === undefined || toId === null || toId === '') throw bad('to_account_required');
    const to = await ownAccount(userId, v.id(toId, 'toAccountId'));
    if (to.id === account.id) throw bad('same_account');
    if (to.archived && to.id !== existing?.toAccountId) throw bad('account_archived');
    let toAmountMinor: number;
    const unchanged = existing && existing.type === 'transfer' && existing.toAmountMinor && existing.accountId === account.id && existing.toAccountId === to.id && existing.amountMinor === amountMinor;
    if (to.currency === account.currency) toAmountMinor = amountMinor;
    else if (body.toAmountMinor !== undefined && body.toAmountMinor !== null) toAmountMinor = v.reqAmount(body.toAmountMinor, 'toAmountMinor');
    else if (unchanged) toAmountMinor = existing.toAmountMinor!; // editing the note must not re-price the transfer
    else {
      const { convert } = await converter(userId);
      const c = convert(amountMinor, account.currency as Currency, to.currency as Currency);
      if (c === null || c <= 0) throw bad('rate_missing');
      toAmountMinor = c;
    }
    return { type, amountMinor, currency: account.currency as Currency, accountId: account.id, toAccountId: to.id, toAmountMinor, categoryId: null, note, occurredAt, unexpected: false };
  }

  let categoryId: number | null = null;
  const rawCat = body.categoryId !== undefined ? body.categoryId : existing?.categoryId;
  if (rawCat !== null && rawCat !== undefined) {
    const c = await ownCategory(userId, v.id(rawCat, 'categoryId'));
    if (c.kind !== type) throw bad('category_kind');
    categoryId = c.id;
  }
  const unexpected = type === 'expense' && (body.unexpected !== undefined ? v.bool(body.unexpected, 'unexpected') : Boolean(existing?.unexpected));
  return { type, amountMinor, currency: account.currency as Currency, accountId: account.id, toAccountId: null, toAmountMinor: null, categoryId, note, occurredAt, unexpected };
}

type AfterSave = (userId: number, op: OperationRow) => Promise<void>;
const afterSaveHooks: AfterSave[] = [];
/** Budget alerts and "active friend" checks register here (no import cycles). */
export function onOperationSaved(h: AfterSave) {
  afterSaveHooks.push(h);
}
async function runHooks(userId: number, op: OperationRow) {
  for (const h of afterSaveHooks) {
    try {
      await h(userId, op);
    } catch (err) {
      console.error('[hook] after-save failed:', err instanceof Error ? err.message : err);
    }
  }
}

/**
 * Saves a new operation for userId. auth is passed when a person does it;
 * the bot and scheduled jobs pass null.
 */
export async function createOperation(userId: number, body: Record<string, unknown>, opts: { source?: string; recurringId?: number; auth?: Auth | null } = {}) {
  const input = await checkOperation(userId, body, undefined, { allowArchived: opts.source === 'recurring' || opts.source === 'template' });
  const fee = input.type === 'transfer' ? feeOfBody(body) : null;
  const feeCat = fee ? await feeCategoryId(userId) : null;
  const { db } = await getDb();
  const { op, child } = await db.transaction(async (tx) => {
    const [op] = await tx
      .insert(operations)
      .values({ userId, ...input, source: opts.source ?? 'app', recurringId: opts.recurringId ?? null })
      .returning();
    let child: OperationRow | null = null;
    if (fee) [child] = await tx.insert(operations).values(feeRow(userId, op, fee, feeCat!, op.source)).returning();
    return { op, child };
  });
  await runHooks(userId, op);
  if (child) await runHooks(userId, child);
  await learnFromExchange(userId, op);
  return { ...op, feeMinor: child?.amountMinor ?? null };
}

// ───────────────────────────── "My rate" ─────────────────────────────

/**
 * A transfer between a so'm account and a dollar/euro/rouble account is a real exchange:
 * its two amounts are the rate the person actually got. The newest exchange becomes their "my rate"
 * for that currency (a rate typed by hand is replaced only by a newer exchange). Never fails the save.
 */
export async function learnFromExchange(userId: number, op: OperationRow) {
  try {
    if (op.type !== 'transfer' || !op.toAccountId || !op.toAmountMinor) return;
    const { db } = await getDb();
    const [to] = await db.select({ currency: accounts.currency }).from(accounts).where(eq(accounts.id, op.toAccountId)).limit(1);
    if (!to || to.currency === op.currency) return;
    const learned = learnedRate(op.currency as Currency, op.amountMinor, to.currency as Currency, op.toAmountMinor, (await latestRates()).table);
    if (!learned) return;
    const [u] = await db.select({ myRates: users.myRates }).from(users).where(eq(users.id, userId)).limit(1);
    const mine = { ...((u?.myRates ?? {}) as MyRates) };
    const at = op.occurredAt.toISOString();
    const prev = mine[learned.currency];
    if (prev && prev.at > at) return; // an older exchange entered later doesn't replace a newer rate
    mine[learned.currency] = { uzsPerUnit: learned.uzsPerUnit, at, from: 'auto' };
    await db.update(users).set({ myRates: mine }).where(eq(users.id, userId));
  } catch (err) {
    console.error('[rates] learning failed:', err instanceof Error ? err.message : err);
  }
}

// ───────────────────────────── Transfer commission ─────────────────────────────
// A commission (Click, Payme, bank…) is saved as its own expense in "Fees & commissions",
// from the same account, linked to the transfer by parent_id. So balances, analytics and budgets
// count it like any expense, and the transfer itself stays a pure move between own accounts.

/** feeMinor from the page: undefined = not sent (keep as is), null/0 = no commission. */
function feeOfBody(body: Record<string, unknown>): number | null | undefined {
  if (body.feeMinor === undefined) return undefined;
  if (body.feeMinor === null || body.feeMinor === 0) return null;
  return v.reqAmount(body.feeMinor, 'feeMinor');
}

function feeRow(userId: number, transfer: OperationRow, fee: number, categoryId: number, source: string) {
  return {
    userId,
    type: 'expense',
    amountMinor: fee,
    currency: transfer.currency,
    accountId: transfer.accountId,
    toAccountId: null,
    toAmountMinor: null,
    categoryId,
    note: null,
    occurredAt: transfer.occurredAt,
    source,
    parentId: transfer.id,
  };
}

/** The person's "Fees & commissions" category; people who joined before it existed get it on first use. */
export async function feeCategoryId(userId: number): Promise<number> {
  const { db } = await getDb();
  const [c] = await db.select().from(categories).where(and(eq(categories.userId, userId), eq(categories.key, 'fees'))).limit(1);
  if (c) {
    if (c.hidden) await db.update(categories).set({ hidden: false }).where(eq(categories.id, c.id));
    return c.id;
  }
  const [u] = await db.select({ lang: users.lang }).from(users).where(eq(users.id, userId)).limit(1);
  const d = DEFAULT_CATEGORIES.find((x) => x.key === 'fees')!;
  const [{ n }] = rowsOf<{ n: number }>(await db.execute(sql`select coalesce(max(sort), 0)::int + 1 as n from categories where user_id = ${userId}`));
  const [made] = await db
    .insert(categories)
    .values({ userId, kind: 'expense', key: 'fees', name: defaultCategoryName(d, (u?.lang ?? 'uz') as Lang), icon: d.icon, color: d.color, sort: Number(n) })
    .returning();
  return made.id;
}

async function feeChild(userId: number, transferId: number): Promise<OperationRow | null> {
  const { db } = await getDb();
  const [c] = await db
    .select()
    .from(operations)
    .where(and(eq(operations.userId, userId), eq(operations.parentId, transferId), eq(operations.type, 'expense'), isNull(operations.deletedAt)))
    .orderBy(asc(operations.id))
    .limit(1);
  return c ?? null;
}

/** One operation for the edit screen; a transfer also carries its commission. */
export async function getOperation(userId: number, opId: number) {
  const op = await ownOperation(userId, opId);
  const child = op.type === 'transfer' ? await feeChild(userId, op.id) : null;
  return { ...op, feeMinor: child?.amountMinor ?? null };
}

export async function ownOperation(userId: number, opId: number, includeDeleted = false): Promise<OperationRow> {
  const { db } = await getDb();
  const [o] = await db.select().from(operations).where(and(eq(operations.id, opId), eq(operations.userId, userId))).limit(1);
  if (!o || (!includeDeleted && o.deletedAt)) throw notFound();
  return o;
}

export async function updateOperation(auth: Auth, opId: number, body: Record<string, unknown>) {
  const existing = await ownOperation(auth.userId, opId);
  // Changing the type resets category/transfer fields unless new ones are sent.
  const merged = { ...body };
  if (body.type !== undefined && body.type !== existing.type) {
    if (body.categoryId === undefined) merged.categoryId = null;
    if (body.toAccountId === undefined && body.type !== 'transfer') merged.toAccountId = null;
  }
  const input = await checkOperation(auth.userId, merged, existing);
  const wanted = input.type === 'transfer' ? feeOfBody(body) : null; // undefined = keep the commission as it is
  const child = await feeChild(auth.userId, existing.id);
  const feeCat = wanted && !child ? await feeCategoryId(auth.userId) : null;
  const { db } = await getDb();
  const now = new Date();
  const { op, fee } = await db.transaction(async (tx) => {
    // A commission that is changed into something else is no longer tied to a transfer.
    const unlink = existing.parentId && input.type !== 'expense' ? { parentId: null } : {};
    const [op] = await tx.update(operations).set({ ...input, ...unlink, updatedAt: now }).where(eq(operations.id, existing.id)).returning();
    let fee: OperationRow | null = null;
    if (child && (wanted === null || op.type !== 'transfer')) {
      await tx.update(operations).set({ deletedAt: now }).where(eq(operations.id, child.id));
    } else if (child) {
      // The commission follows the transfer's account, currency and date.
      [fee] = await tx
        .update(operations)
        .set({ amountMinor: wanted ?? child.amountMinor, accountId: op.accountId, currency: op.currency, occurredAt: op.occurredAt, updatedAt: now })
        .where(eq(operations.id, child.id))
        .returning();
    } else if (wanted) {
      [fee] = await tx.insert(operations).values(feeRow(auth.userId, op, wanted, feeCat!, 'app')).returning();
    }
    return { op, fee };
  });
  await runHooks(auth.userId, op);
  if (fee) await runHooks(auth.userId, fee);
  await learnFromExchange(auth.userId, op);
  return { ...op, feeMinor: fee?.amountMinor ?? null };
}

export async function deleteOperation(auth: Auth, opId: number) {
  const o = await ownOperation(auth.userId, opId);
  const { db } = await getDb();
  const now = new Date();
  // A transfer's commission goes with it (and comes back with Undo: same deleted_at).
  await db
    .update(operations)
    .set({ deletedAt: now })
    .where(and(eq(operations.userId, auth.userId), isNull(operations.deletedAt), or(eq(operations.id, o.id), eq(operations.parentId, o.id))));
}

/** Undo a delete (kept for 7 days). */
export async function restoreOperation(auth: Auth, opId: number) {
  const o = await ownOperation(auth.userId, opId, true);
  if (!o.deletedAt) return o;
  const { db } = await getDb();
  const [r] = await db.update(operations).set({ deletedAt: null }).where(eq(operations.id, o.id)).returning();
  await db
    .update(operations)
    .set({ deletedAt: null })
    .where(and(eq(operations.userId, auth.userId), eq(operations.parentId, o.id), eq(operations.deletedAt, o.deletedAt)));
  return r;
}

export interface OperationFilter {
  from?: Date;
  to?: Date;
  type?: string;
  accountId?: number;
  categoryId?: number;
  q?: string;
  before?: { at: Date; id: number };
  limit?: number;
}

/** History list, newest first, 50 per page ("before" = the last item of the previous page). */
export async function listOperations(userId: number, f: OperationFilter) {
  const { db } = await getDb();
  const conds = [eq(operations.userId, userId), isNull(operations.deletedAt)];
  if (f.from) conds.push(gte(operations.occurredAt, f.from));
  if (f.to) conds.push(lt(operations.occurredAt, f.to));
  if (f.type) conds.push(eq(operations.type, f.type));
  if (f.accountId) conds.push(or(eq(operations.accountId, f.accountId), eq(operations.toAccountId, f.accountId))!);
  if (f.categoryId) conds.push(eq(operations.categoryId, f.categoryId));
  if (f.q) {
    const like = `%${f.q.replace(/[%_\\]/g, (m) => '\\' + m)}%`;
    const catIds = (await db.select({ id: categories.id }).from(categories).where(and(eq(categories.userId, userId), ilike(categories.name, like)))).map((c) => c.id);
    conds.push(catIds.length ? or(ilike(operations.note, like), inArray(operations.categoryId, catIds))! : ilike(operations.note, like));
  }
  if (f.before) conds.push(or(lt(operations.occurredAt, f.before.at), and(eq(operations.occurredAt, f.before.at), lt(operations.id, f.before.id)))!);
  const limit = Math.min(Math.max(f.limit ?? 50, 1), 200);
  const rows = await db.select().from(operations).where(and(...conds)).orderBy(desc(operations.occurredAt), desc(operations.id)).limit(limit + 1);
  return { items: rows.slice(0, limit), more: rows.length > limit };
}

/** Operations needed for analytics (expense and income only), with amounts in the main currency. */
export async function operationsInMain(userId: number, main: Currency, from: Date, to: Date) {
  const { db } = await getDb();
  const rows = await db
    .select()
    .from(operations)
    .where(and(eq(operations.userId, userId), isNull(operations.deletedAt), inArray(operations.type, ['expense', 'income']), gte(operations.occurredAt, from), lt(operations.occurredAt, to)));
  const { convert, day } = await converter(userId);
  let missing = false;
  const ops = rows.map((o) => {
    const m = convert(o.amountMinor, o.currency as Currency, main);
    if (m === null) missing = true;
    return { id: o.id, type: o.type as 'expense' | 'income', main: m ?? 0, categoryId: o.categoryId, occurredAt: o.occurredAt, note: o.note };
  });
  return { ops, ratesDay: day, missingRates: missing };
}

export async function firstOperationAt(userId: number): Promise<Date | null> {
  const { db } = await getDb();
  const [r] = await db
    .select({ at: operations.occurredAt })
    .from(operations)
    .where(and(eq(operations.userId, userId), isNull(operations.deletedAt)))
    .orderBy(asc(operations.occurredAt))
    .limit(1);
  return r?.at ?? null;
}

export async function purgeDeletedOperations() {
  const { db } = await getDb();
  await db.delete(operations).where(lt(operations.deletedAt, new Date(Date.now() - 7 * 86400000)));
}

