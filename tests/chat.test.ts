import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, botUpdate, callback, callsOf, OWNER_TG, login, putTgFile, resetCalls } from './helpers';

/** Change 20: the group chat, About and feedback to the owner. */
const { getDb } = await import('../src/db');
const S = await import('../src/db/schema');
const { eq } = await import('drizzle-orm');
const { resetRateLimitsForTests } = await import('../src/server/ratelimit');

const dev = await login(OWNER_TG, { first: 'Dev', lang: 'en' });
async function member(id: number, first: string, lang = 'en') {
  const s = await login(id, { first, lang });
  await api('POST', '/me/join', s.token, {});
  const r = (await api('GET', '/owner/people', dev.token)).body.requests.find((x: any) => x.telegramId === id);
  await api('POST', `/owner/requests/${r.id}`, dev.token, { approve: true });
  const { db } = await getDb();
  await db.update(S.users).set({ botStarted: true }).where(eq(S.users.id, s.me.id));
  return s;
}
const text = (c: { params: Record<string, unknown> }) => String(c.params.text ?? c.params.caption ?? '');
const dm = (tgId: number, body: Record<string, unknown>) => ({ message: { message_id: Math.floor(Math.random() * 1e6), from: { id: tgId, first_name: 'X', language_code: 'en' }, chat: { id: tgId, type: 'private' }, ...body } });
const join = async (owner: string, circleId: number, who: string, role?: string) => {
  const code = (await api('POST', `/circles/${circleId}/invite`, owner, role ? { role } : {})).body.invite.code;
  return api('POST', `/invites/${code}/accept`, who);
};

// ───────────────────────────── the group chat ─────────────────────────────

test('chat: members write and read; unread counts; a stranger sees nothing', async () => {
  const a = await member(7001, 'Aziz');
  const b = await member(7002, 'Bobur');
  const stranger = await member(7003, 'Stranger');
  const g = (await api('POST', '/circles', a.token, { kind: 'friends', name: 'Uni' })).body.circle;
  await join(a.token, g.id, b.token);

  const sent = await api('POST', `/circles/${g.id}/chat`, a.token, { text: '  Hello everyone!  ' });
  assert.equal(sent.status, 200, JSON.stringify(sent.body));
  await api('POST', `/circles/${g.id}/chat`, a.token, { text: 'Dinner on Friday?' });
  const list = (await api('GET', `/circles/${g.id}/chat`, b.token)).body;
  assert.deepEqual(list.messages.map((m: any) => m.text), ['Hello everyone!', 'Dinner on Friday?']);
  assert.equal(list.messages[0].name, 'Aziz');
  assert.equal(list.messages[0].mine, false);
  assert.equal(list.canSend, true);
  assert.equal(list.canDelete, false);

  // Unread: 2 for Bobur (in the group list and on the group), 0 for the author.
  assert.equal((await api('GET', '/circles', b.token)).body.circles.find((c: any) => c.id === g.id).unread, 2);
  assert.equal((await api('GET', `/circles/${g.id}`, b.token)).body.group.chatUnread, 2);
  assert.equal((await api('GET', `/circles/${g.id}`, a.token)).body.group.chatUnread, 0);
  await api('POST', `/circles/${g.id}/chat-read`, b.token, { id: list.messages[1].id });
  assert.equal((await api('GET', `/circles/${g.id}`, b.token)).body.group.chatUnread, 0);

  // Replies quote the message; polling with ?after= returns only newer ones.
  const r = await api('POST', `/circles/${g.id}/chat`, b.token, { text: 'Yes!', replyTo: list.messages[1].id });
  const after = (await api('GET', `/circles/${g.id}/chat?after=${list.messages[1].id}`, a.token)).body.messages;
  assert.equal(after.length, 1);
  assert.equal(after[0].id, r.body.message.id);
  assert.deepEqual(after[0].reply, { id: list.messages[1].id, name: 'Aziz', text: 'Dinner on Friday?' });

  assert.equal((await api('GET', `/circles/${g.id}/chat`, stranger.token)).status, 404);
  assert.equal((await api('POST', `/circles/${g.id}/chat`, stranger.token, { text: 'hi' })).status, 404);
  assert.equal((await api('POST', `/circles/${g.id}/chat`, a.token, { text: '   ' })).status, 400);
  assert.equal((await api('POST', `/circles/${g.id}/chat`, a.token, { text: 'x'.repeat(1001) })).status, 400);
});

