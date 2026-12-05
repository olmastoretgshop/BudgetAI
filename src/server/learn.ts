import { and, desc, eq, gte, inArray, isNull, sql } from 'drizzle-orm';
import { getDb } from '@/db';
import * as S from '@/db/schema';
import { addDays, dayKey, monthKey, startOfMonth, tashkentParts } from '@/lib/dates';
import { HIJRI_EVENTS, nextHijriDate } from '@/lib/hijri';
import * as L from '@/lib/learn';
import type { TipTrigger } from '@/lib/learn/content/app';
import { formatMoney, type Currency } from '@/lib/money';
import { claim, getSetting, putSetting } from './store';
import type { Auth, UserRow } from './auth';
import { asLang, msg } from './messages';
import { listAccounts } from './money';
import { listBudgets } from './plan';
import { converter, latestRates } from './rates';
import { bad, notFound } from './router';
import { esc, ownerTelegramId, sendSafe } from './telegram';
import { openAppKeyboard, ownerLang } from './users';
import * as v from './validate';

/**
 * Stage I: Learn. Lesson progress (a lesson is done when all quiz answers are right), course badges, a gentle
 * learning streak, tips at the right moment (at most one a day), first-time guides, "What's new", the monthly
 * money check-up, "learn and earn" for children, and the official Islamic figures the owner enters each year.
 */

interface LearnState {
  tips?: boolean; // tips at the right moment (default on)
  guides?: string[]; // first-time guides already seen
  news?: string; // the last "What's new" seen
  tipDay?: string; // the day the last tip was chosen
  tip?: { trigger: TipTrigger; key: string } | null; // today's tip (null = dismissed)
  tipsSeen?: string[]; // tip instances already shown (e.g. "over_budget:2026-11")
}

export const learnOf = (u: Pick<UserRow, 'learn'>): LearnState => (u.learn ?? {}) as LearnState;

async function saveLearn(userId: number, patch: Partial<LearnState>) {
  const { db } = await getDb();
  const [u] = await db.select({ learn: S.users.learn }).from(S.users).where(eq(S.users.id, userId)).limit(1);
  const next = { ...learnOf(u ?? { learn: {} }), ...patch };
  await db.update(S.users).set({ learn: next }).where(eq(S.users.id, userId));
  return next;
}

const lang = (u: Pick<UserRow, 'lang'>) => asLang(u.lang) as L.Lang;

// ───────────────────────────── Progress, badges, streak ─────────────────────────────

/** Learning streak: days in a row with a finished lesson, ending today or yesterday. Breaking it costs nothing. */
export function streakOf(days: Set<string>, today: string) {
  const prev = (k: string) => dayKey(addDays(new Date(`${k}T12:00:00+05:00`), -1));
  let cur = 0;
  let k = days.has(today) ? today : prev(today);
  while (days.has(k)) {
    cur++;
    k = prev(k);
  }
  const sorted = [...days].sort();
  let best = 0;
  let run = 0;
  let last: string | null = null;
  for (const d of sorted) {
    run = last && prev(d) === last ? run + 1 : 1;
    best = Math.max(best, run);
    last = d;
  }
  return { current: cur, best, today: days.has(today) };
}

async function doneLessons(userId: number) {
  const { db } = await getDb();
  return db.select().from(S.lessonProgress).where(and(eq(S.lessonProgress.userId, userId)));
}

