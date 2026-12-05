import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, callsOf, OWNER_TG, login, resetCalls } from './helpers';

/** Analytics (personal and group) and Islamic finance inside groups. */
const { getDb } = await import('../src/db');
const S = await import('../src/db/schema');
const { eq } = await import('drizzle-orm');
const { insights } = await import('../src/server/insights');
const { checkQurbani, groupIslamicReminders } = await import('../src/server/groupIslamic');
const { nextHijriDate } = await import('../src/lib/hijri');

const owner = await login(OWNER_TG, { lang: 'en' });
async function member(id: number, first?: string) {
  const s = await login(id, { first, lang: 'en' });
  await api('POST', '/me/join', s.token, {});
  const r = (await api('GET', '/owner/people', owner.token)).body.requests.find((x: any) => x.telegramId === id);
  await api('POST', `/owner/requests/${r.id}`, owner.token, { approve: true });
  const { db } = await getDb();
  await db.update(S.users).set({ botStarted: true }).where(eq(S.users.id, s.me.id));
  const boot = (await api('GET', '/bootstrap', s.token)).body;
  return { ...s, cash: boot.accounts[0].id as number, cats: boot.categories as any[] };
}
const group = async (token: string, id: number) => (await api('GET', `/circles/${id}`, token)).body.group;
const join = async (owner: string, gid: number, who: string, body: Record<string, unknown> = {}) =>
  api('POST', `/invites/${(await api('POST', `/circles/${gid}/invite`, owner, body)).body.invite.code}/accept`, who);
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString();

test('insights: health score, cash flow, net worth, runway, subscriptions, unusual spending', async () => {
  const u = await member(7001, 'Nodira');
  const food = u.cats.find((c) => c.key === 'food').id;
  const salary = u.cats.find((c) => c.key === 'salary')?.id ?? null;
  // Four months of salary and food, plus the same "Netflix" payment each month.
  for (const m of [100, 70, 40, 10]) {
    await api('POST', '/operations', u.token, { type: 'income', amountMinor: 1_000_000_000, accountId: u.cash, categoryId: salary, occurredAt: daysAgo(m) });
    await api('POST', '/operations', u.token, { type: 'expense', amountMinor: 9_900_000, accountId: u.cash, categoryId: food, note: 'Netflix', occurredAt: daysAgo(m - 1) });
    for (let i = 2; i < 7; i++) await api('POST', '/operations', u.token, { type: 'expense', amountMinor: 10_000_000, accountId: u.cash, categoryId: food, note: 'Bozor', occurredAt: daysAgo(m - i) });
  }
  // One expense far bigger than usual for food.
  await api('POST', '/operations', u.token, { type: 'expense', amountMinor: 200_000_000, accountId: u.cash, categoryId: food, note: 'Wedding feast', occurredAt: new Date().toISOString() });
  const r = await api('GET', '/analytics/insights', u.token);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const ins = r.body.insights ?? r.body;
  assert.equal(ins.flow.length, 6);
  assert.equal(ins.netWorth.length, 6);
  assert.equal(ins.netWorth[5].total, ins.total); // the last point is today's total
  assert.ok(ins.health && ins.health.score >= 0 && ins.health.score <= 100);
  assert.ok(['savings', 'cushion', 'budgets', 'debt'].includes(ins.health.weakest));
  assert.ok(ins.runwayDays > 0);
  assert.ok(ins.subscriptions.some((s: any) => s.name === 'Netflix'));
  assert.ok(!ins.subscriptions.some((s: any) => s.name === 'Bozor')); // 5 a month is shopping, not a subscription
  assert.ok(ins.unusual.some((x: any) => x.note === 'Wedding feast'));
  assert.equal(ins.weekday.length, 7);
  // The same numbers come straight from the service.
  const { db } = await getDb();
  const [row] = await db.select().from(S.users).where(eq(S.users.id, u.me.id));
  assert.equal((await insights(row)).total, ins.total);
});