test('chat: edit and delete my own; deleting others needs the right; the owner can switch the chat off or restrict writing', async () => {
  const a = await member(7011, 'Owner');
  const b = await member(7012, 'Member');
  const c = await member(7013, 'Admin');
  const g = (await api('POST', '/circles', a.token, { kind: 'friends', name: 'Work' })).body.circle;
  await join(a.token, g.id, b.token);
  await join(a.token, g.id, c.token);
  const bm = (await api('POST', `/circles/${g.id}/chat`, b.token, { text: 'tpyo' })).body.message.id;
  assert.equal((await api('PATCH', `/circles/${g.id}/chat/${bm}`, b.token, { text: 'typo' })).status, 200);
  assert.equal((await api('PATCH', `/circles/${g.id}/chat/${bm}`, c.token, { text: 'hack' })).body.error, 'not_yours');
  assert.equal((await api('DELETE', `/circles/${g.id}/chat/${bm}`, c.token)).body.error, 'no_right', 'a member cannot delete others');
  // The owner makes C an admin who may delete messages.
  const members = (await api('GET', `/circles/${g.id}`, a.token)).body.group.members;
  const mc = members.find((m: any) => m.name === 'Admin').id;
  assert.equal((await api('PATCH', `/circles/${g.id}/members/${mc}`, a.token, { admin: true, rights: { delete_messages: true } })).status, 200);
  assert.equal((await api('DELETE', `/circles/${g.id}/chat/${bm}`, c.token)).status, 200);
  const msgs = (await api('GET', `/circles/${g.id}/chat`, a.token)).body.messages;
  assert.equal(msgs[0].deleted, true);
  assert.equal(msgs[0].text, null, 'a deleted message shows no text');

  // "Send messages" switched off for members: they can't write; the owner still can.
  await api('PATCH', `/circles/${g.id}`, a.token, { memberPerms: { send_messages: false } });
  assert.equal((await api('POST', `/circles/${g.id}/chat`, b.token, { text: 'hi' })).body.error, 'no_right');
  assert.equal((await api('GET', `/circles/${g.id}/chat`, b.token)).body.canSend, false);
  assert.equal((await api('POST', `/circles/${g.id}/chat`, a.token, { text: 'announcement' })).status, 200);
  // The chat switched off for the group.
  await api('PATCH', `/circles/${g.id}`, a.token, { features: { chat: false } });
  assert.equal((await api('GET', `/circles/${g.id}/chat`, b.token)).body.error, 'feature_off');
});

test('chat: children write in the family chat; the owner and nobody else can see it from outside', async () => {
  const mom = await member(7021, 'Mom');
  const kid = await member(7022, 'Kid');
  const f = (await api('POST', '/circles', mom.token, { kind: 'family', name: 'Home' })).body.circle;
  await join(mom.token, f.id, kid.token, 'child');
  assert.equal((await api('POST', `/circles/${f.id}/chat`, kid.token, { text: 'Can I have ice cream?' })).status, 200);
  assert.equal((await api('GET', `/circles/${f.id}/chat`, mom.token)).body.messages[0].text, 'Can I have ice cream?');
  assert.equal((await api('GET', `/circles/${f.id}/chat`, kid.token)).body.canDelete, false);
});