/** Rewards waiting for this person as a child (learn and earn). */
async function rewardsFor(userId: number) {
  const { db } = await getDb();
  const rows = await db
    .select()
    .from(S.learnRewards)
    .where(and(eq(S.learnRewards.childUserId, userId), isNull(S.learnRewards.cancelledAt)))
    .orderBy(desc(S.learnRewards.id))
    .limit(50);
  if (!rows.length) return [];
  const circles = await db.select().from(S.circles).where(inArray(S.circles.id, [...new Set(rows.map((r) => r.circleId))]));
  const parents = await db.select().from(S.users).where(inArray(S.users.id, [...new Set(rows.map((r) => r.createdBy))]));
  return rows.map((r) => ({
    id: r.id,
    lessonKey: r.lessonKey,
    amountMinor: r.amountMinor,
    currency: circles.find((c) => c.id === r.circleId)?.currency ?? 'UZS',
    circleId: r.circleId,
    from: parents.find((p) => p.id === r.createdBy)?.firstName ?? '',
    done: Boolean(r.doneAt),
  }));
}

export async function overview(user: UserRow, now = new Date()) {
  const lg = lang(user);
  const rows = await doneLessons(user.id);
  const done = new Set(rows.filter((r) => r.doneAt).map((r) => r.lessonKey));
  const courses = L.courseList(lg).map((c) => ({ ...c, lessons: c.lessons.map((l) => ({ ...l, done: done.has(l.key) })) }));
  const finished = courses.filter((c) => c.lessons.every((l) => l.done)).map((c) => c.key);
  const days = new Set(rows.filter((r) => r.doneAt).map((r) => dayKey(r.doneAt!)));
  const next = courses.flatMap((c) => c.lessons.filter((l) => !l.done && !l.kids).map((l) => ({ key: l.key, title: l.title, course: c.title })))[0] ?? null;
  const { db } = await getDb();
  const [last] = await db.select().from(S.checkups).where(eq(S.checkups.userId, user.id)).orderBy(desc(S.checkups.id)).limit(1);
  const total = courses.reduce((s, c) => s + c.lessons.length, 0);
  return {
    courses,
    done: done.size,
    total,
    badges: finished,
    streak: streakOf(days, dayKey(now)),
    next,
    rewards: (await rewardsFor(user.id)).filter((r) => !r.done),
    checkup: last ? { score: last.score, course: last.courseKey, at: last.createdAt.toISOString() } : null,
    checkupDue: !last || now.getTime() - last.createdAt.getTime() > 28 * 86400000,
    tips: learnOf(user).tips !== false,
  };
}

/** The Home widget: progress, streak, the next lesson. */
export async function learnWidget(user: UserRow, now = new Date()) {
  const o = await overview(user, now);
  return { done: o.done, total: o.total, streak: o.streak, next: o.next, badges: o.badges.length, checkupDue: o.checkupDue };
}

export async function lessonFor(user: UserRow, key: string) {
  const l = L.publicLesson(key, lang(user));
  if (!l) throw notFound();
  const { db } = await getDb();
  const [p] = await db.select().from(S.lessonProgress).where(and(eq(S.lessonProgress.userId, user.id), eq(S.lessonProgress.lessonKey, key))).limit(1);
  const reward = (await rewardsFor(user.id)).find((r) => r.lessonKey === key && !r.done) ?? null;
  return { ...l, done: Boolean(p?.doneAt), reward };
}

/** Checks the quiz. All right = the lesson is done (once); a child's waiting rewards are paid into the Save jar. */
export async function submitAnswers(auth: Auth, key: string, body: Record<string, unknown>) {
  if (!Array.isArray(body.answers) || body.answers.length !== 3) throw bad('invalid', { field: 'answers' });
  const answers = body.answers.map((a, i) => v.reqInt(a, `answers.${i}`, { min: 0, max: 2 }));
  const graded = L.gradeLesson(key, answers, lang(auth.user));
  if (!graded) throw notFound();
  const { db } = await getDb();
  const now = new Date();
  const before = await overview(auth.user, now);
  // One statement: the first attempt inserts, later ones count; the finish time is set once.
  await db
    .insert(S.lessonProgress)
    .values({ userId: auth.userId, lessonKey: key, attempts: 1, doneAt: graded.passed ? now : null })
    .onConflictDoUpdate({
      target: [S.lessonProgress.userId, S.lessonProgress.lessonKey],
      set: { attempts: sql`${S.lessonProgress.attempts} + 1`, doneAt: graded.passed ? sql`coalesce(${S.lessonProgress.doneAt}, now())` : sql`${S.lessonProgress.doneAt}` },
    });
  let paid: { amountMinor: number; currency: string }[] = [];
  let badge: string | null = null;
  if (graded.passed) {
    paid = await payRewards(auth.user, key);
    const after = await overview(auth.user, now);
    badge = after.badges.find((b) => !before.badges.includes(b)) ?? null;
  }
  return { ...graded, badge, paid };
}

