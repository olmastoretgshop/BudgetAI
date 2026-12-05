import { and, desc, eq, gte, inArray, isNull, sql } from 'drizzle-orm';
import { getDb, type DB } from '@/db';
import * as S from '@/db/schema';
import { featuresOf } from '@/lib/circlePerms';
import { daysBetween, HIJRI_EVENTS, toHijri } from '@/lib/hijri';
import { GIVING_KEYS } from '@/lib/islamic';
import { formatMoney, type Currency } from '@/lib/money';
import { dayKey } from '@/lib/dates';
import { claim } from './store';
import type { Auth } from './auth';
import { access, activeMembers, memberOf, need, needFeature, notifyCircle, notifyUser, rightsOf, type CircleRow } from './circles';
import { lastHijriDate, upcoming } from './islamic';
import { HttpError, notFound } from './router';
import { esc } from './telegram';
import * as v from './validate';

/**
 * Islamic finance in groups (the group's "islamic" feature, off until the owner switches it on):
 * - both kinds: the Hijri date and the coming Ramadan / Eid days, and a shared sadaqa / ehson fund —
 *   members put money in, people with the "manage_fund" right record what was given out (never below zero);
 * - family: zakat al-fitr for the whole household (people × the amount per person), what the family paid
 *   since Ramadan began, and the family's giving this Hijri year (family operations in the giving categories);
 * - friends: qurbani bought together — a bill tagged sheep / cow / camel, shares checked (sheep 1, cow / camel up to 7).
 * Zakat itself stays personal: it depends on each person's own wealth, so it is only in their own Islamic section.
 */

export type GroupIslamic = { fitrPerPersonMinor: number | null; fitrPeople: number | null; fundGoalMinor: number | null; fundName: string | null };
const DEFAULT: GroupIslamic = { fitrPerPersonMinor: null, fitrPeople: null, fundGoalMinor: null, fundName: null };

export const groupIslamicOf = (c: Pick<CircleRow, 'islamic'>): GroupIslamic => ({ ...DEFAULT, ...((c.islamic ?? {}) as Partial<GroupIslamic>) });

/** Qurbani: how many shares one animal can carry (Hanafi: sheep / goat 1, cow / camel 7). */
export const QURBANI_SHARES = { sheep: 1, cow: 7, camel: 7 } as const;
export type Qurbani = keyof typeof QURBANI_SHARES;

/** Checks a qurbani bill: equal or by shares (one person may take several shares), never more shares than the animal has. */
export function checkQurbani(kind: Qurbani, mode: string, items: { units?: number }[]) {
  if (mode === 'exact') throw new HttpError(400, 'qurbani_mode');
  const shares = mode === 'shares' ? items.reduce((t, i) => t + (i.units ?? 1), 0) : items.length;
  const max = QURBANI_SHARES[kind];
  if (shares < 1 || shares > max) throw new HttpError(400, 'qurbani_shares', { max, shares });
}

async function fundBalance(circleId: number) {
  const { db } = await getDb();
  const [r] = await db
    .select({ inn: sql<string>`coalesce(sum(case when kind = 'in' then amount_minor else 0 end), 0)`, out: sql<string>`coalesce(sum(case when kind = 'out' then amount_minor else 0 end), 0)` })
    .from(S.circleFund)
    .where(eq(S.circleFund.circleId, circleId));
  const inn = Number(r?.inn ?? 0);
  const out = Number(r?.out ?? 0);
  return { in: inn, out, balance: inn - out };
}

const money = (m: number, c: string, lang: string) => formatMoney(m, c as Currency, (lang === 'ru' || lang === 'en' ? lang : 'uz') as 'uz' | 'ru' | 'en');

/** Since this year's Ramadan began (within 60 days), else null. */
function ramadanStart(now: Date) {
  const r = lastHijriDate(HIJRI_EVENTS.ramadan.month, HIJRI_EVENTS.ramadan.day, now);
  return r && daysBetween(r, now) <= 60 ? r : null;
}