test('group stats: friends get who-pays and fairness; family stats are for adults only', async () => {
  const a = await member(7010, 'Aziz');
  const b = await member(7011, 'Bobur');
  const g = (await api('POST', '/circles', a.token, { kind: 'friends', name: 'Uni' })).body.circle;
  await join(a.token, g.id, b.token);
  const [ma, mb] = (await group(a.token, g.id)).members.map((m: any) => m.id);
  await api('POST', `/circles/${g.id}/splits`, a.token, { amountMinor: 300_000, paidBy: ma, note: 'Osh', shares: [{ memberId: ma }, { memberId: mb }] });
  await api('POST', `/circles/${g.id}/splits`, a.token, { amountMinor: 100_000, paidBy: ma, note: 'Tea', shares: [{ memberId: ma }, { memberId: mb }] });
  const s = (await api('GET', `/circles/${g.id}/stats`, b.token)).body.stats;
  assert.equal(s.kind, 'friends');
  assert.equal(s.total, 400_000);
  assert.equal(s.bills, 2);
  assert.equal(s.biggest.note, 'Osh');
  assert.equal(s.people[0].memberId, ma); // Aziz paid everything
  assert.equal(s.people.find((p: any) => p.memberId === ma).diff, 200_000);
  assert.ok(s.fairness < 100);
  // Not a member: not found.
  const stranger = await member(7012);
  assert.equal((await api('GET', `/circles/${g.id}/stats`, stranger.token)).status, 404);

  const mom = await member(7013, 'Malika');
  const kid = await member(7014, 'Kamola');
  const f = (await api('POST', '/circles', mom.token, { kind: 'family', name: 'Home' })).body.circle;
  await join(mom.token, f.id, kid.token, { role: 'child' });
  const acc = (await api('POST', `/circles/${f.id}/accounts`, mom.token, { name: 'Home cash' })).body.account;
  await api('POST', `/circles/${f.id}/ops`, mom.token, { accountId: acc.id, type: 'expense', amountMinor: 50_000_000, categoryKey: 'food' });
  const fs = (await api('GET', `/circles/${f.id}/stats`, mom.token)).body.stats;
  assert.equal(fs.kind, 'family');
  assert.equal(fs.people, 2);
  assert.equal(fs.perPerson, 25_000_000);
  assert.equal((await api('GET', `/circles/${f.id}/stats`, kid.token)).body.error, 'adults_only');
});

test('qurbani rule: a sheep for one, a cow or camel for up to 7 shares, equal shares only', () => {
  assert.doesNotThrow(() => checkQurbani('sheep', 'equal', [{}]));
  assert.throws(() => checkQurbani('sheep', 'equal', [{}, {}]), /qurbani_shares/);
  assert.doesNotThrow(() => checkQurbani('cow', 'equal', Array.from({ length: 7 }, () => ({}))));
  assert.throws(() => checkQurbani('cow', 'equal', Array.from({ length: 8 }, () => ({}))), /qurbani_shares/);
  assert.doesNotThrow(() => checkQurbani('camel', 'shares', [{ units: 3 }, { units: 4 }])); // one person may take several shares
  assert.throws(() => checkQurbani('cow', 'shares', [{ units: 4 }, { units: 4 }]), /qurbani_shares/);
  assert.throws(() => checkQurbani('cow', 'exact', [{}, {}]), /qurbani_mode/);
});

