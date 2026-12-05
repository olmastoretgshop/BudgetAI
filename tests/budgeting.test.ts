import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, botUpdate, callback, callsOf, OWNER_TG, login, resetCalls } from './helpers';

/** Stage H: budgeting methods, Home widgets and the money tools. Amounts are exact (never rounded). */
const { getDb } = await import('../src/db');
const S = await import('../src/db/schema');
const { eq } = await import('drizzle-orm');
const B = await import('../src/lib/budgeting');
const { dayKey } = await import('../src/lib/dates');

const dev = await login(OWNER_TG, { lang: 'en' });
async function member(id: number, first: string) {
  const s = await login(id, { first, lang: 'en' });
  await api('POST', '/me/join', s.token, {});
  const r = (await api('GET', '/owner/people', dev.token)).body.requests.find((x: any) => x.telegramId === id);
  await api('POST', `/owner/requests/${r.id}`, dev.token, { approve: true });
  const { db } = await getDb();
  await db.update(S.users).set({ botStarted: true }).where(eq(S.users.id, s.me.id));
  const boot = (await api('GET', '/bootstrap', s.token)).body;
  return { ...s, accounts: boot.accounts as any[], categories: boot.categories as any[] };
}
const cat = (m: { categories: any[] }, key: string) => m.categories.find((c) => c.key === key).id;
const text = (c: { params: Record<string, unknown> }) => String(c.params.text);
const spend = (m: any, key: string, amountMinor: number, extra: Record<string, unknown> = {}) =>
  api('POST', '/operations', m.token, { type: 'expense', amountMinor, accountId: m.accounts[0].id, categoryId: cat(m, key), ...extra });
const earn = (m: any, amountMinor: number, accountId = m.accounts[0].id) => api('POST', '/operations', m.token, { type: 'income', amountMinor, accountId, categoryId: cat(m, 'salary') });

// ───────────────────────────── the maths ─────────────────────────────

test('shares are exact: the parts always add up to the whole', () => {
  assert.deepEqual(B.shares(1_000_001, [50, 30, 20]), [500_001, 300_000, 200_000]);
  for (const amount of [1, 7, 99_999, 123_456_789]) {
    const p = B.shares(amount, [55, 10, 10, 10, 10, 5]);
    assert.equal(p.reduce((s, x) => s + x, 0), amount);
  }
  assert.deepEqual(B.splitPocket(10_001, B.DEFAULT_KID_SPLIT), [
    { jar: 'spend', amountMinor: 5_501 },
    { jar: 'save', amountMinor: 3_000 },
    { jar: 'give', amountMinor: 1_500 },
  ]);
});

test('ratio presets: groups a preset lacks fold into the nearest one', () => {
  const r = B.ratioSummary(B.PRESET_SPLITS['80_20'], 10_000_000, { needs: 5_000_000, wants: 2_000_000, give: 500_000 });
  assert.deepEqual(r.lines.map((l) => [l.bucket, l.planMinor, l.actualMinor, l.state]), [
    ['spend', 8_000_000, 7_500_000, 'ok'],
    ['save', 2_000_000, 2_500_000, 'ok'],
  ]);
  const g = B.ratioSummary(B.PRESET_SPLITS['70_20_10'], 10_000_000, { needs: 6_000_000, wants: 2_000_000, give: 500_000 });
  assert.deepEqual(g.lines.map((l) => [l.bucket, l.actualMinor, l.state]), [
    ['spend', 8_000_000, 'over'],
    ['give', 500_000, 'ok'],
    ['save', 1_500_000, 'behind'],
  ]);
});

