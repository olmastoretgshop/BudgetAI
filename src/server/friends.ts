import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { getDb, type DB } from '@/db';
import * as S from '@/db/schema';
import { formatMoney, type Currency } from '@/lib/money';
import { addDays, dayKey, dayKeyToDate, monthDay, startOfDay } from '@/lib/dates';
import { claim } from './store';
import type { Auth } from './auth';
import { access, activeMembers, badgeLevels, featuresOf, voteOf, voters, memberOf, nameMap, need, needFeature, notifyCircle, notifyUser, rightsOf, type CircleRow, type MemberRow } from './circles';
import { msg } from './messages';
import { createOperation, deleteOperation, operationsInMain, ownAccount, ownOperation, updateOperation } from './money';
import { bad, HttpError, notFound } from './router';
import { esc, sendSafe } from './telegram';
import { openAppKeyboard } from './users';
import * as v from './validate';
import { checkQurbani, QURBANI_SHARES, type Qurbani } from './groupIslamic';

/**
 * Stage F, friends groups only: split bills, balances and settling up, trips/events, gap (rotating savings)
 * and challenges. All amounts are in the group's currency (one currency per group keeps "who owes whom" exact).
 */

async function friendsAccess(userId: number, circleId: number) {
  const a = await access(userId, circleId);
  if (a.circle.kind !== 'friends') throw new HttpError(403, 'friends_only');
  return a;
}

const money = (m: number, c: string, lang: string) => formatMoney(m, c as Currency, (lang === 'ru' || lang === 'en' ? lang : 'uz') as 'uz' | 'ru' | 'en');

// ───────────────────────────── Splitting ─────────────────────────────

/** Splits amount over people: equal, by shares (units) or exact amounts. Remainders go one tiyin at a time, so the sum is always exact. */
export function computeShares(amount: number, mode: 'equal' | 'shares' | 'exact', items: { memberId: number; units?: number; amount?: number }[]) {
  if (!items.length) throw bad('invalid', { field: 'shares' });
  if (mode === 'exact') {
    const sum = items.reduce((s, x) => s + (x.amount ?? 0), 0);
    if (items.some((x) => !Number.isInteger(x.amount) || (x.amount ?? -1) < 0) || sum !== amount) throw bad('shares_sum', { sum, amount });
    return items.map((x) => ({ memberId: x.memberId, shareMinor: x.amount!, units: 1 }));
  }
  const units = items.map((x) => (mode === 'equal' ? 1 : (x.units ?? 1)));
  if (units.some((u) => !Number.isInteger(u) || u < 0 || u > 100)) throw bad('invalid', { field: 'units' });
  const total = units.reduce((a, b) => a + b, 0);
  if (total <= 0) throw bad('invalid', { field: 'units' });
  const raw = units.map((u) => (amount * u) / total);
  const base = raw.map(Math.floor);
  let rest = amount - base.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (const o of order) {
    if (rest <= 0) break;
    if (units[o.i] > 0) {
      base[o.i]++;
      rest--;
    }
  }
  return items.map((x, i) => ({ memberId: x.memberId, shareMinor: base[i], units: units[i] }));
}

/** Net per member: positive = others owe them. */
export function netBalances(expenses: { paidBy: number; amountMinor: number; shares: { memberId: number; shareMinor: number }[] }[], settles: { fromMember: number; toMember: number; amountMinor: number }[]) {
  const net = new Map<number, number>();
  const add = (id: number, n: number) => net.set(id, (net.get(id) ?? 0) + n);
  for (const e of expenses) {
    add(e.paidBy, e.amountMinor);
    for (const s of e.shares) add(s.memberId, -s.shareMinor);
  }
  for (const s of settles) {
    add(s.fromMember, s.amountMinor);
    add(s.toMember, -s.amountMinor);
  }
  return net;
}

/** The fewest payments that make everyone even (largest debtor pays largest creditor). */
export function simplify(net: Map<number, number>) {
  const debt = [...net].filter(([, n]) => n < 0).map(([id, n]) => ({ id, n: -n }));
  const cred = [...net].filter(([, n]) => n > 0).map(([id, n]) => ({ id, n }));
  const out: { from: number; to: number; amountMinor: number }[] = [];
  while (debt.length && cred.length) {
    debt.sort((a, b) => b.n - a.n || a.id - b.id);
    cred.sort((a, b) => b.n - a.n || a.id - b.id);
    const d = debt[0];
    const c = cred[0];
    const x = Math.min(d.n, c.n);
    out.push({ from: d.id, to: c.id, amountMinor: x });
    d.n -= x;
    c.n -= x;
    if (!d.n) debt.shift();
    if (!c.n) cred.shift();
  }
  return out;
}

