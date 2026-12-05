import { gunzipSync } from 'node:zlib';
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { getDb, type DB } from '@/db';
import * as S from '@/db/schema';
import { ICONS } from '@/lib/categories';
import { isCurrency, validMinor, type Currency } from '@/lib/money';
import { dayKey, isDayKey, nextMonthlyOnOrAfter } from '@/lib/dates';
import type { Auth } from './auth';
import { HttpError } from './router';
import { esc } from './telegram';

/**
 * Import of a person's OWN Puldon export file (Settings → Export my data: "puldon-….json.gz").
 *
 * Mode: ADD, SKIP DUPLICATES. Nothing already in Puldon is changed or removed.
 * - Accounts are matched by name + currency, categories by kind + name (or built-in key); missing ones are made.
 * - An operation counts as a duplicate when type, account, amount, time and note are all the same.
 * - Budgets (per category), regular payments, goals, debts and favourites already present are skipped.
 * Everything added is remembered in "imports", so one tap on Undo takes it all back out.
 * All or nothing: if anything fails, nothing is added.
 */

const MAX_FILE = 20 * 1024 * 1024; // after unpacking
const MAX_OPERATIONS = 20000;
const ACCOUNT_KINDS = new Set(['cash', 'card', 'bank', 'savings', 'other']);

type Row = Record<string, unknown>;
export interface ImportCounts {
  operations: number;
  skipped: number;
  invalid: number;
  accounts: number;
  categories: number;
  budgets: number;
  recurring: number;
  goals: number;
  debts: number;
  templates: number;
}
type Created = Partial<Record<'accounts' | 'categories' | 'budgets' | 'recurring' | 'goals' | 'debts' | 'templates', number[]>>;

const unreadable = () => new HttpError(422, 'import_unreadable');

/** The export file as bytes (gzip or plain JSON) → its data. Refuses anything that is not a Puldon export. */
export function readExportFile(bytes: Buffer): { data: Record<string, Row[]>; createdAt: string | null } {
  let text: string;
  try {
    const raw = bytes[0] === 0x1f && bytes[1] === 0x8b ? gunzipSync(bytes, { maxOutputLength: MAX_FILE }) : bytes;
    if (raw.length > MAX_FILE) throw unreadable();
    text = raw.toString('utf8');
  } catch {
    throw unreadable();
  }
  let parsed: { app?: unknown; kind?: unknown; data?: unknown; createdAt?: unknown };
  try {
    parsed = JSON.parse(text);
  } catch {
    throw unreadable();
  }
  if (!parsed || parsed.app !== 'puldon' || parsed.kind !== 'person' || !parsed.data || typeof parsed.data !== 'object') throw unreadable();
  const data = parsed.data as Record<string, unknown>;
  const out: Record<string, Row[]> = {};
  for (const k of ['accounts', 'categories', 'operations', 'budgets', 'recurring', 'goals', 'goal_entries', 'debts', 'debt_payments', 'templates']) {
    const list = data[k];
    out[k] = Array.isArray(list) ? (list.filter((x) => x && typeof x === 'object') as Row[]) : [];
  }
  if (out.operations.length > MAX_OPERATIONS) throw new HttpError(413, 'import_too_big');
  return { data: out, createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : null };
}

// ── small, forgiving readers: a bad row is skipped, never crashes the import ──
const str = (v: unknown, max: number) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null);
const num = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) ? v : null);
const minor = (v: unknown) => (validMinor(v) ? (v as number) : null);
const when = (v: unknown) => {
  if (typeof v !== 'string') return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};
const lower = (s: string | null | undefined) => (s ?? '').trim().toLowerCase();
const opKey = (type: string, acc: number, to: number | null, amount: number, at: Date, note: string | null) => `${type}|${acc}|${to ?? ''}|${amount}|${at.getTime()}|${lower(note)}`;