test('jars: every income is split by %, and a full Mojo passes its share to Grow', () => {
  const envs = [
    { id: 1, key: 'blow', pct: 60, targetMinor: null, rollover: true, categoryIds: [] },
    { id: 2, key: 'mojo', pct: 20, targetMinor: 3_000, rollover: true, categoryIds: [] },
    { id: 3, key: 'grow', pct: 20, targetMinor: null, rollover: true, categoryIds: [] },
  ];
  const r = B.computeEnvelopes({ mode: 'jars', envs, startMinor: 0, incomes: [{ amount: 10_000, thisMonth: false }, { amount: 10_000, thisMonth: true }], incomeTotalMinor: 20_000, moves: [], spent: new Map([[1, { total: 4_000, month: 4_000 }]]) });
  const by = new Map(r.envs.map((e) => [e.id, e]));
  assert.equal(by.get(1)!.balanceMinor, 12_000 - 4_000);
  assert.equal(by.get(2)!.assignedMinor, 3_000); // full at its target
  assert.equal(by.get(3)!.assignedMinor, 5_000); // 4 000 + the 1 000 Mojo couldn't take
  assert.equal(r.toAssignMinor, 0);
  assert.equal(by.get(1)!.monthAssignedMinor, 6_000); // only this month's income
});

test('52 weeks, no-spend days, big-cost months', () => {
  assert.equal(B.week52Total(B.WEEK52_DEFAULT_STEP), 1_378_000_000); // 13 780 000 so'm
  assert.equal(B.week52Amount(52, B.WEEK52_DEFAULT_STEP, false), 52_000_000);
  assert.equal(B.week52Amount(1, B.WEEK52_DEFAULT_STEP, true), 52_000_000);
  assert.equal(B.weekNo('2026-11-01', '2026-11-15'), 3);
  const ns = B.noSpend('2026-11-01', 7, '2026-11-05', new Set(['2026-11-02']));
  assert.deepEqual([ns.won, ns.lost, ns.streak, ns.best, ns.todayClean, ns.finished], [3, 1, 2, 2, true, false]);
  assert.equal(B.monthsUntil('2026-11-17', '2027-03-21'), 4);
  assert.deepEqual(B.bigCostPlan(4_000_001, 1, '2026-11-17', '2027-03-21').perMonthMinor, 1_000_000);
  assert.equal(B.nextFixedDate('navruz', '2026-11-17'), '2027-03-21');
});

test('debt payoff: avalanche costs less interest, snowball clears the small debt first', () => {
  const debts = [
    { id: 1, name: 'Card', balanceMinor: 10_000_000, interestBp: 3600, minPaymentMinor: 500_000 },
    { id: 2, name: 'Friend', balanceMinor: 2_000_000, interestBp: null, minPaymentMinor: null },
  ];
  const snow = B.simulatePayoff(debts, 2_000_000, 'snowball');
  const ava = B.simulatePayoff(debts, 2_000_000, 'avalanche');
  assert.ok(snow.ok && ava.ok);
  assert.equal(snow.payoff[0].id, 2);
  assert.equal(ava.payoff[0].id, 1);
  assert.ok(ava.totalInterestMinor < snow.totalInterestMinor);
  assert.equal(B.simulatePayoff(debts, 400_000, 'avalanche').ok, false); // below the minimums
});

// ───────────────────────────── the app ─────────────────────────────

const ann = await member(9301, 'Ann');

test('Home widgets: today’s layout by default; choose, order, reset', async () => {
  let h = (await api('GET', '/home', ann.token)).body.home;
  assert.deepEqual(h.widgets, ['balance', 'safe', 'accounts', 'groups', 'recent']);
  assert.equal(h.method, 'safe');
  const r = await api('PATCH', '/me/home', ann.token, { widgets: ['goals', 'balance', 'goals', 'nonsense', 'rates', 'budgets'] });
  assert.deepEqual(r.body.widgets, ['goals', 'balance', 'rates', 'budgets']);
  h = (await api('GET', '/home', ann.token)).body.home;
  assert.deepEqual(h.widgets, ['goals', 'balance', 'rates', 'budgets']);
  assert.ok(Array.isArray(h.extras.goals) && Array.isArray(h.extras.budgets) && h.extras.rates);
  assert.equal((await api('PATCH', '/me/home', ann.token, { widgets: 'x' })).status, 400);
  assert.deepEqual((await api('PATCH', '/me/home', ann.token, { widgets: null })).body.widgets, B.DEFAULT_WIDGETS);
});

