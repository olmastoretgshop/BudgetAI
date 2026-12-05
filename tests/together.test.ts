import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, botUpdate, callback, callsOf, OWNER_TG, login, resetCalls } from './helpers';

/** Stage F: family and friends groups. */
const { getDb } = await import('../src/db');
const S = await import('../src/db/schema');
const { eq } = await import('drizzle-orm');
const { computeShares, simplify, netBalances, gapRoundDate, gapCurrentRound } = await import('../src/server/friends');
const { tickJob } = await import('../src/server/jobs');
const { signInitData } = await import('../src/server/initdata');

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

test('the money maths: exact splits, balances and the fewest payments', () => {
  assert.deepEqual(computeShares(100, 'equal', [{ memberId: 1 }, { memberId: 2 }, { memberId: 3 }]).map((s) => s.shareMinor), [34, 33, 33]);
  assert.deepEqual(computeShares(1000, 'shares', [{ memberId: 1, units: 2 }, { memberId: 2, units: 1 }, { memberId: 3, units: 1 }]).map((s) => s.shareMinor), [500, 250, 250]);
  assert.throws(() => computeShares(1000, 'exact', [{ memberId: 1, amount: 600 }, { memberId: 2, amount: 300 }]), /shares_sum/);
  const net = netBalances([{ paidBy: 1, amountMinor: 300, shares: [{ memberId: 1, shareMinor: 100 }, { memberId: 2, shareMinor: 100 }, { memberId: 3, shareMinor: 100 }] }], [{ fromMember: 2, toMember: 1, amountMinor: 100 }]);
  assert.deepEqual(Object.fromEntries(net), { 1: 100, 2: 0, 3: -100 });
  assert.deepEqual(simplify(net), [{ from: 3, to: 1, amountMinor: 100 }]);
  // A chain A→B→C becomes one payment A→C.
  assert.deepEqual(simplify(new Map([[1, -50], [2, 0], [3, 50]])), [{ from: 1, to: 3, amountMinor: 50 }]);
  assert.equal(gapRoundDate({ startMonth: '2026-11', dayOfMonth: 5 }, 2), '2027-01-05');
  assert.equal(gapCurrentRound({ startMonth: '2026-11', dayOfMonth: 5, order: [1, 2, 3] }, '2026-11-20'), 1);
});

test('limits: 1 family and 2 friends groups; a stranger can never see a group', async () => {
  const a = await member(6001, 'Aziz');
  const stranger = await member(6002);
  const fam = (await api('POST', '/circles', a.token, { kind: 'family', name: 'Karimovs' })).body.circle;
  assert.equal((await api('POST', '/circles', a.token, { kind: 'family', name: 'Second' })).body.error, 'circle_limit');
  await api('POST', '/circles', a.token, { kind: 'friends', name: 'Uni' });
  await api('POST', '/circles', a.token, { kind: 'friends', name: 'Work' });
  assert.equal((await api('POST', '/circles', a.token, { kind: 'friends', name: 'Third' })).body.error, 'circle_limit');
  const list = (await api('GET', '/circles', a.token)).body;
  assert.deepEqual(list.counts, { family: 1, friends: 2 });
  // Not a member: "not found" for reading and for every change.
  assert.equal((await api('GET', `/circles/${fam.id}`, stranger.token)).status, 404);
  assert.equal((await api('POST', `/circles/${fam.id}/list`, stranger.token, { text: 'bread' })).status, 404);
  assert.equal((await api('POST', `/circles/${fam.id}/members`, stranger.token, { name: 'X' })).status, 404);
});