// ───────────────────────────── Learn and earn (children) ─────────────────────────────

async function payRewards(child: UserRow, key: string) {
  const { db } = await getDb();
  const out: { amountMinor: number; currency: string }[] = [];
  const due = await db
    .select()
    .from(S.learnRewards)
    .where(and(eq(S.learnRewards.childUserId, child.id), eq(S.learnRewards.lessonKey, key), isNull(S.learnRewards.doneAt), isNull(S.learnRewards.cancelledAt)));
  for (const r of due) {
    // Only the request that marks it done pays it (a double tap can't pay twice).
    const [won] = await db.update(S.learnRewards).set({ doneAt: new Date() }).where(and(eq(S.learnRewards.id, r.id), isNull(S.learnRewards.doneAt))).returning();
    if (!won) continue;
    const [member] = await db.select().from(S.circleMembers).where(eq(S.circleMembers.id, r.childMember)).limit(1);
    const [circle] = await db.select().from(S.circles).where(eq(S.circles.id, r.circleId)).limit(1);
    if (!member || member.leftAt || !circle) continue;
    const [giver] = await db.select().from(S.circleMembers).where(and(eq(S.circleMembers.circleId, circle.id), eq(S.circleMembers.userId, r.createdBy))).limit(1);
    await db.insert(S.pocketEntries).values({ circleId: circle.id, childMember: member.id, amountMinor: r.amountMinor, note: null, source: 'learn', createdBy: giver?.id ?? member.id, jar: 'save' });
    out.push({ amountMinor: r.amountMinor, currency: circle.currency });
    const [parent] = await db.select().from(S.users).where(eq(S.users.id, r.createdBy)).limit(1);
    if (parent && parent.status === 'active' && parent.botStarted) {
      const title = L.publicLesson(key, lang(parent))?.title ?? key;
      await sendSafe(parent.telegramId, msg(parent.lang, 'learn_child_done', { name: esc(member.name), lesson: esc(title), amount: esc(formatMoney(r.amountMinor, circle.currency as Currency, asLang(parent.lang))) }));
    }
  }
  return out;
}

export async function circleLearn(auth: Auth, circleId: number) {
  const { familyAccess } = await import('./family');
  const { circle } = await familyAccess(auth.userId, circleId, 'pocket');
  const { db } = await getDb();
  const rows = await db.select().from(S.learnRewards).where(and(eq(S.learnRewards.circleId, circle.id), isNull(S.learnRewards.cancelledAt))).orderBy(desc(S.learnRewards.id)).limit(100);
  const lg = lang(auth.user);
  return {
    rewards: rows.map((r) => ({ id: r.id, childMember: r.childMember, lessonKey: r.lessonKey, title: L.publicLesson(r.lessonKey, lg)?.title ?? r.lessonKey, amountMinor: r.amountMinor, done: Boolean(r.doneAt) })),
    lessons: L.courseList(lg).flatMap((c) => c.lessons.map((l) => ({ key: l.key, title: l.title, course: c.title, kids: l.kids }))),
  };
}