test('choosing a method: its widget can go to the top; switching keeps settings', async () => {
  const r = await api('PATCH', '/budget/method', ann.token, { method: 'ratio', widgetOnTop: true });
  assert.equal(r.body.method, 'ratio');
  assert.deepEqual(r.body.widgets, ['ratio', 'balance', 'safe', 'accounts', 'groups', 'recent']);
  assert.equal((await api('GET', '/me', ann.token)).body.me.budgetMethod, 'ratio');
  assert.equal((await api('PATCH', '/budget/method', ann.token, { method: 'magic' })).status, 400);
  assert.equal((await api('PATCH', '/budget/cfg', ann.token, { ratio: { preset: 'custom', custom: { needs: 60, wants: 30, save: 20 } } })).body.error, 'split_100');
  await api('PATCH', '/budget/cfg', ann.token, { ratio: { preset: '50_30_20' } });
});

test('ratio method: plan vs actual from this month’s income; a category can change group', async () => {
  await earn(ann, 10_000_000);
  await spend(ann, 'food', 3_000_000);
  await spend(ann, 'cafe', 1_000_001);
  let r = (await api('GET', '/budget/ratio', ann.token)).body.ratio;
  assert.equal(r.source, 'income');
  assert.deepEqual(r.lines.map((l: any) => [l.bucket, l.planMinor, l.actualMinor]), [
    ['needs', 5_000_000, 3_000_000],
    ['wants', 3_000_000, 1_000_001],
    ['save', 2_000_000, 5_999_999],
  ]);
  await api('PATCH', `/categories/${cat(ann, 'cafe')}/groups`, ann.token, { needGroup: 'needs' });
  r = (await api('GET', '/budget/ratio', ann.token)).body.ratio;
  assert.equal(r.lines[0].actualMinor, 4_000_001);
  await api('PATCH', `/categories/${cat(ann, 'cafe')}/groups`, ann.token, { needGroup: null });
  const h = (await api('GET', '/home', ann.token)).body.home;
  assert.equal(h.extras.ratio.lines.length, 3);
});

test('Kakeibo: four groups, an unexpected expense, the month’s answers and the journal', async () => {
  await api('PATCH', '/budget/method', ann.token, { method: 'kakeibo' });
  await spend(ann, 'health', 500_000, { unexpected: true });
  await spend(ann, 'education', 700_000);
  const month = dayKey(new Date()).slice(0, 7);
  const k1 = (await api('GET', '/budget/kakeibo', ann.token)).body.kakeibo;
  assert.equal(k1.byGroup.unexpected, 500_000);
  assert.equal(k1.byGroup.culture, 700_000);
  assert.equal(k1.byGroup.survival, 3_000_000);
  assert.equal(k1.suggestedHaveMinor, 10_000_000);
  const k2 = (await api('PUT', `/budget/kakeibo/${month}`, ann.token, { haveMinor: 10_000_000, saveMinor: 2_000_000, reflection: 'Fewer cafes' })).body.kakeibo;
  assert.equal(k2.leftMinor, 10_000_000 - k2.spentMinor);
  assert.equal(k2.onTrack, true);
  const j = (await api('GET', '/budget/kakeibo', ann.token)).body.journal;
  assert.equal(j[0].month, month);
  assert.equal(j[0].reflection, 'Fewer cafes');
  assert.equal((await api('PUT', '/budget/kakeibo/2026-13', ann.token, {})).status, 400);
});