export async function importForUser(auth: Auth, bytes: Buffer, fileName: string | null) {
  const { data, createdAt } = readExportFile(bytes);
  const userId = auth.userId;
  const { db } = await getDb();

  const result = await db.transaction(async (tx) => {
    const d = tx as unknown as DB;
    // One import at a time per person (a double tap must not import twice).
    await d.execute(sql`select pg_advisory_xact_lock(${7301}, ${userId})`);
    const counts: ImportCounts = { operations: 0, skipped: 0, invalid: 0, accounts: 0, categories: 0, budgets: 0, recurring: 0, goals: 0, debts: 0, templates: 0 };
    const created: Created = {};
    const add = (k: keyof Created, id: number) => (created[k] ??= []).push(id);

    // ── accounts ──
    const accMap = new Map<number, { id: number; currency: Currency }>();
    const existingAccs = await d.select().from(S.accounts).where(eq(S.accounts.userId, userId));
    const accByKey = new Map(existingAccs.map((a) => [`${lower(a.name)}|${a.currency}`, a]));
    let accSort = existingAccs.length;
    for (const r of data.accounts) {
      const id = num(r.id);
      const name = str(r.name, 40);
      const currency = r.currency;
      if (id === null || !name || !isCurrency(currency)) continue;
      const key = `${lower(name)}|${currency}`;
      let a = accByKey.get(key);
      if (!a) {
        if (existingAccs.length + counts.accounts >= 30) continue;
        [a] = await d
          .insert(S.accounts)
          .values({ userId, name, kind: ACCOUNT_KINDS.has(String(r.kind)) ? String(r.kind) : 'cash', currency, initialMinor: num(r.initialMinor) ?? 0, archived: r.archived === true, sort: accSort++ })
          .returning();
        accByKey.set(key, a);
        add('accounts', a.id);
        counts.accounts++;
      }
      accMap.set(id, { id: a.id, currency: a.currency as Currency });
    }

    // ── categories ──
    const catMap = new Map<number, { id: number; kind: string }>();
    const existingCats = await d.select().from(S.categories).where(eq(S.categories.userId, userId));
    const catByKey = new Map<string, (typeof existingCats)[number]>();
    for (const c of existingCats) {
      if (c.key) catByKey.set(`key|${c.kind}|${c.key}`, c);
      catByKey.set(`name|${c.kind}|${lower(c.name)}`, c);
    }
    let catSort = existingCats.length;
    for (const r of data.categories) {
      const id = num(r.id);
      const kind = r.kind === 'income' ? 'income' : r.kind === 'expense' ? 'expense' : null;
      const name = str(r.name, 30);
      if (id === null || !kind || !name) continue;
      const key = typeof r.key === 'string' ? r.key : null;
      let c = (key && catByKey.get(`key|${kind}|${key}`)) || catByKey.get(`name|${kind}|${lower(name)}`);
      if (!c) {
        if (existingCats.length + counts.categories >= 100) continue;
        const icon = typeof r.icon === 'string' && (ICONS as readonly string[]).includes(r.icon) ? r.icon : 'dots';
        const color = typeof r.color === 'string' && /^#[0-9a-f]{6}$/i.test(r.color) ? r.color : '#8A93A0';
        [c] = await d.insert(S.categories).values({ userId, kind, key, name, icon, color, hidden: r.hidden === true, sort: catSort++ }).returning();
        catByKey.set(`name|${kind}|${lower(name)}`, c);
        if (key) catByKey.set(`key|${kind}|${key}`, c);
        add('categories', c.id);
        counts.categories++;
      }
      catMap.set(id, { id: c.id, kind: c.kind });
    }

    // ── the import record (operations point at it) ──
    const [imp] = await d.insert(S.imports).values({ userId, fileName: fileName?.slice(0, 120) ?? null }).returning();

    // ── operations ──
    const existingOps = await d
      .select({ id: S.operations.id, type: S.operations.type, accountId: S.operations.accountId, toAccountId: S.operations.toAccountId, amountMinor: S.operations.amountMinor, occurredAt: S.operations.occurredAt, note: S.operations.note })
      .from(S.operations)
      .where(and(eq(S.operations.userId, userId), isNull(S.operations.deletedAt)));
    const opByKey = new Map(existingOps.map((o) => [opKey(o.type, o.accountId, o.toAccountId, o.amountMinor, o.occurredAt, o.note), o.id]));
    const opMap = new Map<number, number>(); // file id → id here (new or the duplicate already here)
    const ops = data.operations.filter((o) => !o.deletedAt).sort((a, b) => (num(a.id) ?? 0) - (num(b.id) ?? 0));
    for (const r of ops) {
      const fileId = num(r.id);
      const type = r.type === 'expense' || r.type === 'income' || r.type === 'transfer' ? r.type : null;
      const amountMinor = minor(r.amountMinor);
      const at = when(r.occurredAt);
      const acc = accMap.get(num(r.accountId) ?? -1);
      if (fileId === null || !type || !amountMinor || !at || !acc || r.currency !== acc.currency) {
        counts.invalid++;
        continue;
      }
      let toAccountId: number | null = null;
      let toAmountMinor: number | null = null;
      let categoryId: number | null = null;
      if (type === 'transfer') {
        const to = accMap.get(num(r.toAccountId) ?? -1);
        toAmountMinor = minor(r.toAmountMinor);
        if (!to || to.id === acc.id || !toAmountMinor) {
          counts.invalid++;
          continue;
        }
        toAccountId = to.id;
      } else {
        const c = catMap.get(num(r.categoryId) ?? -1);
        categoryId = c && c.kind === type ? c.id : null;
      }
      const note = str(r.note, 200);
      const key = opKey(type, acc.id, toAccountId, amountMinor, at, note);
      const dup = opByKey.get(key);
      if (dup) {
        opMap.set(fileId, dup);
        counts.skipped++;
        continue;
      }
      const parent = num(r.parentId);
      const [ins] = await d
        .insert(S.operations)
        .values({
          userId,
          type,
          amountMinor,
          currency: acc.currency,
          accountId: acc.id,
          toAccountId,
          toAmountMinor,
          categoryId,
          note,
          occurredAt: at,
          source: 'import',
          parentId: parent !== null ? (opMap.get(parent) ?? null) : null,
          importId: imp.id,
        })
        .returning({ id: S.operations.id });
      opMap.set(fileId, ins.id);
      opByKey.set(key, ins.id);
      counts.operations++;
    }

    // ── budgets (one per category) ──
    const haveBudget = new Set((await d.select({ c: S.budgets.categoryId }).from(S.budgets).where(eq(S.budgets.userId, userId))).map((b) => b.c));
    for (const r of data.budgets) {
      const c = catMap.get(num(r.categoryId) ?? -1);
      const amountMinor = minor(r.amountMinor);
      if (!c || c.kind !== 'expense' || !amountMinor || haveBudget.has(c.id)) continue;
      const [b] = await d.insert(S.budgets).values({ userId, categoryId: c.id, amountMinor }).returning();
      haveBudget.add(c.id);
      add('budgets', b.id);
      counts.budgets++;
    }

    // ── regular payments (continue from today, like a restore: missed months are not recorded) ──
    const haveRec = new Set((await d.select().from(S.recurring).where(eq(S.recurring.userId, userId))).map((x) => `${lower(x.note)}|${x.amountMinor}|${x.accountId}|${x.dayOfMonth}`));
    for (const r of data.recurring) {
      const acc = accMap.get(num(r.accountId) ?? -1);
      const amountMinor = minor(r.amountMinor);
      const note = str(r.note, 60);
      const day = num(r.dayOfMonth);
      const type = r.type === 'income' ? 'income' : r.type === 'expense' ? 'expense' : null;
      if (!acc || !amountMinor || !note || !type || day === null || day < 1 || day > 31) continue;
      const key = `${lower(note)}|${amountMinor}|${acc.id}|${day}`;
      if (haveRec.has(key)) continue;
      const c = catMap.get(num(r.categoryId) ?? -1);
      const [x] = await d
        .insert(S.recurring)
        .values({ userId, type, amountMinor, currency: acc.currency, accountId: acc.id, categoryId: c && c.kind === type ? c.id : null, note, dayOfMonth: day, mode: r.mode === 'auto' ? 'auto' : 'confirm', nextDate: nextMonthlyOnOrAfter(dayKey(new Date()), day), active: r.active !== false })
        .returning();
      haveRec.add(key);
      add('recurring', x.id);
      counts.recurring++;
    }

    // ── goals (+ their money in / out) ──
    const haveGoal = new Set((await d.select({ n: S.goals.name }).from(S.goals).where(eq(S.goals.userId, userId))).map((g) => lower(g.n)));
    for (const r of data.goals) {
      const name = str(r.name, 40);
      const targetMinor = minor(r.targetMinor);
      if (!name || !targetMinor || !isCurrency(r.currency) || haveGoal.has(lower(name))) continue;
      const deadline = typeof r.deadline === 'string' && isDayKey(r.deadline) ? r.deadline : null;
      const [g] = await d.insert(S.goals).values({ userId, name, targetMinor, currency: r.currency, deadline, archived: r.archived === true }).returning();
      haveGoal.add(lower(name));
      add('goals', g.id);
      counts.goals++;
      for (const e of data.goal_entries.filter((x) => num(x.goalId) === num(r.id))) {
        const amt = num(e.amountMinor);
        if (amt && Math.abs(amt) <= 1e14) await d.insert(S.goalEntries).values({ userId, goalId: g.id, amountMinor: amt, createdAt: when(e.createdAt) ?? new Date() });
      }
    }

    // ── debts (+ payments) ──
    const haveDebt = new Set((await d.select().from(S.debts).where(eq(S.debts.userId, userId))).map((x) => `${x.direction}|${lower(x.person)}|${x.amountMinor}|${x.currency}`));
    for (const r of data.debts) {
      const direction = r.direction === 'owed_to_me' || r.direction === 'i_owe' ? r.direction : null;
      const person = str(r.person, 60);
      const amountMinor = minor(r.amountMinor);
      if (!direction || !person || !amountMinor || !isCurrency(r.currency)) continue;
      const key = `${direction}|${lower(person)}|${amountMinor}|${r.currency}`;
      if (haveDebt.has(key)) continue;
      const due = typeof r.dueDate === 'string' && isDayKey(r.dueDate) ? r.dueDate : null;
      const [x] = await d
        .insert(S.debts)
        .values({ userId, direction, person, amountMinor, currency: r.currency, note: str(r.note, 200), dueDate: due, remind: r.remind !== false, settledAt: when(r.settledAt), createdAt: when(r.createdAt) ?? new Date() })
        .returning();
      haveDebt.add(key);
      add('debts', x.id);
      counts.debts++;
      for (const p of data.debt_payments.filter((y) => num(y.debtId) === num(r.id))) {
        const amt = minor(p.amountMinor);
        if (amt) await d.insert(S.debtPayments).values({ userId, debtId: x.id, amountMinor: amt, createdAt: when(p.createdAt) ?? new Date() });
      }
    }

    // ── favourites ──
    const haveTpl = new Set((await d.select({ n: S.templates.name }).from(S.templates).where(eq(S.templates.userId, userId))).map((x) => lower(x.n)));
    for (const r of data.templates) {
      const name = str(r.name, 30);
      const acc = accMap.get(num(r.accountId) ?? -1);
      const amountMinor = minor(r.amountMinor);
      const type = r.type === 'income' ? 'income' : r.type === 'expense' ? 'expense' : null;
      if (!name || !acc || !amountMinor || !type || haveTpl.has(lower(name))) continue;
      const c = catMap.get(num(r.categoryId) ?? -1);
      const [x] = await d
        .insert(S.templates)
        .values({ userId, name, type, amountMinor, currency: acc.currency, accountId: acc.id, categoryId: c && c.kind === type ? c.id : null, note: str(r.note, 200), sort: num(r.sort) ?? 0 })
        .returning();
      haveTpl.add(lower(name));
      add('templates', x.id);
      counts.templates++;
    }

    await d.update(S.imports).set({ counts, created }).where(eq(S.imports.id, imp.id));
    return { id: imp.id, counts, fileCreatedAt: createdAt };
  });

  return result;
}

