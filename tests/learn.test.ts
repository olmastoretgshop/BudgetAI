import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, botUpdate, callsOf, OWNER_TG, login, privateMessage, resetCalls } from './helpers';

/** Stage I: Learn — content, quiz grading, progress, tips, guides, news, the check-up, learn and earn, official Islamic figures. */
const { getDb } = await import('../src/db');
const S = await import('../src/db/schema');
const { eq } = await import('drizzle-orm');
const L = await import('../src/lib/learn');
const { validateCourses, validateGlossary } = await import('../src/lib/learn/validate');
const { GLOSSARY } = await import('../src/lib/learn/content/glossary');
const C = await import('../src/lib/learn/calc');
const { dayKey } = await import('../src/lib/dates');

const dev = await login(OWNER_TG, { lang: 'en' });
async function member(id: number, first: string, lang = 'en') {
  const s = await login(id, { first, lang });
  await api('POST', '/me/join', s.token, {});
  const r = (await api('GET', '/owner/people', dev.token)).body.requests.find((x: any) => x.telegramId === id);
  await api('POST', `/owner/requests/${r.id}`, dev.token, { approve: true });
  const { db } = await getDb();
  await db.update(S.users).set({ botStarted: true }).where(eq(S.users.id, s.me.id));
  const boot = (await api('GET', '/bootstrap', s.token)).body;
  return { ...s, accounts: boot.accounts as any[], categories: boot.categories as any[] };
}
const right = (key: string) => L.lessonByKey.get(key)!.quiz.map((q) => q.answer);
const wrong = (key: string) => right(key).map((a) => (a + 1) % 3);

// ───────────────────────────── content ─────────────────────────────

test('content: 9 courses, about 30 lessons, every rule kept (shapes, glossary words, sources, Uzbek alphabet)', () => {
  assert.deepEqual(validateCourses(L.COURSES), []);
  assert.deepEqual(validateGlossary(GLOSSARY), []);
  assert.deepEqual(
    L.COURSES.map((c) => c.key),
    ['first-month', 'savings', 'debt', 'loans', 'money', 'cards', 'family', 'kids', 'islamic'],
  );
  assert.ok(L.LESSONS.length >= 30, `${L.LESSONS.length} lessons`);
  const isl = L.COURSES.find((c) => c.key === 'islamic')!;
  assert.equal(isl.official, true);
  assert.ok(isl.lessons.every((l) => l.sources && l.sources.length > 0));
  assert.ok(L.COURSES.find((c) => c.key === 'kids')!.lessons.every((l) => l.kids));
  // Uzbek is converted to the new alphabet, but glossary keys inside markers are left alone.
  const uz = L.tx({ uz: "Bu [[nasiya|nasiyaga]] oʻxshash: [[cbu-rate|kurs]] va choʻntak", ru: '', en: '' }, 'uz');
  assert.equal(uz, 'Bu [[nasiya|nasiyaga]] öxşaş: [[cbu-rate|kurs]] va çöntak');
});

test('calculators: the true cost of nasiya, deposits, inflation, time to save', () => {
  const n = C.loanCost({ priceMinor: 1_200_000_000, downMinor: 0, monthlyMinor: 120_000_000, months: 12 });
  assert.equal(n.totalMinor, 1_440_000_000);
  assert.equal(n.extraMinor, 240_000_000);
  assert.equal(n.extraPct, 20);
  assert.ok(n.yearlyRatePct! > 34 && n.yearlyRatePct! < 36, String(n.yearlyRatePct));
  assert.ok(n.effectivePct! > n.yearlyRatePct!);
  assert.equal(C.loanCost({ priceMinor: 1_200_000, downMinor: 0, monthlyMinor: 100_000, months: 12 }).yearlyRatePct, 0);
  assert.equal(C.depositGrowth({ startMinor: 100_000_000, ratePct: 12, years: 1 }).finalMinor, 112_682_503);
  assert.equal(C.inflationValue({ amountMinor: 100_000_000, ratePct: 10, years: 1 }).realMinor, 90_909_091);
  assert.equal(C.monthsToSave({ targetMinor: 1_000_000, haveMinor: 100_000, monthlyMinor: 300_000 }), 3);
  assert.equal(C.monthsToSave({ targetMinor: 1_000_000, haveMinor: 0, monthlyMinor: 0 }), null);
});