test('pay yourself first: income → the bot offers the share → “Yes” records the transfer', async () => {
  const savings = (await api('POST', '/accounts', ann.token, { name: 'Jamg‘arma', kind: 'savings', currency: 'UZS' })).body.account;
  await api('PATCH', '/budget/method', ann.token, { method: 'payfirst' });
  assert.equal((await api('PATCH', '/budget/cfg', ann.token, { payfirst: { mode: 'pct', value: 20, accountId: savings.id } })).status, 200);
  resetCalls();
  const inc = (await earn(ann, 5_000_500)).body.operation;
  const ask = callsOf('sendMessage').find((c) => c.params.chat_id === 9301 && /Pay yourself first/.test(text(c)));
  assert.ok(ask, 'the bot asks');
  assert.match(text(ask!), /10\s001\sUZS/); // 20% of 50 005 so'm, exact
  await botUpdate(callback(9301, `pf:y:${inc.id}`));
  await botUpdate(callback(9301, `pf:y:${inc.id}`)); // a double press records once
  const pf = (await api('GET', '/budget/payfirst', ann.token)).body.payfirst;
  assert.equal(pf.paidMinor, 1_000_100);
  assert.equal(pf.targetMinor, Math.floor((15_000_500 * 20) / 100));
  const put = await api('POST', '/budget/payfirst/put', ann.token, { fromAccountId: ann.accounts[0].id, amountMinor: 2_000_000 });
  assert.equal(put.status, 200, JSON.stringify(put.body));
  assert.equal((await api('GET', '/budget/payfirst', ann.token)).body.payfirst.toPutMinor, 0);
});

test('envelopes: start from categories, assign, move, and never assign more than there is', async () => {
  const st = (await api('POST', '/budget/envelopes/start', ann.token, { startMinor: 1_000_000, fromCategories: true })).body.data;
  assert.equal(st.started, true);
  assert.equal(st.toAssignMinor, 1_000_000);
  const food = st.envelopes.find((e: any) => e.categoryIds.includes(cat(ann, 'food')));
  const fun = st.envelopes.find((e: any) => e.categoryIds.includes(cat(ann, 'entertainment')));
  assert.equal((await api('POST', '/envelopes/assign', ann.token, { envelopeId: food.id, amountMinor: 2_000_000 })).body.error, 'not_enough_to_assign');
  await api('POST', '/envelopes/assign', ann.token, { envelopeId: food.id, amountMinor: 600_000 });
  await spend(ann, 'food', 250_000);
  let d = (await api('POST', '/envelopes/assign', ann.token, { envelopeId: fun.id, amountMinor: 400_000 })).body.data;
  assert.equal(d.toAssignMinor, 0);
  assert.equal(d.envelopes.find((e: any) => e.id === food.id).balanceMinor, 350_000);
  d = (await api('POST', '/envelopes/move', ann.token, { fromId: fun.id, toId: food.id, amountMinor: 100_000 })).body.data;
  assert.equal(d.envelopes.find((e: any) => e.id === food.id).balanceMinor, 450_000);
  assert.equal((await api('POST', '/envelopes/move', ann.token, { fromId: fun.id, toId: food.id, amountMinor: 999_999 })).body.error, 'not_enough_in_envelope');
  // Income after the start is there to assign.
  await earn(ann, 300_000);
  assert.equal((await api('GET', '/budget/envelopes', ann.token)).body.data.toAssignMinor, 300_000);
  // Removing an envelope gives its money back.
  await api('DELETE', `/envelopes/${fun.id}`, ann.token);
  assert.equal((await api('GET', '/budget/envelopes', ann.token)).body.data.toAssignMinor, 600_000);
});

test('jars: Six Jars split each income exactly; a jar change must keep 100%', async () => {
  const bob = await member(9302, 'Bob');
  const d = (await api('POST', '/budget/jars/start', bob.token, { preset: 'six', startMinor: 0 })).body.data;
  assert.deepEqual(d.envelopes.map((j: any) => [j.key, j.pct]), [
    ['necessities', 55],
    ['freedom', 10],
    ['longterm', 10],
    ['education', 10],
    ['play', 10],
    ['give', 5],
  ]);
  await earn(bob, 1_000_003);
  await spend(bob, 'cafe', 50_000);
  const j = (await api('GET', '/budget/jars', bob.token)).body.data.envelopes;
  assert.equal(j.reduce((s: number, x: any) => s + x.assignedMinor, 0), 1_000_003);
  assert.equal(j.find((x: any) => x.key === 'play').balanceMinor, 100_000 - 50_000);
  assert.equal((await api('PATCH', `/envelopes/${j[0].id}`, bob.token, { pct: 50 })).body.error, 'split_100');
  assert.equal((await api('GET', '/budget/jars', bob.token)).body.data.envelopes[0].pct, 55);
});