export async function createReward(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { familyAccess, childOf } = await import('./family');
  const { circle } = await familyAccess(auth.userId, circleId, 'pocket');
  const child = await childOf(circle, v.id(body.childMember, 'childMember'));
  if (!child.userId) throw bad('child_not_in_puldon');
  const key = v.reqStr(body.lessonKey, 'lessonKey', 60);
  if (!L.lessonByKey.has(key)) throw bad('invalid', { field: 'lessonKey' });
  const amountMinor = v.reqAmount(body.amountMinor);
  const { db } = await getDb();
  const open = await db.select({ id: S.learnRewards.id }).from(S.learnRewards).where(and(eq(S.learnRewards.childUserId, child.userId), isNull(S.learnRewards.doneAt), isNull(S.learnRewards.cancelledAt)));
  if (open.length >= 20) throw bad('too_many');
  const [r] = await db.insert(S.learnRewards).values({ circleId: circle.id, childMember: child.id, childUserId: child.userId, lessonKey: key, amountMinor, createdBy: auth.userId }).returning();
  const [kid] = await db.select().from(S.users).where(eq(S.users.id, child.userId)).limit(1);
  if (kid && kid.status === 'active' && kid.botStarted) {
    const title = L.publicLesson(key, lang(kid))?.title ?? key;
    await sendSafe(kid.telegramId, msg(kid.lang, 'learn_child_new', { name: esc(auth.user.firstName), lesson: esc(title), amount: esc(formatMoney(amountMinor, circle.currency as Currency, asLang(kid.lang))) }), {
      reply_markup: await openAppKeyboard(kid.lang, `lesson_${key}`),
    });
  }
  return r;
}

export async function cancelReward(auth: Auth, circleId: number, rewardId: number) {
  const { familyAccess } = await import('./family');
  const { circle } = await familyAccess(auth.userId, circleId, 'pocket');
  const { db } = await getDb();
  const [r] = await db
    .update(S.learnRewards)
    .set({ cancelledAt: new Date() })
    .where(and(eq(S.learnRewards.id, rewardId), eq(S.learnRewards.circleId, circle.id), isNull(S.learnRewards.doneAt), isNull(S.learnRewards.cancelledAt)))
    .returning();
  if (!r) throw notFound();
  return { cancelled: true };
}

// ───────────────────────────── Tips at the right moment ─────────────────────────────