export async function loadLedger(circleId: number, eventId?: number | null) {
  const { db } = await getDb();
  const ec = [eq(S.splitExpenses.circleId, circleId), isNull(S.splitExpenses.deletedAt)];
  const sc = [eq(S.settlements.circleId, circleId), isNull(S.settlements.deletedAt)];
  if (eventId) {
    ec.push(eq(S.splitExpenses.eventId, eventId));
    sc.push(eq(S.settlements.eventId, eventId));
  }
  const exps = await db.select().from(S.splitExpenses).where(and(...ec)).orderBy(desc(S.splitExpenses.occurredAt), desc(S.splitExpenses.id));
  const shares = exps.length ? await db.select().from(S.splitShares).where(inArray(S.splitShares.expenseId, exps.map((e) => e.id))) : [];
  const byExp = new Map<number, typeof shares>();
  for (const s of shares) byExp.set(s.expenseId, [...(byExp.get(s.expenseId) ?? []), s]);
  const settles = await db.select().from(S.settlements).where(and(...sc)).orderBy(desc(S.settlements.createdAt));
  return { expenses: exps.map((e) => ({ ...e, shares: byExp.get(e.id) ?? [] })), settles };
}

/** The group page: members, bills, balances, the fewest payments to settle, events, gaps, challenges. */
export async function friendsOverview(auth: Auth, circleId: number) {
  const { circle, me } = await friendsAccess(auth.userId, circleId);
  const { db } = await getDb();
  const allMembers = await db.select().from(S.circleMembers).where(eq(S.circleMembers.circleId, circle.id)).orderBy(S.circleMembers.id);
  const { expenses, settles } = await loadLedger(circle.id);
  const net = netBalances(expenses, settles);
  const feats = featuresOf(circle);
  const badges = await badgeLevels(allMembers);
  const events = feats.trips ? await db.select().from(S.circleEvents).where(eq(S.circleEvents.circleId, circle.id)).orderBy(desc(S.circleEvents.id)) : [];
  const eventTotals = new Map<number, number>();
  for (const e of expenses) if (e.eventId) eventTotals.set(e.eventId, (eventTotals.get(e.eventId) ?? 0) + e.amountMinor);
  return {
    circle,
    me,
    rights: rightsOf(circle, me),
    features: feats,
    vote: voteOf(circle) ? { ...voteOf(circle)!, need: voters(allMembers) } : null,
    members: allMembers.map((m) => ({ ...m, net: net.get(m.id) ?? 0, badge: badges.get(m.id) ?? 0 })),
    expenses: expenses.slice(0, 100),
    settlements: settles.slice(0, 50),
    suggested: simplify(net),
    events: events.map((e) => ({ ...e, totalMinor: eventTotals.get(e.id) ?? 0 })),
    gaps: feats.gap ? await listGaps(circle) : [],
    challenges: feats.challenges ? await listChallenges(circle) : [],
  };
}

function readSplit(body: Record<string, unknown>) {
  const amountMinor = v.reqAmount(body.amountMinor);
  const mode = v.oneOf(body.mode ?? 'equal', ['equal', 'shares', 'exact'] as const, 'mode');
  if (!Array.isArray(body.shares) || !body.shares.length || body.shares.length > 50) throw bad('invalid', { field: 'shares' });
  const items = body.shares.map((x) => {
    const o = (x ?? {}) as Record<string, unknown>;
    return { memberId: v.id(o.memberId, 'memberId'), units: o.units === undefined ? undefined : v.reqInt(o.units, 'units', { min: 0, max: 100 }), amount: o.amount === undefined ? undefined : v.reqInt(o.amount, 'amount', { min: 0, max: 1e14 }) };
  });
  if (new Set(items.map((i) => i.memberId)).size !== items.length) throw bad('invalid', { field: 'shares' });
  return { amountMinor, mode, items };
}

/** "qurbani": sheep / cow / camel — only with Islamic finance on; the shares are checked against the animal. */
function readQurbani(circle: CircleRow, raw: unknown): Qurbani | null {
  if (raw === undefined || raw === null || raw === '') return null;
  needFeature(circle, 'islamic');
  return v.oneOf(raw, Object.keys(QURBANI_SHARES) as Qurbani[], 'qurbani');
}