/** The person's recent imports (newest first) for Settings → Import. */
export async function listImports(userId: number) {
  const { db } = await getDb();
  return db.select().from(S.imports).where(eq(S.imports.userId, userId)).orderBy(desc(S.imports.id)).limit(5);
}

/**
 * Undo an import: removes everything it added. Operations go for good (they were never the person's own typing);
 * accounts and categories it made are removed only if nothing else uses them now.
 */
export async function undoImport(auth: Auth, importId: number) {
  const { db } = await getDb();
  const [imp] = await db.select().from(S.imports).where(and(eq(S.imports.id, importId), eq(S.imports.userId, auth.userId))).limit(1);
  if (!imp) throw new HttpError(404, 'not_found');
  if (imp.undoneAt) throw new HttpError(409, 'import_already_undone');
  const c = (imp.created ?? {}) as Created;
  const uid = auth.userId;
  await db.transaction(async (tx) => {
    const d = tx as unknown as DB;
    await d.delete(S.operations).where(and(eq(S.operations.userId, uid), eq(S.operations.importId, imp.id)));
    if (c.budgets?.length) await d.delete(S.budgets).where(and(eq(S.budgets.userId, uid), inArray(S.budgets.id, c.budgets)));
    if (c.recurring?.length) await d.delete(S.recurring).where(and(eq(S.recurring.userId, uid), inArray(S.recurring.id, c.recurring)));
    if (c.templates?.length) await d.delete(S.templates).where(and(eq(S.templates.userId, uid), inArray(S.templates.id, c.templates)));
    if (c.goals?.length) {
      await d.delete(S.goalEntries).where(and(eq(S.goalEntries.userId, uid), inArray(S.goalEntries.goalId, c.goals)));
      await d.delete(S.goals).where(and(eq(S.goals.userId, uid), inArray(S.goals.id, c.goals)));
    }
    if (c.debts?.length) {
      await d.delete(S.debtPayments).where(and(eq(S.debtPayments.userId, uid), inArray(S.debtPayments.debtId, c.debts)));
      await d.delete(S.debts).where(and(eq(S.debts.userId, uid), inArray(S.debts.id, c.debts)));
    }
    for (const id of c.accounts ?? []) {
      const used = await d.execute(
        sql`select 1 from operations where user_id = ${uid} and (account_id = ${id} or to_account_id = ${id}) union all select 1 from recurring where user_id = ${uid} and account_id = ${id} union all select 1 from templates where user_id = ${uid} and account_id = ${id} limit 1`,
      );
      if (!(Array.isArray(used) ? used.length : ((used as { rows?: unknown[] }).rows?.length ?? 0))) await d.delete(S.accounts).where(and(eq(S.accounts.userId, uid), eq(S.accounts.id, id)));
    }
    for (const id of c.categories ?? []) {
      const used = await d.execute(
        sql`select 1 from operations where user_id = ${uid} and category_id = ${id} union all select 1 from budgets where user_id = ${uid} and category_id = ${id} union all select 1 from recurring where user_id = ${uid} and category_id = ${id} union all select 1 from templates where user_id = ${uid} and category_id = ${id} limit 1`,
      );
      if (!(Array.isArray(used) ? used.length : ((used as { rows?: unknown[] }).rows?.length ?? 0))) await d.delete(S.categories).where(and(eq(S.categories.userId, uid), eq(S.categories.id, id)));
    }
    await d.update(S.imports).set({ undoneAt: new Date() }).where(eq(S.imports.id, imp.id));
  });
  return { undone: true };
}