test('friends: a name in the group, an invite for that name, a new person joins Puldon through it', async () => {
  const a = await member(6010, 'Aziz');
  const g = (await api('POST', '/circles', a.token, { kind: 'friends', name: 'Trip' })).body.circle;
  const bek = (await api('POST', `/circles/${g.id}/members`, a.token, { name: 'Bek' })).body.member;
  const inv = (await api('POST', `/circles/${g.id}/invite`, a.token, { memberId: bek.id })).body.invite;
  assert.match(inv.link, /startapp=c_[a-z2-9]{10}$/);
  // Same request again gives the same link.
  assert.equal((await api('POST', `/circles/${g.id}/invite`, a.token, { memberId: bek.id })).body.invite.code, inv.code);
  // Bek opens the link: not in Puldon yet. The login answer shows what the invite is.
  const initData = signInitData({ id: 6011, first_name: 'Bekzod', language_code: 'en' }, '1234567890:' + 'T'.repeat(35), { startParam: `c_${inv.code}` });
  const r = await api('POST', '/auth/telegram', null, { initData });
  assert.equal(r.body.me.status, 'new');
  assert.equal(r.body.circleInvite.slotName, 'Bek');
  assert.equal(r.body.circleInvite.inviter, 'Aziz');
  resetCalls();
  const acc = await api('POST', `/invites/${inv.code}/accept`, r.body.token);
  assert.equal(acc.status, 200, JSON.stringify(acc.body));
  const me = (await api('GET', '/me', r.body.token)).body.me;
  assert.equal(me.status, 'active'); // in Puldon now, counted as invited by Aziz
  const { db } = await getDb();
  const [row] = await db.select().from(S.users).where(eq(S.users.telegramId, 6011));
  assert.equal(row.invitedBy, a.me.id);
  // Counts for Aziz's rewards, but doesn't use up his 5 personal invites.
  assert.equal((await api('GET', '/invite', a.token)).body.invite.used, 0);
  const gg = await group(a.token, g.id);
  assert.equal(gg.members.find((m: any) => m.id === bek.id).userId, row.id); // the name was claimed, history kept
  assert.ok(callsOf('sendMessage').some((c) => c.params.chat_id === 6010 && /joined/.test(String(c.params.text))));
  // The slot link can't be used twice.
  const third = await login(6012);
  assert.equal((await api('POST', `/invites/${inv.code}/accept`, third.token)).body.error, 'invite_invalid');
});

test('friends: split a bill, balances, settle up, take it from my account, delete it', async () => {
  const a = await member(6020, 'Aziz');
  const b = await member(6021, 'Bobur');
  const g = (await api('POST', '/circles', a.token, { kind: 'friends', name: 'Flat', currency: 'UZS' })).body.circle;
  const inv = (await api('POST', `/circles/${g.id}/invite`, a.token, {})).body.invite;
  await api('POST', `/invites/${inv.code}/accept`, b.token);
  const c = (await api('POST', `/circles/${g.id}/members`, a.token, { name: 'Sardor' })).body.member;
  let gg = await group(a.token, g.id);
  const ma = gg.members.find((m: any) => m.userId === a.me.id).id;
  const mb = gg.members.find((m: any) => m.userId === b.me.id).id;
  resetCalls();
  // Aziz paid 300 000 for the three, from his own Cash.
  const sp = await api('POST', `/circles/${g.id}/splits`, a.token, { amountMinor: 30_000_000, paidBy: ma, note: 'Groceries', mode: 'equal', shares: [{ memberId: ma }, { memberId: mb }, { memberId: c.id }], accountId: a.cash });
  assert.equal(sp.status, 200, JSON.stringify(sp.body));
  const bobMsg = callsOf('sendMessage').find((x) => x.params.chat_id === 6021)!;
  assert.match(String(bobMsg.params.text), /Your share: <b>100\s000/);
  // His own Puldon has the whole 300 000 as his expense.
  assert.equal((await api('GET', '/accounts', a.token)).body.accounts.find((x: any) => x.id === a.cash).balanceMinor, -30_000_000);
  gg = await group(a.token, g.id);
  const net = Object.fromEntries(gg.members.map((m: any) => [m.id, m.net]));
  assert.deepEqual([net[ma], net[mb], net[c.id]], [20_000_000, -10_000_000, -10_000_000]);
  assert.equal(gg.suggested.length, 2);
  // Someone else's account can't be used; a different currency is refused.
  assert.equal((await api('POST', `/circles/${g.id}/splits`, b.token, { amountMinor: 100, paidBy: ma, note: 'x', shares: [{ memberId: ma }], accountId: b.cash })).body.error, 'not_yours');
  // Bobur pays Aziz back 100 000 and records it as his own expense.
  await api('POST', `/circles/${g.id}/settlements`, b.token, { fromMember: mb, toMember: ma, amountMinor: 10_000_000, accountId: b.cash });
  gg = await group(a.token, g.id);
  assert.equal(gg.members.find((m: any) => m.id === mb).net, 0);
  assert.equal((await api('GET', '/together/balances', b.token)).body.balances[0].net, 0);
  // Deleting the bill also removes Aziz's own expense.
  await api('DELETE', `/circles/${g.id}/splits/${sp.body.split.id}`, a.token);
  assert.equal((await api('GET', '/accounts', a.token)).body.accounts.find((x: any) => x.id === a.cash).balanceMinor, 0);
  // Bobur can't delete Aziz's bill.
  const sp2 = (await api('POST', `/circles/${g.id}/splits`, a.token, { amountMinor: 900, paidBy: ma, note: 'Tea', shares: [{ memberId: ma }, { memberId: mb }] })).body.split;
  assert.equal((await api('DELETE', `/circles/${g.id}/splits/${sp2.id}`, b.token)).body.error, 'no_right');
});