/** Which tip fits now (in priority order), skipping ones already shown. Cheap checks first. */
async function findTip(user: UserRow, seen: Set<string>, now: Date): Promise<{ trigger: TipTrigger; key: string } | null> {
  const { db } = await getDb();
  const mk = monthKey(now);
  const main = user.mainCurrency as Currency;
  const has = (k: string) => seen.has(k);
  const ok = (trigger: TipTrigger, key: string) => (has(key) ? null : { trigger, key });

  if (!has(`over_budget:${mk}`) && (await listBudgets(user)).some((b) => b.spentMinor > b.amountMinor)) return ok('over_budget', `over_budget:${mk}`);

  if (!has('first_income')) {
    const [inc] = await db.select({ id: S.operations.id }).from(S.operations).where(and(eq(S.operations.userId, user.id), eq(S.operations.type, 'income'), isNull(S.operations.deletedAt))).limit(1);
    if (inc) return ok('first_income', 'first_income');
  }

  const week = addDays(now, -7);
  const newDebts = await db.select().from(S.debts).where(and(eq(S.debts.userId, user.id), eq(S.debts.direction, 'i_owe'), gte(S.debts.createdAt, week), isNull(S.debts.settledAt)));
  for (const d of newDebts) if (!has(`debt_added:${d.id}`)) return ok('debt_added', `debt_added:${d.id}`);

  const { convert } = await converter(user);
  const recentOps = await db
    .select()
    .from(S.operations)
    .where(and(eq(S.operations.userId, user.id), isNull(S.operations.deletedAt), gte(S.operations.occurredAt, addDays(now, -60))));
  const exp = recentOps.filter((o) => o.type === 'expense').map((o) => ({ id: o.id, at: o.occurredAt, main: convert(o.amountMinor, o.currency as Currency, main) ?? 0 }));
  const avgDaily = exp.reduce((s, x) => s + x.main, 0) / 60;
  const big = exp.filter((x) => x.at >= addDays(now, -3) && avgDaily > 0 && x.main >= avgDaily * 5 && x.main >= 50_000_000).sort((a, b) => b.main - a.main)[0];
  if (big && !has(`big_expense:${big.id}`)) return ok('big_expense', `big_expense:${big.id}`);

  // An exchange at a rate well off the Central Bank's (3% worse or more).
  const accts = new Map((await listAccounts(user.id)).map((a) => [a.id, a.currency]));
  const cb = (await latestRates()).table as Partial<Record<Currency, number>>;
  for (const o of recentOps.filter((x) => x.type === 'transfer' && x.occurredAt >= week && x.toAccountId && x.toAmountMinor)) {
    const from = accts.get(o.accountId) as Currency | undefined;
    const to = accts.get(o.toAccountId!) as Currency | undefined;
    if (!from || !to || from === to) continue;
    let worse = false;
    if (from === 'UZS' && cb[to]) worse = o.amountMinor / o.toAmountMinor! > cb[to]! * 1.03; // bought currency dear
    else if (to === 'UZS' && cb[from]) worse = o.toAmountMinor! / o.amountMinor < cb[from]! * 0.97; // sold currency cheap
    if (worse && !has(`bad_exchange:${o.id}`)) return ok('bad_exchange', `bad_exchange:${o.id}`);
  }

  const p = tashkentParts(now);
  const ms = startOfMonth(now);
  if (p.day >= 20 && !has(`low_savings:${mk}`)) {
    const inc = recentOps.filter((o) => o.type === 'income' && o.occurredAt >= ms).reduce((s, o) => s + (convert(o.amountMinor, o.currency as Currency, main) ?? 0), 0);
    const spent = exp.filter((x) => x.at >= ms).reduce((s, x) => s + x.main, 0);
    if (inc > 0 && (inc - spent) / inc < 0.05) return ok('low_savings', `low_savings:${mk}`);
  }

  if (p.day >= 10 && !has(`subscription:${mk}`)) {
    const { insights } = await import('./insights');
    if ((await insights(user, now)).subscriptions.length > 0) return ok('subscription', `subscription:${mk}`);
  }
  return null;
}

/** Home: today's tip (at most one new tip a day, none when switched off). */
export async function tipForHome(user: UserRow, now = new Date()) {
  const st = learnOf(user);
  if (st.tips === false) return null;
  const today = dayKey(now);
  if (st.tipDay === today) return st.tip ? L.tipText(st.tip.trigger, lang(user)) : null;
  const found = await findTip(user, new Set(st.tipsSeen ?? []), now);
  await saveLearn(user.id, { tipDay: today, tip: found, tipsSeen: found ? [...(st.tipsSeen ?? []), found.key].slice(-200) : (st.tipsSeen ?? []) });
  return found ? L.tipText(found.trigger, lang(user)) : null;
}

export async function dismissTip(auth: Auth) {
  await saveLearn(auth.userId, { tip: null, tipDay: dayKey(new Date()) });
}

export async function setPrefs(auth: Auth, body: Record<string, unknown>) {
  const patch: Partial<LearnState> = {};
  if (body.tips !== undefined) patch.tips = v.bool(body.tips, 'tips');
  return saveLearn(auth.userId, patch);
}

export async function guideSeen(auth: Auth, key: string) {
  if (!/^[a-z0-9-]{1,30}$/.test(key)) throw bad('invalid', { field: 'key' });
  const st = learnOf(auth.user);
  const guides = [...new Set([...(st.guides ?? []), key])].slice(-60);
  return saveLearn(auth.userId, { guides });
}

export function newsFor(user: UserRow) {
  return L.newsFor(learnOf(user).news, user.createdAt ?? null, lang(user));
}