async function checkEvent(circleId: number, raw: unknown) {
  if (raw === undefined || raw === null) return null;
  const { db } = await getDb();
  const [e] = await db.select().from(S.circleEvents).where(and(eq(S.circleEvents.id, v.id(raw, 'eventId')), eq(S.circleEvents.circleId, circleId))).limit(1);
  if (!e) throw bad('invalid', { field: 'eventId' });
  if (e.closedAt) throw new HttpError(409, 'event_closed');
  return e.id;
}

/** "I paid it, take it from my account" — the payer's own Puldon gets the whole amount as an expense. */
async function payerMirror(auth: Auth, circle: CircleRow, payer: MemberRow, body: Record<string, unknown>, amountMinor: number, note: string, occurredAt: Date) {
  if (body.accountId === undefined || body.accountId === null) return null;
  if (payer.userId !== auth.userId) throw new HttpError(403, 'not_yours');
  const acc = await ownAccount(auth.userId, v.id(body.accountId, 'accountId'));
  if (acc.currency !== circle.currency) throw new HttpError(409, 'currency_mismatch', { currency: circle.currency });
  const op = await createOperation(auth.userId, { type: 'expense', amountMinor, accountId: acc.id, categoryId: body.categoryId ?? null, note: `👥 ${circle.name}: ${note}`.slice(0, 200), occurredAt: occurredAt.toISOString() }, { auth });
  return op.id;
}

export async function addSplit(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle, me } = await friendsAccess(auth.userId, circleId);
  need(circle, me, 'add_bills');
  const { amountMinor, mode, items } = readSplit(body);
  const note = v.reqStr(body.note, 'note', 100);
  const payer = await memberOf(circle.id, v.id(body.paidBy, 'paidBy'));
  for (const i of items) await memberOf(circle.id, i.memberId);
  const qurbani = readQurbani(circle, body.qurbani);
  if (qurbani) checkQurbani(qurbani, mode, items);
  const shares = computeShares(amountMinor, mode, items);
  const eventId = await checkEvent(circle.id, body.eventId);
  const occurredAt = body.occurredAt !== undefined ? v.isoDate(body.occurredAt, 'occurredAt') : new Date();
  const personalOpId = await payerMirror(auth, circle, payer, body, amountMinor, note, occurredAt);
  const { db } = await getDb();
  const exp = await db.transaction(async (tx) => {
    const d = tx as unknown as DB;
    const [e] = await d.insert(S.splitExpenses).values({ circleId: circle.id, eventId, paidBy: payer.id, amountMinor, note, mode, occurredAt, createdBy: auth.userId, personalOpId, qurbani }).returning();
    await d.insert(S.splitShares).values(shares.map((s) => ({ expenseId: e.id, memberId: s.memberId, shareMinor: s.shareMinor, units: s.units })));
    return e;
  });
  const members = await activeMembers(circle.id);
  const names = nameMap(members);
  const shareOf = new Map(shares.map((s) => [s.memberId, s.shareMinor]));
  await notifyCircle(circle, [auth.userId], 'split_added', (m) => {
    const share = shareOf.get(m.id);
    if (share === undefined && m.id !== payer.id) return null; // only the people it concerns
    return (lang: string) => ({ group: esc(circle.name), who: esc(names.get(payer.id) ?? ''), note: esc(note), amount: money(amountMinor, circle.currency, lang), share: money(share ?? 0, circle.currency, lang) });
  });
  return { ...exp, shares };
}