// ───────────────────────────── the app ─────────────────────────────

const zara = await member(9401, 'Zara');

test('a lesson: answers stay on the server; wrong answers don’t finish it; right ones do, once', async () => {
  const o = (await api('GET', '/learn', zara.token)).body.learn;
  assert.equal(o.courses.length, 9);
  assert.equal(o.done, 0);
  assert.equal(o.next.key, 'first-why-record');
  const lesson = (await api('GET', '/learn/lessons/first-why-record', zara.token)).body.lesson;
  assert.equal(lesson.quiz.length, 3);
  assert.ok(lesson.cards.length >= 3);
  assert.ok(!JSON.stringify(lesson.quiz).includes('"answer"'), 'the answers are not sent');
  let r = (await api('POST', '/learn/lessons/first-why-record/answers', zara.token, { answers: wrong('first-why-record') })).body;
  assert.equal(r.passed, false);
  assert.equal(r.results.filter((x: any) => !x.correct).length, 3);
  assert.equal((await api('GET', '/learn', zara.token)).body.learn.done, 0);
  r = (await api('POST', '/learn/lessons/first-why-record/answers', zara.token, { answers: right('first-why-record') })).body;
  assert.equal(r.passed, true);
  await api('POST', '/learn/lessons/first-why-record/answers', zara.token, { answers: right('first-why-record') });
  const o2 = (await api('GET', '/learn', zara.token)).body.learn;
  assert.equal(o2.done, 1);
  assert.equal(o2.streak.current, 1);
  assert.equal(o2.streak.today, true);
  const { db } = await getDb();
  const [p] = await db.select().from(S.lessonProgress).where(eq(S.lessonProgress.userId, zara.me.id));
  assert.equal(p.attempts, 3);
  assert.equal((await api('POST', '/learn/lessons/first-why-record/answers', zara.token, { answers: [0, 1] })).status, 400);
  assert.equal((await api('GET', '/learn/lessons/nope', zara.token)).status, 404);
});

test('finishing every lesson of a course gives its badge', async () => {
  const course = L.COURSES.find((c) => c.key === 'first-month')!;
  let badge: string | null = null;
  for (const l of course.lessons) {
    const r = (await api('POST', `/learn/lessons/${l.key}/answers`, zara.token, { answers: right(l.key) })).body;
    if (r.badge) badge = r.badge;
  }
  assert.equal(badge, 'first-month');
  assert.deepEqual((await api('GET', '/learn', zara.token)).body.learn.badges, ['first-month']);
  assert.equal((await api('GET', '/home', zara.token)).status, 200);
});

test('the streak is gentle: counts days in a row, a gap just starts again', async () => {
  const { streakOf } = await import('../src/server/learn');
  assert.deepEqual(streakOf(new Set(['2026-11-15', '2026-11-16', '2026-11-17']), '2026-11-17'), { current: 3, best: 3, today: true });
  assert.deepEqual(streakOf(new Set(['2026-11-10', '2026-11-11', '2026-11-16']), '2026-11-17'), { current: 1, best: 2, today: false });
  assert.deepEqual(streakOf(new Set(['2026-11-10']), '2026-11-17'), { current: 0, best: 1, today: false });
});

test('tips at the right moment: at most one a day, linked to a lesson, can be dismissed or switched off', async () => {
  const sam = await member(9402, 'Sam');
  const food = sam.categories.find((c: any) => c.key === 'food').id;
  await api('POST', '/budgets', sam.token, { categoryId: food, amountMinor: 10_000_000 });
  await api('POST', '/operations', sam.token, { type: 'expense', amountMinor: 12_000_000, accountId: sam.accounts[0].id, categoryId: food });
  await api('POST', '/operations', sam.token, { type: 'income', amountMinor: 500_000_000, accountId: sam.accounts[0].id, categoryId: sam.categories.find((c: any) => c.key === 'salary').id });
  let tip = (await api('GET', '/home', sam.token)).body.home.tip;
  assert.equal(tip.trigger, 'over_budget');
  assert.equal(tip.lesson, 'save-30-days');
  assert.ok(tip.lessonTitle);
  assert.equal((await api('GET', '/home', sam.token)).body.home.tip.trigger, 'over_budget', 'the same tip all day');
  await api('POST', '/learn/tip/dismiss', sam.token);
  assert.equal((await api('GET', '/home', sam.token)).body.home.tip, null);
  // Tomorrow: the next tip (the first income), not the same one again.
  const { tipForHome } = await import('../src/server/learn');
  const { db } = await getDb();
  const [u] = await db.select().from(S.users).where(eq(S.users.id, sam.me.id));
  const t2 = await tipForHome(u, new Date(Date.now() + 86400000));
  assert.equal(t2?.trigger, 'first_income');
  // Switched off: nothing.
  await api('PATCH', '/learn/prefs', sam.token, { tips: false });
  const [u2] = await db.select().from(S.users).where(eq(S.users.id, sam.me.id));
  assert.equal(await tipForHome(u2, new Date(Date.now() + 2 * 86400000)), null);
  assert.equal((await api('GET', '/me', sam.token)).body.me.learn.tips, false);
});