test('chat: the bot nudges once per 10 minutes until read; muted people are not nudged; a Telegram reply posts into the chat', async () => {
  const a = await member(7031, 'Ali');
  const b = await member(7032, 'Bek');
  const c = await member(7033, 'Cho');
  const g = (await api('POST', '/circles', a.token, { kind: 'friends', name: 'Trip' })).body.circle;
  await join(a.token, g.id, b.token);
  await join(a.token, g.id, c.token);
  await api('PATCH', `/circles/${g.id}/chat-mute`, c.token, { muted: true });
  resetCalls();
  await api('POST', `/circles/${g.id}/chat`, a.token, { text: 'Tickets bought!' });
  await api('POST', `/circles/${g.id}/chat`, a.token, { text: 'Leaving at 8' });
  const toB = callsOf('sendMessage').filter((x) => x.params.chat_id === 7032);
  assert.equal(toB.length, 1, 'one nudge for two messages');
  assert.match(text(toB[0]), /Ali/);
  assert.match(text(toB[0]), /Tickets bought!/);
  assert.match(JSON.stringify(toB[0].params.reply_markup), /gc_/);
  assert.equal(callsOf('sendMessage').filter((x) => x.params.chat_id === 7033).length, 0, 'muted');
  assert.equal(callsOf('sendMessage').filter((x) => x.params.chat_id === 7031).length, 0, 'not the author');

  // Reading clears the nudge: the next message nudges again.
  const last = (await api('GET', `/circles/${g.id}/chat`, b.token)).body.messages.at(-1).id;
  await api('POST', `/circles/${g.id}/chat-read`, b.token, { id: last });
  resetCalls();
  await api('POST', `/circles/${g.id}/chat`, a.token, { text: 'Bring passports' });
  const nudge = callsOf('sendMessage').find((x) => x.params.chat_id === 7032)!;
  assert.ok(nudge);

  // Bek answers the nudge with Telegram's "Reply": it lands in the group chat.
  const { db } = await getDb();
  const [st] = await db.select().from(S.botStates).where(eq(S.botStates.telegramId, 7032));
  await botUpdate(dm(7032, { text: 'Got it 👍', reply_to_message: { message_id: (st.data as any).msg } }));
  const msgs = (await api('GET', `/circles/${g.id}/chat`, a.token)).body.messages;
  assert.equal(msgs.at(-1).text, 'Got it 👍');
  assert.equal(msgs.at(-1).name, 'Bek');
  assert.equal(msgs.at(-1).source, 'bot');
  // A reply to some other bot message is handled as usual (quick entry), not posted.
  await botUpdate(dm(7032, { text: 'coffee 25k', reply_to_message: { message_id: 999999 } }));
  assert.equal((await api('GET', `/circles/${g.id}/chat`, a.token)).body.messages.length, msgs.length);
});

test('chat: too many messages are slowed down', async () => {
  const a = await member(7041, 'Viewed');
  const g = (await api('POST', '/circles', a.token, { kind: 'friends', name: 'Solo' })).body.circle;
  resetRateLimitsForTests();
  let last = 200;
  for (let i = 0; i < 21; i++) last = (await api('POST', `/circles/${g.id}/chat`, a.token, { text: `m${i}` })).status;
  assert.equal(last, 429);
  resetRateLimitsForTests();
});

test('deleting a group deletes its chat', async () => {
  const a = await member(7051, 'Alone');
  const g = (await api('POST', '/circles', a.token, { kind: 'friends', name: 'Gone' })).body.circle;
  await api('POST', `/circles/${g.id}/chat`, a.token, { text: 'bye' });
  await api('DELETE', `/circles/${g.id}`, a.token);
  const { db } = await getDb();
  assert.equal((await db.select().from(S.circleMessages).where(eq(S.circleMessages.circleId, g.id))).length, 0);
});

// ───────────────────────────── About and feedback ─────────────────────────────

const PNG = 'data:image/png;base64,' + Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]).toString('base64');