export async function updateSplit(auth: Auth, circleId: number, expenseId: number, body: Record<string, unknown>) {
  const { circle, me } = await friendsAccess(auth.userId, circleId);
  const { db } = await getDb();
  const [e] = await db.select().from(S.splitExpenses).where(and(eq(S.splitExpenses.id, expenseId), eq(S.splitExpenses.circleId, circle.id), isNull(S.splitExpenses.deletedAt))).limit(1);
  if (!e) throw notFound();
  if (e.createdBy !== auth.userId) need(circle, me, 'edit_others');
  const { amountMinor, mode, items } = readSplit(body);
  for (const i of items) await memberOf(circle.id, i.memberId, { includeLeft: true });
  const payer = await memberOf(circle.id, v.id(body.paidBy ?? e.paidBy, 'paidBy'), { includeLeft: true });
  const qurbani = body.qurbani !== undefined ? readQurbani(circle, body.qurbani) : (e.qurbani as Qurbani | null);
  if (qurbani) checkQurbani(qurbani, mode, items);
  const shares = computeShares(amountMinor, mode, items);
  const note = body.note !== undefined ? v.reqStr(body.note, 'note', 100) : e.note;
  const eventId = body.eventId !== undefined ? await checkEvent(circle.id, body.eventId) : e.eventId;
  const occurredAt = body.occurredAt !== undefined ? v.isoDate(body.occurredAt, 'occurredAt') : e.occurredAt;
  // Keep the payer's own expense in step (only they can change it).
  if (e.personalOpId && e.createdBy === auth.userId) {
    try {
      await updateOperation(auth, e.personalOpId, { amountMinor, note: `👥 ${circle.name}: ${note}`.slice(0, 200), occurredAt: occurredAt.toISOString() });
    } catch {
      /* the personal expense was deleted by its owner — the bill stays */
    }
  }
  const updated = await db.transaction(async (tx) => {
    const d = tx as unknown as DB;
    const [r] = await d.update(S.splitExpenses).set({ amountMinor, mode, note, eventId, occurredAt, paidBy: payer.id, qurbani }).where(eq(S.splitExpenses.id, e.id)).returning();
    await d.delete(S.splitShares).where(eq(S.splitShares.expenseId, e.id));
    await d.insert(S.splitShares).values(shares.map((s) => ({ expenseId: e.id, memberId: s.memberId, shareMinor: s.shareMinor, units: s.units })));
    return r;
  });
  return { ...updated, shares };
}

export async function deleteSplit(auth: Auth, circleId: number, expenseId: number) {
  const { circle, me } = await friendsAccess(auth.userId, circleId);
  const { db } = await getDb();
  const [e] = await db.select().from(S.splitExpenses).where(and(eq(S.splitExpenses.id, expenseId), eq(S.splitExpenses.circleId, circle.id), isNull(S.splitExpenses.deletedAt))).limit(1);
  if (!e) throw notFound();
  if (e.createdBy !== auth.userId) need(circle, me, 'edit_others');
  await db.update(S.splitExpenses).set({ deletedAt: new Date() }).where(eq(S.splitExpenses.id, e.id));
  if (e.personalOpId && e.createdBy === auth.userId) {
    try {
      await deleteOperation(auth, (await ownOperation(auth.userId, e.personalOpId)).id);
    } catch {
      /* already gone */
    }
  }
  return { deleted: true };
}

// ───────────────────────────── Settling up ─────────────────────────────

export async function addSettlement(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle, me } = await friendsAccess(auth.userId, circleId);
  need(circle, me, 'add_bills');
  const from = await memberOf(circle.id, v.id(body.fromMember, 'fromMember'), { includeLeft: true });
  const to = await memberOf(circle.id, v.id(body.toMember, 'toMember'), { includeLeft: true });
  if (from.id === to.id) throw bad('same_member');
  const amountMinor = v.reqAmount(body.amountMinor);
  const note = v.str(body.note, 'note', { max: 100, optional: true });
  const eventId = body.eventId !== undefined && body.eventId !== null ? v.id(body.eventId, 'eventId') : null;
  // My own Puldon: paying back = expense, being paid back = income ("Refund").
  let personalOpId: number | null = null;
  if (body.accountId !== undefined && body.accountId !== null) {
    if (me.id !== from.id && me.id !== to.id) throw new HttpError(403, 'not_yours');
    const acc = await ownAccount(auth.userId, v.id(body.accountId, 'accountId'));
    if (acc.currency !== circle.currency) throw new HttpError(409, 'currency_mismatch', { currency: circle.currency });
    const { db } = await getDb();
    const paying = me.id === from.id;
    const [cat] = await db
      .select()
      .from(S.categories)
      .where(and(eq(S.categories.userId, auth.userId), eq(S.categories.key, paying ? 'other_expense' : 'refund')))
      .limit(1);
    const op = await createOperation(
      auth.userId,
      { type: paying ? 'expense' : 'income', amountMinor, accountId: acc.id, categoryId: cat?.id ?? null, note: `🤝 ${circle.name}: ${paying ? to.name : from.name}`.slice(0, 200) },
      { auth },
    );
    personalOpId = op.id;
  }
  const { db } = await getDb();
  const [s] = await db.insert(S.settlements).values({ circleId: circle.id, eventId, fromMember: from.id, toMember: to.id, amountMinor, note, createdBy: auth.userId, personalOpId }).returning();
  for (const m of [from, to]) {
    if (m.userId && m.userId !== auth.userId) await notifyUser(m.userId, 'settle_added', (lang) => ({ group: esc(circle.name), from: esc(from.name), to: esc(to.name), amount: money(amountMinor, circle.currency, lang) }), circle.id);
  }
  return s;
}