test('Islamic finance in friends groups: off by default, a sadaqa fund with rights, qurbani shares checked', async () => {
  const a = await member(7020, 'Aziz');
  const b = await member(7021, 'Bobur');
  const g = (await api('POST', '/circles', a.token, { kind: 'friends', name: 'Masjid friends' })).body.circle;
  await join(a.token, g.id, b.token);
  const [ma, mb] = (await group(a.token, g.id)).members.map((m: any) => m.id);
  // Off until the owner switches it on.
  assert.equal((await group(a.token, g.id)).features.islamic, false);
  assert.equal((await api('GET', `/circles/${g.id}/islamic`, a.token)).body.error, 'feature_off');
  assert.equal((await api('POST', `/circles/${g.id}/fund`, a.token, { kind: 'in', amountMinor: 100 })).body.error, 'feature_off');
  const cow = { amountMinor: 7_000_000_00, paidBy: ma, note: 'Cow', shares: [{ memberId: ma }, { memberId: mb }], qurbani: 'cow' };
  assert.equal((await api('POST', `/circles/${g.id}/splits`, a.token, cow)).body.error, 'feature_off');
  await api('PATCH', `/circles/${g.id}`, a.token, { features: { islamic: true } });

  // Everyone can put in; giving out needs "manage_fund" and can't go below zero.
  resetCalls();
  assert.equal((await api('POST', `/circles/${g.id}/fund`, b.token, { kind: 'in', amountMinor: 50_000_00, note: 'Juma' })).status, 200);
  assert.ok(callsOf('sendMessage').some((c) => c.params.chat_id === 7020 && /sadaqah fund/.test(String(c.params.text))));
  assert.equal((await api('POST', `/circles/${g.id}/fund`, b.token, { kind: 'out', amountMinor: 10_000_00, note: 'Medicine' })).body.error, 'no_right');
  assert.equal((await api('POST', `/circles/${g.id}/fund`, b.token, { kind: 'in', amountMinor: 100, memberId: ma })).body.error, 'no_right'); // only for yourself
  assert.equal((await api('POST', `/circles/${g.id}/fund`, a.token, { kind: 'out', amountMinor: 60_000_00, note: 'Too much' })).body.error, 'fund_low');
  const out = await api('POST', `/circles/${g.id}/fund`, a.token, { kind: 'out', amountMinor: 20_000_00, note: 'Medicine' });
  assert.equal(out.body.fund.balance, 30_000_00);
  // The giver can't take back money that is already partly given out.
  const gi = (await api('GET', `/circles/${g.id}/islamic`, b.token)).body.islamic;
  assert.equal(gi.fund.balance, 30_000_00);
  assert.deepEqual(gi.fund.givers, [{ memberId: mb, amountMinor: 50_000_00 }]);
  const inEntry = gi.fund.entries.find((e: any) => e.kind === 'in');
  assert.equal((await api('DELETE', `/circles/${g.id}/fund/${inEntry.id}`, b.token)).body.error, 'fund_low');
  const outEntry = gi.fund.entries.find((e: any) => e.kind === 'out');
  assert.equal((await api('DELETE', `/circles/${g.id}/fund/${outEntry.id}`, b.token)).body.error, 'no_right');
  assert.equal((await api('DELETE', `/circles/${g.id}/fund/${outEntry.id}`, a.token)).body.fund.balance, 50_000_00);
  // An admin given "manage_fund" can give out.
  await api('PATCH', `/circles/${g.id}/members/${mb}`, a.token, { admin: true, rights: { manage_fund: true } });
  assert.equal((await api('POST', `/circles/${g.id}/fund`, b.token, { kind: 'out', amountMinor: 1_000_00, note: 'Iftar' })).status, 200);

  // Qurbani: a cow for 2 friends is fine; 8 shares or a sheep for 2 is refused.
  const ok = await api('POST', `/circles/${g.id}/splits`, a.token, cow);
  assert.equal(ok.status, 200, JSON.stringify(ok.body));
  assert.equal((await api('POST', `/circles/${g.id}/splits`, a.token, { ...cow, mode: 'shares', shares: [{ memberId: ma, units: 5 }, { memberId: mb, units: 3 }] })).body.error, 'qurbani_shares');
  assert.equal((await api('POST', `/circles/${g.id}/splits`, a.token, { ...cow, qurbani: 'sheep' })).body.error, 'qurbani_shares');
  assert.equal((await api('PATCH', `/circles/${g.id}/splits/${ok.body.split.id}`, a.token, { ...cow, qurbani: 'sheep' })).body.error, 'qurbani_shares');
  const q = (await api('GET', `/circles/${g.id}/islamic`, a.token)).body.islamic.qurbani;
  assert.deepEqual(q.map((x: any) => [x.animal, x.shares]), [['cow', 2]]);
  // Group settings for Islamic finance need "edit_group".
  assert.equal((await api('PATCH', `/circles/${g.id}/islamic`, b.token, { fundGoalMinor: 100 })).body.error, 'no_right');
  assert.equal((await api('PATCH', `/circles/${g.id}/islamic`, a.token, { fundGoalMinor: 1_000_000_00, fundName: 'Ramadan fund' })).body.settings.fundName, 'Ramadan fund');
});