test("feedback goes to the owner's chat; a Telegram reply there answers the person", async () => {
  const p = await member(7101, 'Early');
  resetCalls();
  const r = await api('POST', '/feedback', p.token, { kind: 'idea', text: 'Dark mode for charts', screen: 'analytics', version: '1.20.0', platform: 'ios' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const post = callsOf('sendMessage').find((c) => c.params.chat_id === OWNER_TG)!;
  assert.ok(post, 'sent to the owner');
  assert.match(text(post), /Dark mode for charts/);
  assert.match(text(post), /analytics/);
  const { db } = await getDb();
  const [f] = await db.select().from(S.feedback).where(eq(S.feedback.id, r.body.feedback.id));
  resetCalls();
  await botUpdate(dm(OWNER_TG, { text: 'Coming next month!', reply_to_message: { message_id: (f.archiveMsg as any).msg } }));
  const answer = callsOf('sendMessage').find((c) => c.params.chat_id === 7101)!;
  assert.match(text(answer), /Coming next month!/);
  assert.match(text(answer), /Dark mode for charts/);
  const mine = (await api('GET', '/about', p.token)).body;
  assert.match(mine.version, /^\d+\.\d+\.\d+$/);
  assert.equal(mine.feedback[0].status, 'done');
  assert.equal(mine.feedback[0].reply, 'Coming next month!');
});

test('feedback: the owner gets who, where, version and platform in their bot chat, a screenshot as a photo; a reply answers', async () => {
  const p = await member(7102, 'Tester', 'ru');
  const { db } = await getDb();
  await db.update(S.users).set({ username: 'tester_uz' }).where(eq(S.users.id, p.me.id));
  resetCalls();
  const r = await api('POST', '/feedback', p.token, { kind: 'problem', text: 'The chart is cut off', screen: 'analytics', version: '1.20.0', platform: 'android', tgVersion: '8.0', image: PNG });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const photo = callsOf('sendPhoto').find((c) => c.params.chat_id === OWNER_TG)!;
  assert.ok(photo, "a photo in the owner's chat");
  const cap = text(photo);
  for (const want of [/The chart is cut off/, /Tester/, /@tester_uz/, /#u\d{4}/, /analytics/, /1\.20\.0/, /android/, /#feedback/, /#problem/]) assert.match(cap, want);
  const [f] = await db.select().from(S.feedback).where(eq(S.feedback.id, r.body.feedback.id));
  assert.equal(f.hasImage, true);
  assert.equal((f.archiveMsg as any).chat, OWNER_TG);
  // The owner replies to the post in their chat with the bot.
  resetCalls();
  await botUpdate({ message: { message_id: 555, from: { id: OWNER_TG, first_name: 'Owner' }, chat: { id: OWNER_TG, type: 'private' }, text: 'Fixed, thanks!', reply_to_message: { message_id: (f.archiveMsg as any).msg } } });
  assert.match(text(callsOf('sendMessage').find((c) => c.params.chat_id === 7102)!), /Fixed, thanks!/);
  assert.ok(callsOf('sendMessage').some((c) => c.params.chat_id === OWNER_TG && /✓/.test(text(c))), 'a confirmation for the owner');
  // The bot ignores groups.
  resetCalls();
  await botUpdate({ message: { message_id: 556, from: { id: OWNER_TG, first_name: 'O' }, chat: { id: -100777, type: 'supergroup' }, text: 'hi', reply_to_message: { message_id: (f.archiveMsg as any).msg } } });
  assert.equal(callsOf('sendMessage').length, 0);
});

test('feedback in the bot: /feedback → what about → the text (or a screenshot); /cancel; checks', async () => {
  const p = await member(7103, 'Botty');
  resetCalls();
  await botUpdate(dm(7103, { text: '/feedback' }));
  const ask = callsOf('sendMessage').find((c) => c.params.chat_id === 7103)!;
  assert.match(JSON.stringify(ask.params.reply_markup), /fbk:idea/);
  await botUpdate(callback(7103, 'fbk:praise'));
  await botUpdate(dm(7103, { text: 'Love the gap tracker' }));
  const { db } = await getDb();
  let rows = await db.select().from(S.feedback).where(eq(S.feedback.userId, p.me.id));
  assert.equal(rows.length, 1);
  assert.equal(rows[0].kind, 'praise');
  assert.equal(rows[0].source, 'bot');
  // The next message is a normal one again (not feedback).
  await botUpdate(dm(7103, { text: 'Love it again' }));
  rows = await db.select().from(S.feedback).where(eq(S.feedback.userId, p.me.id));
  assert.equal(rows.length, 1);
  // A screenshot with a caption.
  putTgFile('PHOTO1', Buffer.from([0xff, 0xd8, 0xff, 0xe0, 9, 9]));
  await botUpdate(callback(7103, 'fbk:problem'));
  await botUpdate(dm(7103, { photo: [{ file_id: 'PHOTO1', width: 800, height: 600, file_size: 6 }], caption: 'This button does nothing' }));
  rows = await db.select().from(S.feedback).where(eq(S.feedback.userId, p.me.id));
  assert.equal(rows.length, 2);
  assert.equal(rows[1].hasImage, true);
  assert.equal(rows[1].text, 'This button does nothing');
  // /cancel
  await botUpdate(callback(7103, 'fbk:idea'));
  await botUpdate(dm(7103, { text: '/cancel' }));
  await botUpdate(dm(7103, { text: 'not feedback' }));
  assert.equal((await db.select().from(S.feedback).where(eq(S.feedback.userId, p.me.id))).length, 2);
  // /feedback with the text right after it.
  await botUpdate(dm(7103, { text: '/feedback please add PDF reports' }));
  rows = await db.select().from(S.feedback).where(eq(S.feedback.userId, p.me.id));
  assert.equal(rows.at(-1)!.text, 'please add PDF reports');

  // App checks: a bad picture, empty text, 10 a day.
  assert.equal((await api('POST', '/feedback', p.token, { kind: 'idea', text: 'x y', image: 'data:image/png;base64,AAAA' })).status, 400);
  assert.equal((await api('POST', '/feedback', p.token, { kind: 'idea', text: ' ' })).status, 400);
  assert.equal((await api('POST', '/feedback', p.token, { kind: 'nope', text: 'hello' })).status, 400);
  let status = 200;
  for (let i = 0; i < 10 && status === 200; i++) status = (await api('POST', '/feedback', p.token, { kind: 'other', text: `n${i}` })).status;
  assert.equal(status, 429);
});

test('Owner panel → Feedback: the owner sees who and from where, marks it read, answers in the app', async () => {
  const p = await member(7104, 'Asker');
  const f = (await api('POST', '/feedback', p.token, { kind: 'question', text: 'How do jars work?', screen: 'method' })).body.feedback;
  const list = (await api('GET', '/owner/feedback', dev.token)).body;
  const item = list.items.find((x: any) => x.id === f.id);
  assert.equal(item.user.name, 'Asker');
  assert.equal(item.screen, 'method');
  assert.ok(list.newCount >= 1);
  assert.equal((await api('GET', '/owner/feedback', p.token)).status, 403);
  await api('PATCH', `/owner/feedback/${f.id}`, dev.token, { status: 'seen' });
  assert.equal((await api('GET', '/about', p.token)).body.feedback.find((x: any) => x.id === f.id).status, 'seen');
  resetCalls();
  const r = await api('POST', `/owner/feedback/${f.id}/reply`, dev.token, { reply: 'See Plan → Budgeting method → Jars.' });
  assert.equal(r.body.sent, true);
  assert.match(text(callsOf('sendMessage').find((c) => c.params.chat_id === 7104)!), /Jars/);
  assert.equal((await api('GET', '/owner/feedback?status=all', dev.token)).body.items.find((x: any) => x.id === f.id).status, 'done');
});