export async function deleteSettlement(auth: Auth, circleId: number, id: number) {
  const { circle, me } = await friendsAccess(auth.userId, circleId);
  const { db } = await getDb();
  const [s] = await db.select().from(S.settlements).where(and(eq(S.settlements.id, id), eq(S.settlements.circleId, circle.id), isNull(S.settlements.deletedAt))).limit(1);
  if (!s) throw notFound();
  if (s.createdBy !== auth.userId) need(circle, me, 'edit_others');
  await db.update(S.settlements).set({ deletedAt: new Date() }).where(eq(S.settlements.id, s.id));
  if (s.personalOpId && s.createdBy === auth.userId) {
    try {
      await deleteOperation(auth, (await ownOperation(auth.userId, s.personalOpId)).id);
    } catch {
      /* already gone */
    }
  }
  return { deleted: true };
}

// ───────────────────────────── Trips and events ─────────────────────────────

export async function addEvent(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle, me } = await friendsAccess(auth.userId, circleId);
  need(circle, me, 'manage_trips');
  const name = v.reqStr(body.name, 'name', 40);
  const startsOn = v.dayKeyValue(body.startsOn ?? dayKey(new Date()), 'startsOn') as string;
  const endsOn = v.dayKeyValue(body.endsOn, 'endsOn', true);
  if (endsOn && endsOn < startsOn) throw bad('invalid', { field: 'endsOn' });
  const { db } = await getDb();
  const [e] = await db.insert(S.circleEvents).values({ circleId: circle.id, name, startsOn, endsOn, createdBy: auth.userId }).returning();
  return e;
}

/** One event's own "who owes whom" (its bills and its settle-ups only). */
export async function eventSummary(auth: Auth, circleId: number, eventId: number) {
  const { circle } = await friendsAccess(auth.userId, circleId);
  needFeature(circle, 'trips');
  const { db } = await getDb();
  const [e] = await db.select().from(S.circleEvents).where(and(eq(S.circleEvents.id, eventId), eq(S.circleEvents.circleId, circle.id))).limit(1);
  if (!e) throw notFound();
  const { expenses, settles } = await loadLedger(circle.id, e.id);
  const net = netBalances(expenses, settles);
  const spentBy = new Map<number, number>();
  for (const x of expenses) for (const s of x.shares) spentBy.set(s.memberId, (spentBy.get(s.memberId) ?? 0) + s.shareMinor);
  return {
    event: e,
    totalMinor: expenses.reduce((s, x) => s + x.amountMinor, 0),
    perMember: [...spentBy].map(([memberId, shareMinor]) => ({ memberId, shareMinor })),
    net: [...net].map(([memberId, n]) => ({ memberId, net: n })),
    suggested: simplify(net),
    expenses,
  };
}

export async function closeEvent(auth: Auth, circleId: number, eventId: number, reopen = false) {
  const { circle, me } = await friendsAccess(auth.userId, circleId);
  need(circle, me, 'manage_trips');
  const sum = await eventSummary(auth, circle.id, eventId);
  const { db } = await getDb();
  await db.update(S.circleEvents).set({ closedAt: reopen ? null : new Date() }).where(eq(S.circleEvents.id, eventId));
  if (!reopen) {
    const names = nameMap(await db.select().from(S.circleMembers).where(eq(S.circleMembers.circleId, circle.id)));
    const lines = (lang: string) => sum.suggested.map((p) => `• ${esc(names.get(p.from) ?? '')} → ${esc(names.get(p.to) ?? '')}: ${money(p.amountMinor, circle.currency, lang)}`).join('\n') || '✓';
    await notifyCircle(circle, [], 'event_closed', () => (lang: string) => ({ event: esc(sum.event.name), total: money(sum.totalMinor, circle.currency, lang), lines: lines(lang) }));
  }
  return { closed: !reopen };
}

// ───────────────────────────── Gap (rotating savings) ─────────────────────────────