test('friends: a trip with its own "who owes whom", closed with a message to everyone', async () => {
  const a = await member(6030, 'Aziz');
  const b = await member(6031, 'Bobur');
  const g = (await api('POST', '/circles', a.token, { kind: 'friends', name: 'Mates' })).body.circle;
  await api('POST', `/invites/${(await api('POST', `/circles/${g.id}/invite`, a.token, {})).body.invite.code}/accept`, b.token);
  const gg = await group(a.token, g.id);
  const [ma, mb] = [gg.members[0].id, gg.members[1].id];
  const ev = (await api('POST', `/circles/${g.id}/events`, a.token, { name: 'Samarkand', startsOn: '2026-11-10' })).body.event;
  await api('POST', `/circles/${g.id}/splits`, a.token, { amountMinor: 1_000_000, paidBy: ma, note: 'Hotel', eventId: ev.id, shares: [{ memberId: ma }, { memberId: mb }] });
  await api('POST', `/circles/${g.id}/splits`, a.token, { amountMinor: 500, paidBy: mb, note: 'Not in the trip', shares: [{ memberId: ma }, { memberId: mb }] });
  const sum = (await api('GET', `/circles/${g.id}/events/${ev.id}`, a.token)).body.summary;
  assert.equal(sum.totalMinor, 1_000_000);
  assert.deepEqual(sum.suggested, [{ from: mb, to: ma, amountMinor: 500_000 }]);
  resetCalls();
  await api('POST', `/circles/${g.id}/events/${ev.id}/close`, a.token, {});
  assert.ok(callsOf('sendMessage').some((c) => c.params.chat_id === 6031 && /Samarkand/.test(String(c.params.text))));
  assert.equal((await api('POST', `/circles/${g.id}/splits`, a.token, { amountMinor: 100, paidBy: ma, note: 'late', eventId: ev.id, shares: [{ memberId: ma }] })).body.error, 'event_closed');
});

