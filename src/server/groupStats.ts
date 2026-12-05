import { and, eq, gte, inArray, isNull } from 'drizzle-orm';
import { getDb } from '@/db';
import * as S from '@/db/schema';
import type { Currency } from '@/lib/money';
import { addDays, dayKeyToDate, startOfDay, startOfMonth, tashkentMidnight, tashkentParts } from '@/lib/dates';
import type { Auth } from './auth';
import { access, activeMembers, featuresOf } from './circles';
import { accountsWithBalances, goalsWithProgress, monthSpend, personalSummary, pocketBalances } from './family';
import { gapRoundDate, listGaps, loadLedger } from './friends';
import { converter } from './rates';
import { HttpError } from './router';

/**
 * Group analytics — the numbers that only make sense for a group.
 * Friends: shared spending over months, who pays and who uses, fairness, average bill, trips per person per day,
 * gap punctuality. Family: family spending and income over months, cost per person, categories rising, who records,
 * goals pace and when they'll be reached, pocket money given vs spent, to'yona given vs received by year,
 * how long family money lasts, and the household's money from those who share.
 */

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

function lastMonths(now: Date, n = 6) {
  const p = tashkentParts(now);
  return Array.from({ length: n }, (_, i) => {
    const k = n - 1 - i;
    const start = tashkentMidnight(p.year, p.month - k, 1);
    const end = tashkentMidnight(p.year, p.month - k + 1, 1);
    const sp = tashkentParts(start);
    return { key: `${sp.year}-${String(sp.month).padStart(2, '0')}`, start, end };
  });
}

export async function groupStats(auth: Auth, circleId: number, now = new Date()) {
  const { circle, me } = await access(auth.userId, circleId);
  if (circle.kind === 'family' && me.role !== 'adult') throw new HttpError(403, 'adults_only');
  return circle.kind === 'friends' ? friendsStats(circle.id, now) : familyStats(circle, me.id, now);
}