type GapRow = typeof S.gaps.$inferSelect;

/** Month of round r (start month + r) and its due day. */
export function gapRoundDate(g: Pick<GapRow, 'startMonth' | 'dayOfMonth'>, round: number) {
  const [y, m] = g.startMonth.split('-').map(Number);
  const total = y * 12 + (m - 1) + round;
  return monthDay(Math.floor(total / 12), (total % 12) + 1, g.dayOfMonth);
}

/** Which round is "now": the first round whose due date is today or later (−1 = all done). */
export function gapCurrentRound(g: Pick<GapRow, 'startMonth' | 'dayOfMonth' | 'order'>, today = dayKey(new Date())) {
  const n = (g.order as number[]).length;
  for (let r = 0; r < n; r++) if (gapRoundDate(g as GapRow, r) >= today) return r;
  return -1;
}

export async function listGaps(circle: CircleRow) {
  const { db } = await getDb();
  const list = await db.select().from(S.gaps).where(eq(S.gaps.circleId, circle.id)).orderBy(desc(S.gaps.id));
  const out = [];
  for (const g of list) {
    const pays = await db.select().from(S.gapPayments).where(eq(S.gapPayments.gapId, g.id));
    const order = g.order as number[];
    out.push({
      ...g,
      currentRound: g.stoppedAt ? -1 : gapCurrentRound(g),
      potMinor: g.amountMinor * order.length,
      rounds: order.map((recipient, round) => ({
        round,
        dueDate: gapRoundDate(g, round),
        recipient,
        paid: pays.filter((p) => p.round === round).map((p) => p.memberId),
      })),
    });
  }
  return out;
}

export async function addGap(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle, me } = await friendsAccess(auth.userId, circleId);
  need(circle, me, 'manage_gap');
  const name = v.reqStr(body.name, 'name', 40);
  const amountMinor = v.reqAmount(body.amountMinor);
  const dayOfMonth = v.reqInt(body.dayOfMonth, 'dayOfMonth', { min: 1, max: 28 });
  const startMonth = typeof body.startMonth === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(body.startMonth) ? body.startMonth : null;
  if (!startMonth) throw bad('invalid', { field: 'startMonth' });
  if (!Array.isArray(body.order) || body.order.length < 2 || body.order.length > 20) throw bad('invalid', { field: 'order' });
  const order = body.order.map((x) => v.id(x, 'order'));
  if (new Set(order).size !== order.length) throw bad('invalid', { field: 'order' });
  for (const id of order) await memberOf(circle.id, id);
  const { db } = await getDb();
  const [g] = await db.insert(S.gaps).values({ circleId: circle.id, name, amountMinor, dayOfMonth, startMonth, order, createdBy: auth.userId }).returning();
  const names = nameMap(await activeMembers(circle.id));
  await notifyCircle(circle, [auth.userId], 'gap_created', (m) =>
    order.includes(m.id) ? (lang: string) => ({ gap: esc(name), group: esc(circle.name), amount: money(amountMinor, circle.currency, lang), turn: order.indexOf(m.id) + 1, date: gapRoundDate(g, order.indexOf(m.id)), first: esc(names.get(order[0]) ?? '') }) : null,
  );
  return g;
}

async function gapFor(auth: Auth, circleId: number, gapId: number) {
  const { circle, me } = await friendsAccess(auth.userId, circleId);
  const { db } = await getDb();
  const [g] = await db.select().from(S.gaps).where(and(eq(S.gaps.id, gapId), eq(S.gaps.circleId, circle.id))).limit(1);
  if (!g) throw notFound();
  return { circle, me, g };
}

/** Mark a payment for a round (the payer, the person receiving, or anyone in the group can tick it). */
export async function markGap(auth: Auth, circleId: number, gapId: number, body: Record<string, unknown>, paid: boolean) {
  const { circle, me, g } = await gapFor(auth, circleId, gapId);
  needFeature(circle, 'gap');
  const order = g.order as number[];
  const round = v.reqInt(body.round, 'round', { min: 0, max: order.length - 1 });
  const memberId = body.memberId === undefined ? me.id : v.id(body.memberId, 'memberId');
  if (!order.includes(memberId)) throw bad('invalid', { field: 'memberId' });
  if (order[round] === memberId) throw bad('gap_own_round'); // the person receiving doesn't pay themselves
  const { db } = await getDb();
  if (paid) await db.insert(S.gapPayments).values({ gapId: g.id, round, memberId, markedBy: me.id }).onConflictDoNothing();
  else await db.delete(S.gapPayments).where(and(eq(S.gapPayments.gapId, g.id), eq(S.gapPayments.round, round), eq(S.gapPayments.memberId, memberId)));
  if (paid) {
    const rec = await memberOf(circle.id, order[round], { includeLeft: true });
    if (rec.userId && rec.userId !== auth.userId) {
      const payer = await memberOf(circle.id, memberId, { includeLeft: true });
      await notifyUser(rec.userId, 'gap_paid', (lang) => ({ gap: esc(g.name), who: esc(payer.name), amount: money(g.amountMinor, circle.currency, lang) }), circle.id);
    }
  }
  return { ok: true };
}