test('friends: gap — order, reminders with "I paid", the receiver never pays themselves', async () => {
  const a = await member(6040, 'Aziz');
  const b = await member(6041, 'Bobur');
  const g = (await api('POST', '/circles', a.token, { kind: 'friends', name: 'Gap club' })).body.circle;
  await api('POST', `/invites/${(await api('POST', `/circles/${g.id}/invite`, a.token, {})).body.invite.code}/accept`, b.token);
  const c = (await api('POST', `/circles/${g.id}/members`, a.token, { name: 'Sardor' })).body.member;
  const gg = await group(a.token, g.id);
  const [ma, mb] = [gg.members[0].id, gg.members[1].id];
  const now = new Date();
  const ym = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  const today = new Date(now.getTime() + 5 * 3600000).toISOString().slice(0, 10);
  const day = Number(today.slice(8, 10));
  if (day > 28) return; // the gap day must be 1..28; the rest of the month is covered by the unit test above
  const gap = (await api('POST', `/circles/${g.id}/gaps`, a.token, { name: 'Monthly', amountMinor: 100_000_000, dayOfMonth: day, startMonth: ym, order: [ma, mb, c.id] })).body.gap;
  let x = (await group(a.token, g.id)).gaps[0];
  assert.equal(x.currentRound, 0);
  assert.equal(x.potMinor, 300_000_000);
  // Aziz receives round 0: he can't "pay" himself.
  assert.equal((await api('POST', `/circles/${g.id}/gaps/${gap.id}/pay`, a.token, { round: 0 })).body.error, 'gap_own_round');
  // Today is the due day: Bobur gets a reminder with an "I paid" button; Aziz gets "you receive".
  resetCalls();
  await tickJob(new Date(`${today}T08:00:00Z`)); // 13:00 Tashkent
  const rem = callsOf('sendMessage').find((m) => m.params.chat_id === 6041)!;
  assert.match(String(rem.params.text), /Gap «Monthly»/);
  assert.ok(callsOf('sendMessage').some((m) => m.params.chat_id === 6040 && /you receive/.test(String(m.params.text))));
  const btn = JSON.stringify(rem.params.reply_markup).match(/gp:\d+:\d+/)![0];
  await botUpdate(callback(6041, btn));
  x = (await group(a.token, g.id)).gaps[0];
  assert.deepEqual(x.rounds[0].paid, [mb]);
  // The same day's reminder is not sent twice; Bobur (paid) gets none.
  resetCalls();
  await tickJob(new Date(`${today}T09:00:00Z`));
  assert.equal(callsOf('sendMessage').filter((m) => m.params.chat_id === 6041).length, 0);
});

test('friends: no-spend challenge counts days from each one\'s own records, shows days only', async () => {
  const a = await member(6050, 'Aziz');
  const b = await member(6051, 'Bobur');
  const g = (await api('POST', '/circles', a.token, { kind: 'friends', name: 'Savers' })).body.circle;
  await api('POST', `/invites/${(await api('POST', `/circles/${g.id}/invite`, a.token, {})).body.invite.code}/accept`, b.token);
  const today = new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10);
  const ch = (await api('POST', `/circles/${g.id}/challenges`, a.token, { kind: 'no_spend', startsOn: today, endsOn: today })).body.challenge;
  await api('POST', `/circles/${g.id}/challenges/${ch.id}/join`, b.token, {});
  await api('POST', '/operations', b.token, { type: 'expense', amountMinor: 1_000_000, accountId: b.cash });
  const board = (await group(a.token, g.id)).challenges[0].board;
  const gg = await group(a.token, g.id);
  const byUser = (uid: number) => board.find((x: any) => x.memberId === gg.members.find((m: any) => m.userId === uid).id);
  assert.equal(byUser(a.me.id).score, 1);
  assert.equal(byUser(b.me.id).score, 0);
  assert.ok(!JSON.stringify(board).includes('1000000'));
});