async function friendsStats(circleId: number, now: Date) {
  const { db } = await getDb();
  const [circle] = await db.select().from(S.circles).where(eq(S.circles.id, circleId)).limit(1);
  const feats = featuresOf(circle);
  const members = await db.select().from(S.circleMembers).where(eq(S.circleMembers.circleId, circleId));
  const { expenses, settles } = await loadLedger(circleId);
  const months = lastMonths(now);
  const monthly = months.map((m) => ({ month: m.key, total: sum(expenses.filter((e) => e.occurredAt >= m.start && e.occurredAt < m.end).map((e) => e.amountMinor)) }));

  const paid = new Map<number, number>();
  const used = new Map<number, number>();
  const bills = new Map<number, number>();
  for (const e of expenses) {
    paid.set(e.paidBy, (paid.get(e.paidBy) ?? 0) + e.amountMinor);
    bills.set(e.paidBy, (bills.get(e.paidBy) ?? 0) + 1);
    for (const s of e.shares) used.set(s.memberId, (used.get(s.memberId) ?? 0) + s.shareMinor);
  }
  const total = sum(expenses.map((e) => e.amountMinor));
  const people = members
    .filter((m) => paid.has(m.id) || used.has(m.id))
    .map((m) => ({ memberId: m.id, paid: paid.get(m.id) ?? 0, used: used.get(m.id) ?? 0, bills: bills.get(m.id) ?? 0, diff: (paid.get(m.id) ?? 0) - (used.get(m.id) ?? 0) }))
    .sort((a, b) => b.paid - a.paid);
  // Fairness: 100% when everyone paid exactly what they used.
  const fairness = total > 0 ? Math.round((1 - sum(people.map((p) => Math.abs(p.diff))) / (2 * total)) * 100) : null;
  const weekdays = Array.from({ length: 7 }, (_, wd) => sum(expenses.filter((e) => tashkentParts(e.occurredAt).weekday === wd).map((e) => e.amountMinor)));

  // Trips: cost per person per day.
  const events = feats.trips ? await db.select().from(S.circleEvents).where(eq(S.circleEvents.circleId, circleId)) : [];
  const trips = events.map((ev) => {
    const ex = expenses.filter((e) => e.eventId === ev.id);
    const who = new Set(ex.flatMap((e) => e.shares.map((s) => s.memberId)));
    const tot = sum(ex.map((e) => e.amountMinor));
    const lastDay = ev.endsOn ?? (ex.length ? ex.map((e) => e.occurredAt.toISOString().slice(0, 10)).sort().at(-1)! : ev.startsOn);
    const days = Math.max(1, Math.round((dayKeyToDate(lastDay).getTime() - dayKeyToDate(ev.startsOn).getTime()) / 86400000) + 1);
    return { eventId: ev.id, name: ev.name, total: tot, people: who.size, days, perPersonDay: who.size ? Math.round(tot / who.size / days) : 0 };
  });

  // Gap: who pays on time.
  const gaps = feats.gap ? await listGaps(circle) : [];
  const onTime = new Map<number, { due: number; ontime: number }>();
  const { db: d2 } = await getDb();
  for (const g of gaps) {
    const pays = await d2.select().from(S.gapPayments).where(eq(S.gapPayments.gapId, g.id));
    const today = now.toISOString().slice(0, 10);
    for (const r of g.rounds) {
      if (r.dueDate > today) continue;
      for (const id of g.order as number[]) {
        if (id === r.recipient) continue;
        const cur = onTime.get(id) ?? { due: 0, ontime: 0 };
        cur.due++;
        const p = pays.find((x) => x.round === r.round && x.memberId === id);
        if (p && p.paidAt <= addDays(dayKeyToDate(gapRoundDate(g, r.round)), 1)) cur.ontime++;
        onTime.set(id, cur);
      }
    }
  }

  return {
    kind: 'friends' as const,
    currency: circle.currency,
    total,
    bills: expenses.length,
    avgBill: expenses.length ? Math.round(total / expenses.length) : 0,
    biggest: expenses.length ? (({ note, amountMinor, paidBy }) => ({ note, amount: amountMinor, paidBy }))([...expenses].sort((a, b) => b.amountMinor - a.amountMinor)[0]) : null,
    settledTotal: sum(settles.map((s) => s.amountMinor)),
    monthly,
    people,
    fairness,
    weekdays,
    trips,
    gapPunctuality: [...onTime].map(([memberId, v]) => ({ memberId, due: v.due, ontime: v.ontime, pct: v.due ? Math.round((v.ontime / v.due) * 100) : 100 })),
  };
}