test('big known costs: Navruz gets its date; set aside; counted in safe to spend when switched on', async () => {
  const r = (await api('POST', '/bigcosts', ann.token, { kind: 'navruz', amountMinor: 3_000_000 })).body.item;
  assert.match(r.dueDate, /-03-21$/);
  assert.equal((await api('POST', '/bigcosts', ann.token, { kind: 'toy', amountMinor: 1 })).body.error, 'invalid');
  await api('POST', `/bigcosts/${r.id}/aside`, ann.token, { amountMinor: 1_000_000 });
  const list = (await api('GET', '/bigcosts', ann.token)).body;
  assert.equal(list.items[0].leftMinor, 2_000_000);
  assert.ok(list.monthlyMinor > 0);
  const before = (await api('GET', '/home', ann.token)).body.home.safe.committedMinor;
  await api('PATCH', '/budget/cfg', ann.token, { bigInSafe: true });
  const after = (await api('GET', '/home', ann.token)).body.home.safe.committedMinor;
  assert.equal(after - before, list.monthlyMinor);
  await api('PATCH', '/budget/cfg', ann.token, { bigInSafe: false });
});

test('wish list: wait, then the bot asks; “Skip” counts as not spent, “Buy” records it', async () => {
  const w1 = (await api('POST', '/wishes', ann.token, { name: 'Headphones', priceMinor: 120_000_000, waitDays: 30 })).body.wish;
  const w2 = (await api('POST', '/wishes', ann.token, { name: 'Jacket', priceMinor: 80_000_000, waitDays: 7 })).body.wish;
  const { db } = await getDb();
  await db.update(S.wishes).set({ decideOn: dayKey(new Date()) }).where(eq(S.wishes.userId, ann.me.id));
  resetCalls();
  const { wishReminders } = await import('../src/server/budgeting');
  assert.equal(await wishReminders(), 2);
  assert.equal(await wishReminders(), 0, 'asked once');
  assert.ok(callsOf('sendMessage').some((c) => /Headphones/.test(text(c))));
  await botUpdate(callback(9301, `ws:${w1.id}`));
  await botUpdate(callback(9301, `wb:${w2.id}`));
  await botUpdate(callback(9301, `wb:${w2.id}`)); // pressed twice: one purchase
  const l = (await api('GET', '/wishes', ann.token)).body;
  assert.equal(l.skippedYearMinor, 120_000_000);
  assert.equal(l.boughtYearMinor, 80_000_000);
  const ops = (await api('GET', '/operations?q=Jacket', ann.token)).body.items;
  assert.equal(ops.length, 1);
});

test('52-week challenge from 10 000 so’m: the bot reminds; “Done” marks the week', async () => {
  const c = (await api('POST', '/challenges', ann.token, { kind: 'week52' })).body.challenge;
  assert.equal(c.cfg.stepMinor, 1_000_000);
  await api('POST', '/challenges', ann.token, { kind: 'nospend', days: 7, allowed: [cat(ann, 'transport')] });
  resetCalls();
  const { week52Reminders } = await import('../src/server/budgeting');
  const noon = new Date(`${dayKey(new Date())}T12:00:00+05:00`);
  assert.equal(await week52Reminders(noon), 1);
  await botUpdate(callback(9301, `wk:${c.id}:1`));
  const list = (await api('GET', '/challenges', ann.token)).body.challenges;
  const w = list.find((x: any) => x.kind === 'week52');
  assert.deepEqual(w.marked, [1]);
  assert.equal(w.savedMinor, 1_000_000);
  assert.equal(w.totalMinor, 1_378_000_000);
  const ns = list.find((x: any) => x.kind === 'nospend');
  assert.equal(ns.todayClean, false); // Ann spent today (not on transport)
});

