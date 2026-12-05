import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, callsOf, OWNER_TG, login, resetCalls } from './helpers';

/** Invite rewards: progress, messages, badges in groups, the Rishton theme. */
const { getDb } = await import('../src/db');
const S = await import('../src/db/schema');
const { eq } = await import('drizzle-orm');
const { rewardsFor } = await import('../src/lib/rewards');

const owner = await login(OWNER_TG, { lang: 'en' });
async function member(id: number, first: string) {
  const s = await login(id, { first, lang: 'en' });
  await api('POST', '/me/join', s.token, {});
  const r = (await api('GET', '/owner/people', owner.token)).body.requests.find((x: any) => x.telegramId === id);
  await api('POST', `/owner/requests/${r.id}`, owner.token, { approve: true });
  const { db } = await getDb();
  await db.update(S.users).set({ botStarted: true }).where(eq(S.users.id, s.me.id));
  return s;
}
const text = (c: { params: Record<string, unknown> }) => String(c.params.text);

test('the reward levels', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5].map((n) => rewardsFor(n).level), [0, 1, 1, 2, 2, 3]);
  assert.equal(rewardsFor(4).rishton, false);
  assert.equal(rewardsFor(5).rishton, true);
  assert.deepEqual(rewardsFor(1).next, { at: 3, left: 2, level: 2 });
  assert.equal(rewardsFor(5).next, null);
  assert.equal(rewardsFor(0, true).rishton, true);
});

test('the owner of Puldon has every reward', async () => {
  const inv = (await api('GET', '/invite', owner.token)).body.invite;
  assert.equal(inv.rewards.rishton, true);
  assert.equal((await api('PATCH', '/me/settings', owner.token, { skin: 'rishton' })).status, 200);
  assert.equal((await api('GET', '/me', owner.token)).body.me.skin, 'rishton');
  await api('PATCH', '/me/settings', owner.token, { skin: null });
});

test('a friend joins: the inviter is told, sees their progress, and the reward opens at 10 records', async () => {
  const aziz = await member(9101, 'Aziz');
  const code = (await api('GET', '/invite', aziz.token)).body.invite.code;
  // Locked: the extra colours and the Rishton theme are refused.
  assert.equal((await api('PATCH', '/me/settings', aziz.token, { accent: '#B28CF0' })).body.error, 'reward_locked');
  assert.equal((await api('PATCH', '/me/settings', aziz.token, { skin: 'rishton' })).body.error, 'reward_locked');

  // Bobur joins with Aziz's link: Aziz gets a message right away, with a button to his rewards.
  resetCalls();
  const bobur = await login(9102, { first: 'Bobur', lang: 'en' });
  assert.equal((await api('POST', '/me/invite', bobur.token, { code })).body.result, 'ok');
  const joined = callsOf('sendMessage').find((c) => c.params.chat_id === 9101);
  assert.ok(joined && /Bobur/.test(text(joined)) && /10 records/.test(text(joined)), JSON.stringify(joined?.params));
  assert.match(JSON.stringify(joined!.params.reply_markup), /startapp=rewards|rewards/);

  // Aziz sees Bobur and how far he is — a count only.
  const boot = (await api('GET', '/bootstrap', bobur.token)).body;
  for (let i = 0; i < 4; i++) await api('POST', '/operations', bobur.token, { type: 'expense', amountMinor: 1000, accountId: boot.accounts[0].id });
  let r = (await api('GET', '/invite', aziz.token)).body;
  assert.equal(r.friends.length, 1);
  assert.deepEqual([r.friends[0].name, r.friends[0].records, r.friends[0].needed, r.friends[0].active], ['Bobur', 4, 10, false]);
  assert.equal(r.friends[0].daysLeft, 14);
  assert.equal(JSON.stringify(r.friends).includes('1000'), false); // never amounts

  // The 10th record: Bobur counts, Aziz is told exactly what opened.
  resetCalls();
  for (let i = 0; i < 6; i++) await api('POST', '/operations', bobur.token, { type: 'expense', amountMinor: 1000, accountId: boot.accounts[0].id });
  const told = callsOf('sendMessage').find((c) => c.params.chat_id === 9101);
  assert.ok(told && /Döst/.test(text(told)) && /colours/.test(text(told)), told ? text(told) : 'no message');
  r = (await api('GET', '/invite', aziz.token)).body;
  assert.equal(r.friends[0].active, true);
  assert.equal(r.invite.rewards.level, 1);
  assert.equal((await api('PATCH', '/me/settings', aziz.token, { accent: '#B28CF0' })).status, 200);
  assert.equal((await api('PATCH', '/me/settings', aziz.token, { skin: 'rishton' })).body.error, 'reward_locked'); // that one needs 5

  // Others see his badge in their groups.
  const g = (await api('POST', '/circles', aziz.token, { kind: 'friends', name: 'Uni' })).body.circle;
  await api('POST', `/invites/${(await api('POST', `/circles/${g.id}/invite`, aziz.token, {})).body.invite.code}/accept`, bobur.token);
  const members = (await api('GET', `/circles/${g.id}`, bobur.token)).body.group.members;
  assert.equal(members.find((m: any) => m.name === 'Aziz').badge, 1);
  assert.equal(members.find((m: any) => m.name !== 'Aziz').badge, 0);
});

test('a VIP can turn on the Rishton theme and turn it off again', async () => {
  const u = await member(9110, 'Nodira');
  await api('PATCH', `/owner/people/${u.me.id}`, owner.token, { vip: true });
  assert.equal((await api('PATCH', '/me/settings', u.token, { skin: 'rishton' })).status, 200);
  assert.equal((await api('GET', '/me', u.token)).body.me.skin, 'rishton');
  assert.equal((await api('PATCH', '/me/settings', u.token, { skin: 'neon' })).status, 400);
  await api('PATCH', '/me/settings', u.token, { skin: null });
  assert.equal((await api('GET', '/me', u.token)).body.me.skin, null);
});