export async function stopGap(auth: Auth, circleId: number, gapId: number) {
  const { circle, me, g } = await gapFor(auth, circleId, gapId);
  needFeature(circle, 'gap');
  if (g.createdBy !== auth.userId) need(circle, me, 'manage_gap');
  const { db } = await getDb();
  await db.update(S.gaps).set({ stoppedAt: new Date() }).where(eq(S.gaps.id, g.id));
  return { stopped: true };
}

/** Tick job: the day before and on the due day, people who haven't paid get a reminder with "I paid"; the receiver gets a heads-up. Once per person per day. */
export async function gapReminders(now = new Date()) {
  const { db } = await getDb();
  const today = dayKey(now);
  const tomorrow = dayKey(addDays(startOfDay(now), 1));
  let sent = 0;
  for (const g of await db.select().from(S.gaps).where(isNull(S.gaps.stoppedAt))) {
    const r = gapCurrentRound(g, today);
    if (r < 0) continue;
    const due = gapRoundDate(g, r);
    if (due !== today && due !== tomorrow) continue;
    const [circle] = await db.select().from(S.circles).where(eq(S.circles.id, g.circleId)).limit(1);
    if (!circle) continue;
    const order = g.order as number[];
    const paid = new Set((await db.select().from(S.gapPayments).where(and(eq(S.gapPayments.gapId, g.id), eq(S.gapPayments.round, r)))).map((p) => p.memberId));
    const members = await db.select().from(S.circleMembers).where(eq(S.circleMembers.circleId, circle.id));
    const names = nameMap(members);
    for (const m of members) {
      if (!m.userId || m.leftAt || !order.includes(m.id)) continue;
      const receiving = order[r] === m.id;
      if (!receiving && paid.has(m.id)) continue;
      if (!(await claim(`gap:${g.id}:${r}:${m.id}:${today}`))) continue;
      const [u] = await db.select().from(S.users).where(eq(S.users.id, m.userId)).limit(1);
      if (!u || !u.botStarted || !u.notifyGroups) continue;
      if (!(await (await import('./features')).allowed(u, 'together'))) continue;
      const amount = money(receiving ? g.amountMinor * (order.length - 1) : g.amountMinor, circle.currency, u.lang);
      const text = receiving ? msg(u.lang, 'gap_receive', { gap: esc(g.name), amount, date: due, paid: paid.size, total: order.length - 1 }) : msg(u.lang, 'gap_due', { gap: esc(g.name), group: esc(circle.name), amount, to: esc(names.get(order[r]) ?? ''), date: due });
      const keyboard = receiving ? await openAppKeyboard(u.lang, `g_${circle.id}`) : { inline_keyboard: [[{ text: msg(u.lang, 'gap_paid_btn'), callback_data: `gp:${g.id}:${r}` }]] };
      if (await sendSafe(u.telegramId, text, { reply_markup: keyboard })) sent++;
    }
  }
  return sent;
}

// ───────────────────────────── Challenges ─────────────────────────────

async function listChallenges(circle: CircleRow) {
  const { db } = await getDb();
  const list = await db.select().from(S.challenges).where(eq(S.challenges.circleId, circle.id)).orderBy(desc(S.challenges.id)).limit(10);
  const out = [];
  for (const c of list) out.push({ ...c, board: await challengeBoard(c) });
  return out;
}