export async function groupIslamic(auth: Auth, circleId: number, now = new Date()) {
  const { circle, me } = await access(auth.userId, circleId);
  needFeature(circle, 'islamic');
  const { db } = await getDb();
  const settings = groupIslamicOf(circle);
  const members = await activeMembers(circle.id);
  const yearStart = lastHijriDate(1, 1, now) ?? new Date(now.getTime() - 354 * 86400000);

  // The fund: balance, the last entries, who put in how much this Hijri year.
  const fund = await fundBalance(circle.id);
  const entries = await db.select().from(S.circleFund).where(eq(S.circleFund.circleId, circle.id)).orderBy(desc(S.circleFund.id)).limit(50);
  const yearRows = await db
    .select({ memberId: S.circleFund.memberId, total: sql<string>`sum(amount_minor)` })
    .from(S.circleFund)
    .where(and(eq(S.circleFund.circleId, circle.id), eq(S.circleFund.kind, 'in'), gte(S.circleFund.createdAt, yearStart)))
    .groupBy(S.circleFund.memberId);
  const givers = yearRows.map((r) => ({ memberId: r.memberId, amountMinor: Number(r.total) })).sort((a, b) => b.amountMinor - a.amountMinor);

  const base = {
    currency: circle.currency as Currency,
    settings,
    rights: rightsOf(circle, me),
    hijri: toHijri(now),
    upcoming: upcoming(now),
    yearStart: dayKey(yearStart),
    fund: { ...fund, goalMinor: settings.fundGoalMinor, name: settings.fundName, entries, givers },
  };

  if (circle.kind === 'friends') {
    const q = await db
      .select()
      .from(S.splitExpenses)
      .where(and(eq(S.splitExpenses.circleId, circle.id), isNull(S.splitExpenses.deletedAt), sql`${S.splitExpenses.qurbani} is not null`))
      .orderBy(desc(S.splitExpenses.occurredAt))
      .limit(20);
    const shares = q.length ? await db.select().from(S.splitShares).where(inArray(S.splitShares.expenseId, q.map((e) => e.id))) : [];
    return {
      ...base,
      kind: 'friends' as const,
      qurbani: q.map((e) => {
        const sh = shares.filter((s) => s.expenseId === e.id);
        return { id: e.id, animal: e.qurbani as Qurbani, note: e.note, amountMinor: e.amountMinor, occurredAt: e.occurredAt, shares: sh.reduce((t, s) => t + (e.mode === 'shares' ? (s.units ?? 1) : 1), 0), people: sh.map((s) => s.memberId) };
      }),
    };
  }

  // Family: fitr for everyone in the household, and the family's own giving (adults only see money).
  const adult = me.role === 'adult';
  const people = settings.fitrPeople ?? members.length;
  const since = ramadanStart(now);
  let fitrPaid = 0;
  const giving: Record<string, number> = {};
  if (adult) {
    const ops = await db
      .select({ key: S.familyOps.categoryKey, amount: S.familyOps.amountMinor, at: S.familyOps.occurredAt })
      .from(S.familyOps)
      .where(and(eq(S.familyOps.circleId, circle.id), isNull(S.familyOps.deletedAt), eq(S.familyOps.type, 'expense'), inArray(S.familyOps.categoryKey, [...GIVING_KEYS]), gte(S.familyOps.occurredAt, yearStart)));
    for (const o of ops) {
      giving[o.key!] = (giving[o.key!] ?? 0) + o.amount;
      if (o.key === 'fitr' && since && o.at >= since) fitrPaid += o.amount;
    }
  }
  // The family's own amount, or the Muslim Board's official fitr for the year.
  const off = settings.fitrPerPersonMinor ? null : await (await import('./learn')).officialFigures();
  const perPerson = settings.fitrPerPersonMinor ?? (off && circle.currency === 'UZS' ? off.fitrMinor : null);
  const fitrTotal = perPerson ? perPerson * people : null;
  return {
    ...base,
    kind: 'family' as const,
    fitr: { people, members: members.length, perPerson, official: !settings.fitrPerPersonMinor && Boolean(perPerson), total: fitrTotal, paid: fitrPaid, left: fitrTotal === null ? null : Math.max(0, fitrTotal - fitrPaid), since: since ? dayKey(since) : null },
    giving: adult ? { byKey: giving, total: Object.values(giving).reduce((a, b) => a + b, 0) } : null,
  };
}

export async function updateGroupIslamic(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle, me } = await access(auth.userId, circleId);
  need(circle, me, 'edit_group');
  needFeature(circle, 'islamic');
  const next = { ...groupIslamicOf(circle) };
  if (body.fitrPerPersonMinor !== undefined) next.fitrPerPersonMinor = body.fitrPerPersonMinor === null ? null : v.reqAmount(body.fitrPerPersonMinor, 'fitrPerPersonMinor');
  if (body.fitrPeople !== undefined) next.fitrPeople = v.int(body.fitrPeople, 'fitrPeople', { min: 1, max: 50, optional: true });
  if (body.fundGoalMinor !== undefined) next.fundGoalMinor = body.fundGoalMinor === null ? null : v.reqAmount(body.fundGoalMinor, 'fundGoalMinor');
  if (body.fundName !== undefined) next.fundName = v.str(body.fundName, 'fundName', { max: 60, optional: true });
  const { db } = await getDb();
  await db.update(S.circles).set({ islamic: next }).where(eq(S.circles.id, circle.id));
  return next;
}