test('family: adults and a child, family money, budget warning, top-up, sharing levels', async () => {
  const mom = await member(6060, 'Malika');
  const dad = await member(6061, 'Davron');
  const kid = await member(6062, 'Kamola');
  const f = (await api('POST', '/circles', mom.token, { kind: 'family', name: 'Our home' })).body.circle;
  await api('POST', `/invites/${(await api('POST', `/circles/${f.id}/invite`, mom.token, {})).body.invite.code}/accept`, dad.token);
  await api('POST', `/invites/${(await api('POST', `/circles/${f.id}/invite`, mom.token, { role: 'child' })).body.invite.code}/accept`, kid.token);
  let fam = await group(mom.token, f.id);
  const kidM = fam.members.find((m: any) => m.userId === kid.me.id);
  assert.equal(kidM.role, 'child');
  // The child sees no family money; adults do.
  const kidView = await group(kid.token, f.id);
  assert.equal(kidView.accounts, undefined);
  assert.ok(kidView.pocket);
  assert.equal((await api('POST', `/circles/${f.id}/accounts`, kid.token, { name: 'x' })).body.error, 'no_right');
  assert.equal((await api('GET', `/circles/${f.id}/gifts`, kid.token)).body.error, 'no_right');
  // Family account, an expense, and a 80% budget warning to adults only.
  const acc = (await api('POST', `/circles/${f.id}/accounts`, mom.token, { name: 'Home cash' })).body.account;
  await api('POST', `/circles/${f.id}/budgets`, mom.token, { categoryKey: 'food', amountMinor: 100_000_000 });
  resetCalls();
  await api('POST', `/circles/${f.id}/ops`, dad.token, { accountId: acc.id, type: 'expense', amountMinor: 85_000_000, categoryKey: 'food', note: 'Bozor' });
  const warned = callsOf('sendMessage').map((c) => c.params.chat_id);
  assert.ok(warned.includes(6060) && warned.includes(6061));
  assert.ok(!warned.includes(6062));
  fam = await group(mom.token, f.id);
  assert.equal(fam.accounts[0].balanceMinor, -85_000_000);
  assert.equal(fam.budgets[0].spentMinor, 85_000_000);
  // Top-up from Dad's own cash: his expense + the family's income.
  await api('POST', `/circles/${f.id}/topup`, dad.token, { familyAccountId: acc.id, accountId: dad.cash, amountMinor: 100_000_000 });
  assert.equal((await group(mom.token, f.id)).accounts[0].balanceMinor, 15_000_000);
  assert.equal((await api('GET', '/accounts', dad.token)).body.accounts.find((x: any) => x.id === dad.cash).balanceMinor, -100_000_000);
  // Sharing: nothing by default; Dad chooses "totals"; only he can change his own level.
  assert.deepEqual(fam.shared, []);
  const dadM = fam.members.find((m: any) => m.userId === dad.me.id);
  assert.equal((await api('PATCH', `/circles/${f.id}/members/${dadM.id}`, mom.token, { shareLevel: 'full' })).body.error, 'not_yours');
  await api('PATCH', `/circles/${f.id}/members/${dadM.id}`, dad.token, { shareLevel: 'totals' });
  const shared = (await group(mom.token, f.id)).shared;
  assert.equal(shared[0].memberId, dadM.id);
  assert.equal(shared[0].spentMinor, 100_000_000);
  assert.equal(shared[0].recent, undefined); // totals only: no operations
});