test('guides are shown once per person; "What’s new" once for people who joined before the update', async () => {
  let me = (await api('GET', '/me', zara.token)).body.me;
  assert.deepEqual(me.learn.guides, []);
  await api('POST', '/learn/guides/home', zara.token);
  me = (await api('GET', '/me', zara.token)).body.me;
  assert.deepEqual(me.learn.guides, ['home']);
  assert.equal((await api('GET', '/learn/help/home', zara.token)).body.help.guide.length, 3);
  const { db } = await getDb();
  await db.update(S.users).set({ createdAt: new Date('2026-01-01T00:00:00Z') }).where(eq(S.users.id, zara.me.id));
  assert.equal((await api('GET', '/me', zara.token)).body.me.learn.news, true);
  assert.ok((await api('GET', '/learn/news', zara.token)).body.news.length >= 1);
  await api('POST', '/learn/news/seen', zara.token);
  assert.equal((await api('GET', '/me', zara.token)).body.me.learn.news, false);
  // Someone who joins after the update never sees it.
  await db.update(S.users).set({ createdAt: new Date('2027-01-01T00:00:00Z'), learn: {} }).where(eq(S.users.id, zara.me.id));
  assert.equal((await api('GET', '/me', zara.token)).body.me.learn.news, false);
});

test('the monthly check-up scores the answers and suggests the weakest course', async () => {
  const qs = (await api('GET', '/learn/checkup', zara.token)).body.questions;
  assert.equal(qs.length, 8);
  const answers = Object.fromEntries(qs.map((q: any) => [q.key, 0]));
  answers.otp = 2;
  answers.nasiya = 2;
  const r = (await api('POST', '/learn/checkup', zara.token, { answers })).body.result;
  assert.equal(r.score, 75);
  assert.equal(r.course.key, 'loans');
  assert.equal((await api('POST', '/learn/checkup', zara.token, { answers: { spent: 0 } })).status, 400);
  const o = (await api('GET', '/learn', zara.token)).body.learn;
  assert.equal(o.checkup.score, 75);
  assert.equal(o.checkupDue, false);
});

test('learn and earn: a parent’s reward goes into the child’s Save jar when the lesson is done — once', async () => {
  const mom = await member(9403, 'Malika');
  const kid = await member(9404, 'Kamola');
  const f = (await api('POST', '/circles', mom.token, { kind: 'family', name: 'Home' })).body.circle;
  await api('POST', `/invites/${(await api('POST', `/circles/${f.id}/invite`, mom.token, { role: 'child' })).body.invite.code}/accept`, kid.token);
  const kidM = (await api('GET', `/circles/${f.id}`, mom.token)).body.group.members.find((m: any) => m.userId === kid.me.id);
  assert.equal((await api('POST', `/circles/${f.id}/learn`, kid.token, { childMember: kidM.id, lessonKey: 'kids-saving', amountMinor: 1_000_000 })).body.error, 'no_right');
  resetCalls();
  const rw = (await api('POST', `/circles/${f.id}/learn`, mom.token, { childMember: kidM.id, lessonKey: 'kids-saving', amountMinor: 1_000_000 })).body.reward;
  assert.ok(rw.id);
  assert.ok(callsOf('sendMessage').some((c) => c.params.chat_id === 9404 && /picked a lesson/.test(String(c.params.text))));
  assert.equal((await api('GET', '/learn/lessons/kids-saving', kid.token)).body.lesson.reward.amountMinor, 1_000_000);
  resetCalls();
  const r = (await api('POST', '/learn/lessons/kids-saving/answers', kid.token, { answers: right('kids-saving') })).body;
  assert.equal(r.paid[0].amountMinor, 1_000_000);
  await api('POST', '/learn/lessons/kids-saving/answers', kid.token, { answers: right('kids-saving') });
  const pocket = (await api('GET', `/circles/${f.id}/pocket/${kidM.id}`, mom.token)).body;
  assert.equal(pocket.jars.save, 1_000_000, 'paid once, into Save');
  assert.ok(callsOf('sendMessage').some((c) => c.params.chat_id === 9403 && /finished/.test(String(c.params.text))));
  // A reward not yet earned can be cancelled.
  const rw2 = (await api('POST', `/circles/${f.id}/learn`, mom.token, { childMember: kidM.id, lessonKey: 'kids-giving', amountMinor: 500_000 })).body.reward;
  assert.equal((await api('DELETE', `/circles/${f.id}/learn/${rw2.id}`, mom.token)).status, 200);
  assert.equal((await api('GET', `/circles/${f.id}/learn`, mom.token)).body.rewards.length, 1);
});