export async function newsSeen(auth: Auth) {
  return saveLearn(auth.userId, { news: L.LATEST_NEWS });
}

/** For the profile (/me): tips on/off, guides seen, whether there is news to show. */
export function learnProfile(user: UserRow) {
  const st = learnOf(user);
  return { tips: st.tips !== false, guides: st.guides ?? [], news: newsFor(user).length > 0 };
}

// ───────────────────────────── Monthly money check-up ─────────────────────────────

export async function saveCheckup(auth: Auth, body: Record<string, unknown>) {
  const raw = body.answers as Record<string, unknown> | undefined;
  if (!raw || typeof raw !== 'object') throw bad('invalid', { field: 'answers' });
  const answers: Record<string, number> = {};
  for (const q of L.checkupQuestions('en')) answers[q.key] = v.reqInt(raw[q.key], q.key, { min: 0, max: 2 });
  const r = L.scoreCheckup(answers);
  const { db } = await getDb();
  await db.insert(S.checkups).values({ userId: auth.userId, answers, score: r.score, courseKey: r.course });
  const course = r.course ? (L.courseList(lang(auth.user)).find((c) => c.key === r.course) ?? null) : null;
  return { score: r.score, course: course ? { key: course.key, title: course.title, intro: course.intro } : null };
}

// ───────────────────────────── Official Islamic figures ─────────────────────────────

/** The Muslim Board of Uzbekistan's figures for a year (nisab, fitr per person, fidya per day), entered by the owner. */
export interface OfficialFigures {
  year: number; // the Gregorian year of the Ramadan they apply to
  nisabMinor: number; // so'm, in tiyin
  fitrMinor: number;
  fidyaMinor: number;
  url: string;
  date: string; // YYYY-MM-DD announced
}

export async function officialFigures(): Promise<OfficialFigures | null> {
  return (await getSetting<OfficialFigures>('islamic_official')) ?? null;
}

export async function setOfficialFigures(body: Record<string, unknown>) {
  const url = v.reqStr(body.url, 'url', 300);
  if (!/^https:\/\/\S+$/.test(url)) throw bad('invalid', { field: 'url' });
  const f: OfficialFigures = {
    year: v.reqInt(body.year, 'year', { min: 2024, max: 2100 }),
    nisabMinor: v.reqAmount(body.nisabMinor, 'nisabMinor'),
    fitrMinor: v.reqAmount(body.fitrMinor, 'fitrMinor'),
    fidyaMinor: v.reqAmount(body.fidyaMinor, 'fidyaMinor'),
    url,
    date: v.dayKeyValue(body.date, 'date') as string,
  };
  await putSetting('islamic_official', f);
  return f;
}

/** Daily: 30 days before Ramadan, remind the owner to enter that year's official figures (once). */
export async function officialReminder(now = new Date()) {
  const r = nextHijriDate(HIJRI_EVENTS.ramadan.month, HIJRI_EVENTS.ramadan.day, now);
  if (!r) return 0;
  const days = Math.round((r.getTime() - now.getTime()) / 86400000);
  const year = Number(dayKey(r).slice(0, 4));
  if (days > 30 || days < 0) return 0;
  const f = await officialFigures();
  if (f && f.year >= year) return 0;
  const owner = ownerTelegramId();
  if (!owner || !(await claim(`isl_official:${year}`))) return 0;
  await sendSafe(owner, msg(await ownerLang(), 'own_isl_official_reminder', { year, date: dayKey(r) }));
  return 1;
}

// ───────────────────────────── The Sunday summary's tip ─────────────────────────────

export function weeklyTipLine(user: UserRow, now = new Date()) {
  if (learnOf(user).tips === false) return '';
  const week = Math.floor(now.getTime() / (7 * 86400000));
  const tip = L.weeklyTip(week, lang(user));
  return tip ? msg(user.lang, 'weekly_tip', { tip: esc(tip) }) : '';
}