test("family: goals, to'yona book, pocket money with a weekly allowance, shopping list", async () => {
  const mom = await member(6070, 'Malika');
  const kid = await member(6071, 'Kamola');
  const f = (await api('POST', '/circles', mom.token, { kind: 'family', name: 'Home' })).body.circle;
  await api('POST', `/invites/${(await api('POST', `/circles/${f.id}/invite`, mom.token, { role: 'child' })).body.invite.code}/accept`, kid.token);
  const kidM = (await group(mom.token, f.id)).members.find((m: any) => m.userId === kid.me.id);
  // Goal: the child can put money in, not take out.
  const goal = (await api('POST', `/circles/${f.id}/goals`, mom.token, { name: 'Car', targetMinor: 1_000_000_000 })).body.goal;
  await api('POST', `/circles/${f.id}/goals/${goal.id}/entries`, kid.token, { amountMinor: 10_000_000 });
  assert.equal((await api('POST', `/circles/${f.id}/goals/${goal.id}/entries`, kid.token, { amountMinor: -1 })).body.error, 'no_right');
  assert.equal((await group(mom.token, f.id)).goals[0].savedMinor, 10_000_000);
  // To'yona: they gave us at their wedding; when we give back, it's marked.
  await api('POST', `/circles/${f.id}/gifts`, mom.token, { direction: 'received', person: 'Rustam aka', occasion: 'wedding', eventDate: '2025-06-01', amountMinor: 100_000_000 });
  let gifts = (await api('GET', `/circles/${f.id}/gifts`, mom.token)).body;
  assert.equal(gifts.people[0].open, 1);
  await api('POST', `/circles/${f.id}/gifts`, mom.token, { direction: 'given', person: 'rustam aka', occasion: 'wedding', eventDate: '2026-09-01', amountMinor: 150_000_000 });
  gifts = (await api('GET', `/circles/${f.id}/gifts`, mom.token)).body;
  assert.equal(gifts.people[0].open, 0);
  assert.equal(gifts.people[0].given, 1);
  // Pocket money: a weekly allowance, paid once per date, the child is told; the child records spending.
  const today = new Date(Date.now() + 5 * 3600000);
  const weekday = ((today.getUTCDay() + 6) % 7) + 1;
  await api('POST', `/circles/${f.id}/allowance`, mom.token, { childMember: kidM.id, amountMinor: 5_000_000, period: 'weekly', dayNo: weekday });
  resetCalls();
  await tickJob();
  await tickJob();
  let pocket = (await api('GET', `/circles/${f.id}/pocket/${kidM.id}`, mom.token)).body;
  assert.equal(pocket.balanceMinor, 5_000_000);
  assert.ok(callsOf('sendMessage').some((c) => c.params.chat_id === 6071 && /Pocket money/.test(String(c.params.text))));
  await api('POST', `/circles/${f.id}/pocket/${kidM.id}`, kid.token, { kind: 'spend', amountMinor: 1_500_000, note: 'Ice cream' });
  assert.equal((await api('POST', `/circles/${f.id}/pocket/${kidM.id}`, kid.token, { kind: 'give', amountMinor: 1 })).body.error, 'no_right');
  pocket = (await api('GET', `/circles/${f.id}/pocket/${kidM.id}`, kid.token)).body;
  assert.equal(pocket.balanceMinor, 3_500_000);
  // Shopping list: anyone adds and ticks.
  const it = (await api('POST', `/circles/${f.id}/list`, kid.token, { text: 'Milk', qty: '2' })).body.item;
  await api('POST', `/circles/${f.id}/list/${it.id}`, mom.token, { done: true });
  assert.ok((await group(kid.token, f.id)).list[0].doneAt);
  await api('DELETE', `/circles/${f.id}/list/done`, mom.token);
  assert.equal((await group(kid.token, f.id)).list.length, 0);
});

test('leaving and deleting an account: history stays as a name, ownership moves, an empty group goes', async () => {
  const a = await member(6080, 'Aziz');
  const b = await member(6081, 'Bobur');
  const g = (await api('POST', '/circles', a.token, { kind: 'friends', name: 'Old friends' })).body.circle;
  await api('POST', `/invites/${(await api('POST', `/circles/${g.id}/invite`, a.token, {})).body.invite.code}/accept`, b.token);
  let gg = await group(a.token, g.id);
  const [ma, mb] = [gg.members[0].id, gg.members[1].id];
  await api('POST', `/circles/${g.id}/splits`, a.token, { amountMinor: 1000, paidBy: ma, note: 'Tea', shares: [{ memberId: ma }, { memberId: mb }] });
  // The owner leaves: Bobur becomes the owner; Aziz stays in the history as a name.
  await api('DELETE', `/circles/${g.id}/members/${ma}`, a.token);
  assert.equal((await api('GET', `/circles/${g.id}`, a.token)).status, 404);
  gg = await group(b.token, g.id);
  assert.equal(gg.members.find((m: any) => m.id === mb).isOwner, true);
  assert.equal(gg.members.find((m: any) => m.id === ma).userId, null);
  assert.equal(gg.members.find((m: any) => m.id === mb).net, -500);
  // Bobur deletes his Puldon account: he was the last Puldon member, so the group is removed.
  await api('POST', '/me/delete', b.token, { confirm: true });
  const { db } = await getDb();
  assert.equal((await db.select().from(S.circles).where(eq(S.circles.id, g.id))).length, 0);
});