test('official Islamic figures: the owner enters them; nisab, fitr and fidya follow them by default', async () => {
  assert.equal((await api('PUT', '/owner/islamic-official', zara.token, {})).status, 403);
  const body = { year: 2027, nisabMinor: 10_000_000_000, fitrMinor: 1_200_000, fidyaMinor: 1_200_000, url: 'https://muslim.uz', date: '2027-02-01' };
  assert.equal((await api('PUT', '/owner/islamic-official', dev.token, { ...body, url: 'http://x' })).status, 400);
  assert.equal((await api('PUT', '/owner/islamic-official', dev.token, body)).status, 200);
  assert.equal((await api('GET', '/islamic/official', zara.token)).body.official.year, 2027);
  await api('PATCH', '/islamic', zara.token, { enabled: true });
  const o = (await api('GET', '/islamic', zara.token)).body.islamic;
  assert.equal(o.settings.nisabBasis, 'official');
  assert.equal(o.nisabBasisUsed, 'official');
  assert.equal(o.zakat.nisab, 10_000_000_000);
  assert.equal(o.fitr.perPerson, 1_200_000);
  assert.equal(o.fitr.official, true);
  // Each person can still choose gold or their own amount.
  await api('PATCH', '/islamic', zara.token, { nisabBasis: 'gold', fitrPerPersonMinor: 1_500_000 });
  const o2 = (await api('GET', '/islamic', zara.token)).body.islamic;
  assert.equal(o2.nisabBasisUsed, 'gold');
  assert.equal(o2.fitr.perPerson, 1_500_000);
});

test('the owner is reminded before Ramadan to enter the year’s figures (once); the Sunday summary carries a tip', async () => {
  const { officialReminder, weeklyTipLine } = await import('../src/server/learn');
  const { nextHijriDate, HIJRI_EVENTS } = await import('../src/lib/hijri');
  const r = nextHijriDate(HIJRI_EVENTS.ramadan.month, HIJRI_EVENTS.ramadan.day, new Date('2028-01-01T00:00:00Z'))!;
  const before = new Date(r.getTime() - 20 * 86400000);
  resetCalls();
  assert.equal(await officialReminder(before), 1);
  assert.equal(await officialReminder(before), 0);
  assert.ok(callsOf('sendMessage').some((c) => c.params.chat_id === OWNER_TG && /Ramadan/.test(String(c.params.text))));
  const { db } = await getDb();
  const [u] = await db.select().from(S.users).where(eq(S.users.id, zara.me.id));
  assert.match(weeklyTipLine(u), /💡/);
  assert.equal(weeklyTipLine({ ...u, learn: { tips: false } }), '');
  void dayKey;
});

test('the bot’s /help explains quick entry, Undo and Learn', async () => {
  resetCalls();
  await botUpdate(privateMessage(9401, '/help', 'Zara'));
  const m = callsOf('sendMessage').find((c) => c.params.chat_id === 9401);
  assert.ok(m && /Undo/.test(String(m.params.text)) && /Learn/.test(String(m.params.text)));
});