/** Scores from each participant's own records. Only days / percent are shown — never amounts. */
async function challengeBoard(c: typeof S.challenges.$inferSelect) {
  const { db } = await getDb();
  const parts = await db
    .select({ cm: S.challengeMembers, m: S.circleMembers })
    .from(S.challengeMembers)
    .innerJoin(S.circleMembers, eq(S.circleMembers.id, S.challengeMembers.memberId))
    .where(eq(S.challengeMembers.challengeId, c.id));
  const today = dayKey(new Date());
  const lastDay = c.endsOn < today ? c.endsOn : today;
  const from = dayKeyToDate(c.startsOn);
  const to = addDays(dayKeyToDate(lastDay), 1);
  const days = c.startsOn > today ? 0 : Math.round((to.getTime() - from.getTime()) / 86400000);
  const board = [];
  for (const p of parts) {
    if (!p.m.userId) continue;
    const [u] = await db.select().from(S.users).where(eq(S.users.id, p.m.userId)).limit(1);
    if (!u || days <= 0) {
      board.push({ memberId: p.m.id, score: 0, days });
      continue;
    }
    const { ops } = await operationsInMain(u.id, u.mainCurrency as Currency, from, to);
    if (c.kind === 'no_spend') {
      const spentDays = new Set(ops.filter((o) => o.type === 'expense').map((o) => dayKey(o.occurredAt)));
      board.push({ memberId: p.m.id, score: days - spentDays.size, days });
    } else {
      const inc = ops.filter((o) => o.type === 'income').reduce((s, o) => s + o.main, 0);
      const exp = ops.filter((o) => o.type === 'expense').reduce((s, o) => s + o.main, 0);
      board.push({ memberId: p.m.id, score: inc > 0 ? Math.max(-100, Math.round(((inc - exp) / inc) * 100)) : 0, days });
    }
  }
  return board.sort((a, b) => b.score - a.score);
}

export async function addChallenge(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle, me } = await friendsAccess(auth.userId, circleId);
  need(circle, me, 'manage_challenges');
  const kind = v.oneOf(body.kind, ['no_spend', 'save'] as const, 'kind');
  const startsOn = v.dayKeyValue(body.startsOn ?? dayKey(new Date()), 'startsOn') as string;
  const endsOn = v.dayKeyValue(body.endsOn, 'endsOn') as string;
  const len = (dayKeyToDate(endsOn).getTime() - dayKeyToDate(startsOn).getTime()) / 86400000;
  if (len < 0 || len > 92) throw bad('invalid', { field: 'endsOn' });
  const { db } = await getDb();
  const [c] = await db.insert(S.challenges).values({ circleId: circle.id, kind, startsOn, endsOn, createdBy: auth.userId }).returning();
  await db.insert(S.challengeMembers).values({ challengeId: c.id, memberId: me.id }).onConflictDoNothing();
  await notifyCircle(circle, [auth.userId], 'challenge_new', () => (lang: string) => ({ group: esc(circle.name), name: msg(lang, kind === 'no_spend' ? 'ch_no_spend' : 'ch_save'), from: startsOn, to: endsOn }));
  return c;
}

/** Join or leave a challenge (only Puldon members: the score comes from their own records, with their consent). */
export async function joinChallenge(auth: Auth, circleId: number, challengeId: number, join: boolean) {
  const { circle, me } = await friendsAccess(auth.userId, circleId);
  needFeature(circle, 'challenges');
  const { db } = await getDb();
  const [c] = await db.select().from(S.challenges).where(and(eq(S.challenges.id, challengeId), eq(S.challenges.circleId, circle.id))).limit(1);
  if (!c) throw notFound();
  if (join) await db.insert(S.challengeMembers).values({ challengeId: c.id, memberId: me.id }).onConflictDoNothing();
  else await db.delete(S.challengeMembers).where(and(eq(S.challengeMembers.challengeId, c.id), eq(S.challengeMembers.memberId, me.id)));
  return { joined: join };
}

/** For Home and Plan: "in groups you are owed X / you owe Y", per group. */
export async function myGroupBalances(userId: number) {
  const { db } = await getDb();
  const mine = await db
    .select({ c: S.circles, me: S.circleMembers })
    .from(S.circleMembers)
    .innerJoin(S.circles, eq(S.circles.id, S.circleMembers.circleId))
    .where(and(eq(S.circleMembers.userId, userId), isNull(S.circleMembers.leftAt), eq(S.circles.kind, 'friends')));
  const out = [];
  for (const r of mine) {
    const { expenses, settles } = await loadLedger(r.c.id);
    out.push({ circleId: r.c.id, name: r.c.name, currency: r.c.currency, net: netBalances(expenses, settles).get(r.me.id) ?? 0 });
  }
  return out;
}