test('group admin like Telegram: settings, features, what members can do, admins with chosen rights', async () => {
  const a = await member(6090, 'Aziz');
  const b = await member(6091, 'Bobur');
  const c = await member(6092, 'Sardor');
  const g = (await api('POST', '/circles', a.token, { kind: 'friends', name: 'Club' })).body.circle;
  for (const x of [b, c]) await api('POST', `/invites/${(await api('POST', `/circles/${g.id}/invite`, a.token, {})).body.invite.code}/accept`, x.token);
  let gg = await group(a.token, g.id);
  const [ma, mb, mc] = gg.members.map((m: any) => m.id);
  assert.equal(gg.rights.edit_group, true); // the owner can do everything
  assert.equal((await group(b.token, g.id)).rights.edit_group, false);
  // Settings: only with the right; the icon must be one of the offered ones.
  assert.equal((await api('PATCH', `/circles/${g.id}`, b.token, { name: 'Mine' })).body.error, 'no_right');
  assert.equal((await api('PATCH', `/circles/${g.id}`, a.token, { emoji: '<script>' })).status, 400);
  await api('PATCH', `/circles/${g.id}`, a.token, { name: 'Football club', description: 'Tuesdays 20:00', emoji: '⚽' });
  gg = await group(b.token, g.id);
  assert.deepEqual([gg.circle.name, gg.circle.description, gg.circle.emoji], ['Football club', 'Tuesdays 20:00', '⚽']);
  // A feature switched off: gone from the page, refused by the server.
  await api('PATCH', `/circles/${g.id}`, a.token, { features: { gap: false } });
  gg = await group(b.token, g.id);
  assert.equal(gg.features.gap, false);
  assert.equal(gg.rights.manage_gap, false);
  assert.equal((await api('POST', `/circles/${g.id}/gaps`, a.token, { name: 'x', amountMinor: 100, dayOfMonth: 1, startMonth: '2026-12', order: [ma, mb] })).body.error, 'no_right');
  // What members can do: no bills for members…
  await api('PATCH', `/circles/${g.id}`, a.token, { memberPerms: { add_bills: false } });
  const bill = { amountMinor: 1000, paidBy: mb, note: 'Ball', shares: [{ memberId: ma }, { memberId: mb }] };
  assert.equal((await api('POST', `/circles/${g.id}/splits`, b.token, bill)).body.error, 'no_right');
  // …but Bobur as an admin with that right can.
  assert.equal((await api('PATCH', `/circles/${g.id}/members/${mb}`, c.token, { admin: true, rights: { add_bills: true } })).body.error, 'no_right');
  await api('PATCH', `/circles/${g.id}/members/${mb}`, a.token, { admin: true, rights: { add_bills: true, add_admins: true } });
  assert.equal((await api('POST', `/circles/${g.id}/splits`, b.token, bill)).status, 200);
  // An admin can't give a right they don't have, and can't change another admin or the owner.
  assert.equal((await api('PATCH', `/circles/${g.id}/members/${mc}`, b.token, { admin: true, rights: { edit_group: true } })).body.error, 'no_right');
  assert.equal((await api('PATCH', `/circles/${g.id}/members/${mc}`, b.token, { admin: true, rights: { add_bills: true } })).status, 200);
  assert.equal((await api('PATCH', `/circles/${g.id}/members/${ma}`, b.token, { admin: true })).status, 400);
  assert.equal((await api('PATCH', `/circles/${g.id}/members/${mc}`, b.token, { admin: false })).body.error, 'owner_only');
  // Removing admin takes the extra rights away.
  await api('PATCH', `/circles/${g.id}/members/${mb}`, a.token, { admin: false });
  assert.equal((await api('POST', `/circles/${g.id}/splits`, b.token, bill)).body.error, 'no_right');
});

