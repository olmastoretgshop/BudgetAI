import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, botUpdate, callback, callsOf, OWNER_TG, login, resetCalls } from './helpers';

/** Change 21: feature switches — off for everyone, early access for chosen people and testers. */
const { getDb } = await import('../src/db');
const S = await import('../src/db/schema');
const { eq } = await import('drizzle-orm');
const F = await import('../src/lib/features');
const { dayKey, addDays } = await import('../src/lib/dates');

const dev = await login(OWNER_TG, { first: 'Dev', lang: 'en' });
async function member(id: number, first: string) {
  const s = await login(id, { first, lang: 'en' });
  await api('POST', '/me/join', s.token, {});
  const r = (await api('GET', '/owner/people', dev.token)).body.requests.find((x: any) => x.telegramId === id);
  await api('POST', `/owner/requests/${r.id}`, dev.token, { approve: true });
  const { db } = await getDb();
  await db.update(S.users).set({ botStarted: true }).where(eq(S.users.id, s.me.id));
  return s;
}
const me = async (token: string) => (await api('GET', '/me', token)).body.me;
const text = (c: { params: Record<string, unknown> }) => String(c.params.text ?? '');

test('the rules: on for everyone unless switched off; then testers, chosen people and the owner have it', () => {
  const p = (x: Partial<import('../src/lib/features').FeaturePerson> = {}) => ({ isOwner: false, earlyTester: false, earlyFeatures: [], ...x });
  assert.equal(F.featureState({}, p(), 'loans'), 'on');
  assert.equal(F.featureState({ loans: false }, p(), 'loans'), 'off');
  assert.equal(F.featureState({ loans: false }, p({ earlyFeatures: ['loans'] }), 'loans'), 'early');
  assert.equal(F.featureState({ loans: false }, p({ earlyTester: true }), 'loans'), 'early');
  assert.equal(F.featureState({ loans: false }, p({ isOwner: true }), 'loans'), 'early');
  assert.deepEqual(F.featuresForPath('/loans/5/payments'), ['loans']);
  assert.deepEqual(F.featuresForPath('/circles/3/chat'), ['together', 'group_chat']);
  assert.deepEqual(F.featuresForPath('/learn/help/home'), [], 'learning the app always stays');
  assert.deepEqual(F.featuresForPath('/budget/cfg'), []);
  assert.deepEqual(F.featuresForPath('/budget/kakeibo'), ['methods']);
  assert.deepEqual(F.featuresForPath('/operations'), []);
});

test('switching a feature off hides it everywhere for ordinary people; chosen people and testers keep it, with a bot message', async () => {
  const a = await member(8001, 'Ordinary');
  const b = await member(8002, 'Chosen');
  const c = await member(8003, 'Tester');
  // Every feature starts on.
  assert.equal((await me(a.token)).features.loans, 'on');
  const loan = (await api('POST', '/loans', a.token, { lender: 'Bank', receivedMinor: 100_000_000, advertisedPct: 20, termMonths: 6, firstDue: dayKey(addDays(new Date(), 2)), contractMonthlyMinor: 18_000_000 })).body.loan;
  await api('POST', '/loans', b.token, { lender: 'Bank B', receivedMinor: 100_000_000, advertisedPct: 20, termMonths: 6, firstDue: dayKey(addDays(new Date(), 2)) });
  await api('PATCH', '/me/home', a.token, { widgets: ['balance', 'safe', 'loans'] });

  // Off for everyone.
  assert.equal((await api('PUT', '/owner/features/loans', a.token, { everyone: false })).status, 403, 'only the owner');
  const off = await api('PUT', '/owner/features/loans', dev.token, { everyone: false });
  assert.equal(off.status, 200, JSON.stringify(off.body));
  assert.equal((await api('GET', '/loans', a.token)).status, 404, 'the feature does not exist for them');
  assert.equal((await api('GET', `/loans/${loan.id}`, a.token)).status, 404);
  assert.equal((await api('POST', '/loans', a.token, { lender: 'x' })).status, 404);
  assert.equal((await me(a.token)).features.loans, 'off');
  const home = (await api('GET', '/home', a.token)).body.home;
  assert.ok(!home.widgets.includes('loans'), 'its Home widget is gone');
  assert.equal(home.safe.committedMinor, 0, 'its payments stop counting in safe to spend');
  assert.ok(!(await api('GET', '/calendar', a.token)).body.items.some((x: any) => x.kind === 'loan'), 'and in the calendar');
  // The owner always has it (shown as early access).
  assert.equal((await me(dev.token)).features.loans, 'early');
  assert.equal((await api('GET', '/loans', dev.token)).status, 200);

  // Given to one person by name: they get a bot message and it's marked early for them.
  resetCalls();
  await api('POST', '/owner/features/loans/people', dev.token, { userId: b.me.id, on: true });
  assert.equal((await api('GET', '/loans', b.token)).status, 200);
  assert.equal((await me(b.token)).features.loans, 'early');
  assert.match(text(callsOf('sendMessage').find((x) => x.params.chat_id === 8002)!), /early access/i);
  assert.equal((await api('GET', '/loans', a.token)).status, 404, 'still hidden for everyone else');

  // A tester gets every switched-off feature.
  await api('PUT', '/owner/features/learn', dev.token, { everyone: false });
  resetCalls();
  await api('POST', '/owner/testers', dev.token, { userId: c.me.id, on: true });
  const cm = await me(c.token);
  assert.equal(cm.features.loans, 'early');
  assert.equal(cm.features.learn, 'early');
  assert.equal(cm.earlyTester, true);
  assert.match(text(callsOf('sendMessage').find((x) => x.params.chat_id === 8003)!), /tester/i);
  assert.equal((await api('GET', '/learn', a.token)).status, 404);
  assert.equal((await api('GET', '/learn/help/home', a.token)).status, 200, 'help about the app stays');

  // The overview for System.
  const ov = (await api('GET', '/owner/features', dev.token)).body;
  const lf = ov.features.find((x: any) => x.key === 'loans');
  assert.equal(lf.everyone, false);
  assert.deepEqual(lf.people.map((p: any) => p.id), [b.me.id]);
  assert.deepEqual(ov.testers.map((p: any) => p.id), [c.me.id]);

  // Bot: the loan reminder skips the hidden person; its button does nothing for them.
  const { loanReminders } = await import('../src/server/loans');
  resetCalls();
  await loanReminders();
  assert.ok(!callsOf('sendMessage').some((x) => x.params.chat_id === 8001), 'no reminder for a hidden feature');
  assert.ok(callsOf('sendMessage').some((x) => x.params.chat_id === 8002), 'the chosen person still gets theirs');
  resetCalls();
  await botUpdate(callback(8001, `lp:${loan.id}:1`));
  assert.equal(callsOf('answerCallbackQuery')[0].params.text, '⛔');

  // Back on for everyone: nothing was lost.
  await api('PUT', '/owner/features/loans', dev.token, { everyone: true });
  const back = await api('GET', `/loans/${loan.id}`, a.token);
  assert.equal(back.status, 200);
  assert.equal(back.body.loan.lender, 'Bank');
  assert.equal((await me(a.token)).features.loans, 'on');
  // Taking someone off the list.
  await api('POST', '/owner/features/learn/people', dev.token, { userId: b.me.id, on: true });
  await api('POST', '/owner/features/learn/people', dev.token, { userId: b.me.id, on: false });
  assert.equal((await me(b.token)).features.learn, 'off');
  await api('POST', '/owner/testers', dev.token, { userId: c.me.id, on: false });
  assert.equal((await me(c.token)).features.learn, 'off');
  await api('PUT', '/owner/features/learn', dev.token, { everyone: true });
});