test('Islamic finance in a family: zakat al-fitr for everyone, giving categories, reminders before Eid', async () => {
  const mom = await member(7030, 'Malika');
  const dad = await member(7031, 'Davron');
  const kid = await member(7032, 'Kamola');
  const f = (await api('POST', '/circles', mom.token, { kind: 'family', name: 'Our home' })).body.circle;
  await join(mom.token, f.id, dad.token);
  await join(mom.token, f.id, kid.token, { role: 'child' });
  await api('POST', `/circles/${f.id}/members`, mom.token, { name: 'Grandma' }); // names-only members count for fitr too
  const acc = (await api('POST', `/circles/${f.id}/accounts`, mom.token, { name: 'Home cash' })).body.account;
  // Giving categories only once Islamic finance is on.
  assert.equal((await api('POST', `/circles/${f.id}/ops`, dad.token, { accountId: acc.id, type: 'expense', amountMinor: 1000, categoryKey: 'sadaqa' })).status, 400);
  await api('PATCH', `/circles/${f.id}`, mom.token, { features: { islamic: true } });
  await api('PATCH', `/circles/${f.id}/islamic`, mom.token, { fitrPerPersonMinor: 15_000_00 });
  await api('POST', `/circles/${f.id}/ops`, dad.token, { accountId: acc.id, type: 'expense', amountMinor: 30_000_00, categoryKey: 'fitr' });
  await api('POST', `/circles/${f.id}/ops`, dad.token, { accountId: acc.id, type: 'expense', amountMinor: 5_000_00, categoryKey: 'sadaqa' });
  const gi = (await api('GET', `/circles/${f.id}/islamic`, mom.token)).body.islamic;
  assert.equal(gi.kind, 'family');
  assert.equal(gi.fitr.people, 4);
  assert.equal(gi.fitr.total, 60_000_00);
  assert.equal(gi.giving.byKey.sadaqa, 5_000_00);
  assert.equal(gi.giving.total, 35_000_00);
  // A child sees the calendar and the fund, never the family's money.
  const kidView = (await api('GET', `/circles/${f.id}/islamic`, kid.token)).body.islamic;
  assert.equal(kidView.giving, null);
  assert.equal(kidView.fitr.paid, 0);
  // Household size can be set by hand.
  await api('PATCH', `/circles/${f.id}/islamic`, mom.token, { fitrPeople: 6 });
  assert.equal((await api('GET', `/circles/${f.id}/islamic`, mom.token)).body.islamic.fitr.total, 90_000_00);

  // The day before Eid al-Fitr: adults get the family's fitr reminder (children don't), once.
  const eid = nextHijriDate(10, 1, new Date())!;
  const eve = new Date(eid.getTime() - 86400000);
  resetCalls();
  await groupIslamicReminders(eve);
  const to = callsOf('sendMessage').filter((c) => /Zakat al-fitr for the «Our home» family/.test(String(c.params.text))).map((c) => c.params.chat_id);
  assert.ok(to.includes(7030) && to.includes(7031));
  assert.ok(!to.includes(7032));
  resetCalls();
  await groupIslamicReminders(eve);
  assert.equal(callsOf('sendMessage').filter((c) => /Our home/.test(String(c.params.text))).length, 0);
});