async function familyStats(circle: typeof S.circles.$inferSelect, meId: number, now: Date) {
  const { db } = await getDb();
  const feats = featuresOf(circle);
  const cur = circle.currency as Currency;
  const members = await activeMembers(circle.id);
  const months = lastMonths(now);
  const monthly = [];
  for (const m of months) {
    const r = feats.money ? await monthSpend(circle, m.start, m.end) : { spent: 0, income: 0, byCat: new Map<string, number>() };
    monthly.push({ month: m.key, spent: r.spent, income: r.income, byCat: r.byCat });
  }
  const thisMonth = monthly[5];
  const prev3 = monthly.slice(2, 5);
  const keys = new Set([...thisMonth.byCat.keys(), ...prev3.flatMap((x) => [...x.byCat.keys()])]);
  const p = tashkentParts(now);
  const dayShare = p.day / new Date(Date.UTC(p.year, p.month, 0)).getUTCDate(); // compare like with like: so far this month vs the same share of a usual month
  const trends = [...keys]
    .map((k) => {
      const avg = sum(prev3.map((x) => x.byCat.get(k) ?? 0)) / 3;
      const now_ = thisMonth.byCat.get(k) ?? 0;
      const expected = avg * dayShare;
      return { key: k, now: now_, avg: Math.round(avg), change: expected > 0 ? Math.round(((now_ - expected) / expected) * 100) : null };
    })
    .sort((a, b) => b.now - a.now)
    .slice(0, 6);

  // Who records family spending this month.
  const mStart = startOfMonth(now);
  const ops = feats.money ? await db.select().from(S.familyOps).where(and(eq(S.familyOps.circleId, circle.id), isNull(S.familyOps.deletedAt), gte(S.familyOps.occurredAt, mStart))) : [];
  const recorders = new Map<number, number>();
  for (const o of ops) if (o.type === 'expense') recorders.set(o.memberId, (recorders.get(o.memberId) ?? 0) + 1);

  // Family money: how long it lasts at the usual family spending (last 90 days).
  const accounts = feats.money ? await accountsWithBalances(circle.id) : [];
  const { convert } = await converter();
  const famTotal = sum(accounts.filter((a) => !a.archived).map((a) => convert(a.balanceMinor, a.currency as Currency, cur) ?? 0));
  const spent90 = feats.money ? (await monthSpend(circle, addDays(startOfDay(now), -90), new Date(now.getTime() + 1))).spent : 0;
  const runway = spent90 > 0 ? Math.floor(famTotal / (spent90 / 90)) : null;

  // Goals: pace over 90 days and the month they'd be reached.
  const goals = feats.goals ? await goalsWithProgress(circle.id) : [];
  const since = addDays(now, -90);
  const goalPace = [];
  for (const g of goals) {
    const entries = await db.select().from(S.familyGoalEntries).where(and(eq(S.familyGoalEntries.goalId, g.id), gte(S.familyGoalEntries.createdAt, since)));
    const perMonth = sum(entries.map((e) => e.amountMinor)) / 3;
    const left = Math.max(0, g.targetMinor - g.savedMinor);
    goalPace.push({ goalId: g.id, name: g.name, pct: g.pct, perMonth: Math.round(perMonth), monthsLeft: left === 0 ? 0 : perMonth > 0 ? Math.ceil(left / perMonth) : null });
  }

  // Pocket money this month, per child.
  const kids = members.filter((m) => m.role === 'child');
  const pocket = [];
  if (feats.pocket && kids.length) {
    const entries = await db.select().from(S.pocketEntries).where(and(eq(S.pocketEntries.circleId, circle.id), inArray(S.pocketEntries.childMember, kids.map((k) => k.id)), gte(S.pocketEntries.createdAt, mStart)));
    const bal = await pocketBalances(circle.id);
    for (const k of kids) {
      const mine = entries.filter((e) => e.childMember === k.id);
      pocket.push({ memberId: k.id, given: sum(mine.filter((e) => e.amountMinor > 0).map((e) => e.amountMinor)), spent: -sum(mine.filter((e) => e.amountMinor < 0).map((e) => e.amountMinor)), balance: bal.get(k.id) ?? 0 });
    }
  }

  // To'yona by year: what the family gave and received (money, in the family currency).
  const toyona: { year: number; given: number; received: number; items: number }[] = [];
  if (feats.toyona) {
    const gifts = await db.select().from(S.familyGifts).where(eq(S.familyGifts.circleId, circle.id));
    const years = new Map<number, { given: number; received: number; items: number }>();
    for (const g of gifts) {
      const y = Number(g.eventDate.slice(0, 4));
      const row = years.get(y) ?? { given: 0, received: 0, items: 0 };
      const m = g.amountMinor ? (convert(g.amountMinor, (g.currency ?? cur) as Currency, cur) ?? 0) : 0;
      if (g.direction === 'given') row.given += m;
      else row.received += m;
      if (g.item) row.items++;
      years.set(y, row);
    }
    for (const [year, v] of [...years].sort((a, b) => b[0] - a[0])) toyona.push({ year, ...v });
  }

  // The household's money: family accounts + what each adult chose to share (totals or everything).
  let shared = 0;
  let sharers = 0;
  for (const m of members) {
    if (!m.userId || m.shareLevel === 'none' || m.id === meId) continue;
    const s = await personalSummary(m.userId, m.shareLevel as 'totals' | 'full', now);
    shared += convert(s.totalMinor, s.currency, cur) ?? 0;
    sharers++;
  }

  return {
    kind: 'family' as const,
    currency: cur,
    monthly: monthly.map(({ month, spent, income }) => ({ month, spent, income })),
    perPerson: members.length ? Math.round(thisMonth.spent / members.length) : 0,
    people: members.length,
    trends,
    recorders: [...recorders].map(([memberId, n]) => ({ memberId, n })).sort((a, b) => b.n - a.n),
    familyMoney: famTotal,
    runwayDays: runway,
    goals: goalPace,
    pocket,
    toyona,
    household: { family: famTotal, shared, sharers },
  };
}