test('debt payoff plan: interest and minimums on a debt; both orders compared', async () => {
  await api('POST', '/debts', ann.token, { direction: 'i_owe', person: 'Bank card', amountMinor: 10_000_000, currency: 'UZS', interestPct: '36', minPaymentMinor: 500_000 });
  await api('POST', '/debts', ann.token, { direction: 'i_owe', person: 'Aziz', amountMinor: 2_000_000, currency: 'UZS' });
  assert.equal((await api('POST', '/debts', ann.token, { direction: 'i_owe', person: 'X', amountMinor: 1, currency: 'UZS', interestPct: 'abc' })).status, 400);
  await api('PATCH', '/budget/cfg', ann.token, { debtPlan: { monthlyMinor: 2_000_000, order: 'snowball' } });
  const p = (await api('GET', '/debtplan', ann.token)).body.plan;
  assert.equal(p.debts.length, 2);
  assert.equal(p.minimumsMinor, 500_000);
  assert.ok(p.snowball.ok && p.avalanche.ok);
  assert.ok(p.avalanche.totalInterestMinor < p.snowball.totalInterestMinor);
  assert.equal(p.chosen.order, 'snowball');
  assert.match(p.debtFreeMonth, /^\d{4}-\d{2}$/);
});

test("kids' jars: pocket money splits into Spend / Save / Give; the child spends from a jar", async () => {
  const { tickJob } = await import('../src/server/jobs');
  const mom = await member(9303, 'Malika');
  const kid = await member(9304, 'Kamola');
  const f = (await api('POST', '/circles', mom.token, { kind: 'family', name: 'Home' })).body.circle;
  await api('POST', `/invites/${(await api('POST', `/circles/${f.id}/invite`, mom.token, { role: 'child' })).body.invite.code}/accept`, kid.token);
  const kidM = (await api('GET', `/circles/${f.id}`, mom.token)).body.group.members.find((m: any) => m.userId === kid.me.id);
  const weekday = ((new Date(Date.now() + 5 * 3600000).getUTCDay() + 6) % 7) + 1;
  assert.equal((await api('POST', `/circles/${f.id}/allowance`, mom.token, { childMember: kidM.id, amountMinor: 5_000_001, period: 'weekly', dayNo: weekday, split: { spend: 50, save: 30, give: 30 } })).body.error, 'split_100');
  await api('POST', `/circles/${f.id}/allowance`, mom.token, { childMember: kidM.id, amountMinor: 5_000_001, period: 'weekly', dayNo: weekday, split: B.DEFAULT_KID_SPLIT });
  await tickJob();
  let p = (await api('GET', `/circles/${f.id}/pocket/${kidM.id}`, mom.token)).body;
  assert.equal(p.balanceMinor, 5_000_001);
  assert.deepEqual(p.jars, { spend: 2_750_001, save: 1_500_000, give: 750_000 });
  await api('POST', `/circles/${f.id}/pocket/${kidM.id}`, kid.token, { kind: 'spend', amountMinor: 500_000, jar: 'give', note: 'Sadaqa' });
  await api('POST', `/circles/${f.id}/pocket/${kidM.id}`, mom.token, { kind: 'give', amountMinor: 100_000, jar: 'save' });
  p = (await api('GET', `/circles/${f.id}/pocket/${kidM.id}`, kid.token)).body;
  assert.deepEqual(p.jars, { spend: 2_750_001, save: 1_600_000, give: 250_000 });
  assert.deepEqual(p.split, B.DEFAULT_KID_SPLIT);
  const kidView = (await api('GET', `/circles/${f.id}`, kid.token)).body.group;
  assert.deepEqual(kidView.pocket.jars, p.jars);
});