test('in a group, each person sees only what they have: group chat on for one member, hidden for another', async () => {
  const a = await member(8011, 'HasChat');
  const b = await member(8012, 'NoChat');
  const g = (await api('POST', '/circles', a.token, { kind: 'friends', name: 'Mixed' })).body.circle;
  const code = (await api('POST', `/circles/${g.id}/invite`, a.token, {})).body.invite.code;
  await api('POST', `/invites/${code}/accept`, b.token);
  await api('PUT', '/owner/features/group_chat', dev.token, { everyone: false });
  await api('POST', '/owner/features/group_chat/people', dev.token, { userId: a.me.id, on: true });
  resetCalls();
  assert.equal((await api('POST', `/circles/${g.id}/chat`, a.token, { text: 'hello' })).status, 200);
  assert.equal((await api('GET', `/circles/${g.id}/chat`, b.token)).status, 404);
  assert.ok(!callsOf('sendMessage').some((x) => x.params.chat_id === 8012), 'no chat nudge for someone without the chat');
  assert.equal((await me(b.token)).features.group_chat, 'off');
  assert.equal((await api('GET', `/circles/${g.id}`, b.token)).body.group.chatUnread, 0);
  // The groups themselves: off for everyone hides the whole Together part (and group chat with it).
  await api('PUT', '/owner/features/together', dev.token, { everyone: false });
  assert.equal((await api('GET', '/circles', b.token)).status, 404);
  assert.equal((await me(a.token)).features.group_chat, 'off', 'chat needs groups');
  await api('PUT', '/owner/features/together', dev.token, { everyone: true });
  await api('PUT', '/owner/features/group_chat', dev.token, { everyone: true });
});

test('pay days switched off: the setting is refused and Home plans by the month; the person sees it switched off', async () => {
  const a = await member(8021, 'Payday');
  await api('PATCH', '/me/settings', a.token, { payCfg: { mode: 'two', days: [5, 20], amounts: [100_000_000, 200_000_000] } });
  assert.equal((await api('GET', '/home', a.token)).body.home.payMode, 'two');
  await api('PUT', '/owner/features/paydays', dev.token, { everyone: false });
  assert.equal((await api('PATCH', '/me/settings', a.token, { payCfg: { mode: 'monthly' } })).status, 404);
  assert.equal((await api('GET', '/home', a.token)).body.home.payMode, 'monthly');
  assert.equal((await me(a.token)).features.paydays, 'off');
  await api('PUT', '/owner/features/paydays', dev.token, { everyone: true });
  assert.equal((await api('GET', '/home', a.token)).body.home.payMode, 'two', 'their setting was kept');
  assert.equal((await api('PUT', '/owner/features/nope', dev.token, { everyone: false })).status, 400);
});