/** Money into the fund (any member, for themselves; with "manage_fund" also for a names-only member) or out of it ("manage_fund"). */
export async function addFundEntry(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle, me } = await access(auth.userId, circleId);
  needFeature(circle, 'islamic');
  const kind = v.oneOf(body.kind, ['in', 'out'] as const, 'kind');
  const amountMinor = v.reqAmount(body.amountMinor);
  const note = v.str(body.note, 'note', { max: 200, optional: true });
  if (kind === 'out') need(circle, me, 'manage_fund');
  let memberId = me.id;
  if (body.memberId !== undefined && body.memberId !== null && v.id(body.memberId, 'memberId') !== me.id) {
    need(circle, me, 'manage_fund');
    memberId = (await memberOf(circle.id, v.id(body.memberId, 'memberId'))).id;
  }
  const { db } = await getDb();
  const row = await db.transaction(async (t) => {
    const tx = t as unknown as DB;
    // One fund at a time: "give out" can't race below zero.
    await tx.execute(sql`select pg_advisory_xact_lock(${7404}, ${circle.id})`);
    if (kind === 'out') {
      const [r] = await tx
        .select({ bal: sql<string>`coalesce(sum(case when kind = 'in' then amount_minor else -amount_minor end), 0)` })
        .from(S.circleFund)
        .where(eq(S.circleFund.circleId, circle.id));
      if (Number(r?.bal ?? 0) < amountMinor) throw new HttpError(409, 'fund_low', { balance: Number(r?.bal ?? 0) });
    }
    const [x] = await tx.insert(S.circleFund).values({ circleId: circle.id, kind, memberId, amountMinor, note, createdBy: auth.userId }).returning();
    return x;
  });
  const name = (await memberOf(circle.id, memberId, { includeLeft: true })).name;
  await notifyCircle(circle, [auth.userId], kind === 'in' ? 'fund_in' : 'fund_out', () => (lang: string) => ({ group: esc(circle.name), who: esc(name), amount: money(amountMinor, circle.currency, lang), note: esc(note ?? '') }));
  return { entry: row, fund: await fundBalance(circle.id) };
}

/** Undo an entry: whoever recorded it, or someone with "manage_fund". Taking back money that was already given out is refused. */
export async function deleteFundEntry(auth: Auth, circleId: number, entryId: number) {
  const { circle, me } = await access(auth.userId, circleId);
  needFeature(circle, 'islamic');
  const { db } = await getDb();
  const [e] = await db.select().from(S.circleFund).where(and(eq(S.circleFund.id, entryId), eq(S.circleFund.circleId, circle.id))).limit(1);
  if (!e) throw notFound();
  if (e.createdBy !== auth.userId) need(circle, me, 'manage_fund');
  await db.transaction(async (t) => {
    const tx = t as unknown as DB;
    await tx.execute(sql`select pg_advisory_xact_lock(${7404}, ${circle.id})`);
    if (e.kind === 'in') {
      const [r] = await tx
        .select({ bal: sql<string>`coalesce(sum(case when kind = 'in' then amount_minor else -amount_minor end), 0)` })
        .from(S.circleFund)
        .where(eq(S.circleFund.circleId, circle.id));
      if (Number(r?.bal ?? 0) < e.amountMinor) throw new HttpError(409, 'fund_low', { balance: Number(r?.bal ?? 0) });
    }
    await tx.delete(S.circleFund).where(eq(S.circleFund.id, e.id));
  });
  return { ok: true, fund: await fundBalance(circle.id) };
}

/** Tick job: in groups with Islamic finance on — the day before Eid al-Fitr (family: the household's fitr), 3 days before Eid al-Adha (qurbani). Once each. */
export async function groupIslamicReminders(now = new Date()) {
  const up = upcoming(now);
  const fitrEve = up.eidFitr?.days === 1;
  const adhaSoon = up.eidAdha?.days === 3;
  if (!fitrEve && !adhaSoon) return 0;
  const { db } = await getDb();
  const groups = (await db.select().from(S.circles)).filter((c) => featuresOf(c).islamic);
  let sent = 0;
  for (const c of groups) {
    if (fitrEve && c.kind === 'family' && (await claim(`gisl:fitr:${c.id}:${up.eidFitr!.date}`))) {
      const s = groupIslamicOf(c);
      const members = await activeMembers(c.id);
      const people = s.fitrPeople ?? members.length;
      const off = s.fitrPerPersonMinor ? null : await (await import('./learn')).officialFigures();
      const per = s.fitrPerPersonMinor ?? (off && c.currency === 'UZS' ? off.fitrMinor : null);
      const total = per ? per * people : null;
      for (const m of members) {
        if (!m.userId || m.role === 'child') continue;
        await notifyUser(m.userId, 'fam_fitr_eve', (lang) => ({ group: esc(c.name), n: people, total: total === null ? '—' : money(total, c.currency, lang) }), c.id);
        sent++;
      }
    }
    if (adhaSoon && (await claim(`gisl:adha:${c.id}:${up.eidAdha!.date}`))) {
      await notifyCircle(c, [], 'grp_qurbani_soon', { group: esc(c.name), date: up.eidAdha!.date }, { adultsOnly: true });
      sent++;
    }
  }
  return sent;
}