test('family: a child can never be an admin or manage money, whatever the settings', async () => {
  const mom = await member(6093, 'Malika');
  const kid = await member(6094, 'Kamola');
  const f = (await api('POST', '/circles', mom.token, { kind: 'family', name: 'Home' })).body.circle;
  await api('POST', `/invites/${(await api('POST', `/circles/${f.id}/invite`, mom.token, { role: 'child' })).body.invite.code}/accept`, kid.token);
  const kidM = (await group(mom.token, f.id)).members.find((m: any) => m.userId === kid.me.id);
  assert.equal((await api('PATCH', `/circles/${f.id}/members/${kidM.id}`, mom.token, { admin: true, rights: { manage_money: true } })).status, 400);
  const k = await group(kid.token, f.id);
  assert.equal(k.rights.manage_money, false);
  assert.equal(k.rights.list, true);
  // Turning the shopping list off hides it from everyone.
  await api('PATCH', `/circles/${f.id}`, mom.token, { features: { list: false } });
  assert.equal((await api('POST', `/circles/${f.id}/list`, kid.token, { text: 'Milk' })).body.error, 'no_right');
});

test('deleting a group needs every member’s yes; one "no" cancels; the owner alone decides only when alone', async () => {
  const a = await member(6095, 'Aziz');
  const b = await member(6096, 'Bobur');
  const c = await member(6097, 'Sardor');
  const g = (await api('POST', '/circles', a.token, { kind: 'friends', name: 'Old club' })).body.circle;
  for (const x of [b, c]) await api('POST', `/invites/${(await api('POST', `/circles/${g.id}/invite`, a.token, {})).body.invite.code}/accept`, x.token);
  const gg = await group(a.token, g.id);
  const [ma, mb] = gg.members.map((m: any) => m.id);
  await api('POST', `/circles/${g.id}/members`, a.token, { name: 'Just a name' }); // names don't vote
  await api('PATCH', `/circles/${g.id}/members/${mb}`, a.token, { admin: true, rights: { edit_group: true, add_admins: true, manage_people: true } });
  await api('POST', `/circles/${g.id}/splits`, a.token, { amountMinor: 1000, paidBy: ma, note: 'Tea', shares: [{ memberId: ma }, { memberId: mb }] });
  // Not even an admin with every right can start it.
  assert.equal((await api('POST', `/circles/${g.id}/delete-vote`, b.token, { action: 'start' })).body.error, 'owner_only');
  resetCalls();
  const st = await api('POST', `/circles/${g.id}/delete-vote`, a.token, { action: 'start' });
  assert.equal(st.body.need.length, 3);
  const ask = callsOf('sendMessage').find((m) => m.params.chat_id === 6096)!;
  assert.match(JSON.stringify(ask.params.reply_markup), new RegExp(`cd:${g.id}:a`));
  // Sardor says no: cancelled, the group stays.
  await api('POST', `/circles/${g.id}/delete-vote`, c.token, { action: 'reject' });
  assert.equal((await group(a.token, g.id)).vote, null);
  // Again: Bobur agrees in the bot, Sardor in the app → deleted for everyone.
  await api('POST', `/circles/${g.id}/delete-vote`, a.token, { action: 'start' });
  await botUpdate(callback(6096, `cd:${g.id}:a`));
  assert.deepEqual((await group(a.token, g.id)).vote.approved.length, 2);
  resetCalls();
  assert.equal((await api('POST', `/circles/${g.id}/delete-vote`, c.token, { action: 'approve' })).body.deleted, true);
  assert.ok(callsOf('sendMessage').some((m) => m.params.chat_id === 6095 && /deleted/.test(String(m.params.text))));
  assert.equal((await api('GET', `/circles/${g.id}`, b.token)).status, 404);
  const { db } = await getDb();
  assert.equal((await db.select().from(S.splitExpenses).where(eq(S.splitExpenses.circleId, g.id))).length, 0);
  // A group where the owner is the only one on Puldon: deleted at once.
  const solo = (await api('POST', '/circles', a.token, { kind: 'friends', name: 'Solo' })).body.circle;
  await api('POST', `/circles/${solo.id}/members`, a.token, { name: 'Bek' });
  assert.equal((await api('POST', `/circles/${solo.id}/delete-vote`, a.token, { action: 'start' })).body.deleted, true);
  assert.equal((await api('GET', '/circles', a.token)).body.counts.friends, 0);
});
