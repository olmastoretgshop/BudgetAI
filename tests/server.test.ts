import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, botUpdate, callback, callsOf, cronAuth, OWNER_TG, fakeTg, login, privateMessage, resetCalls, BOT_TOKEN } from './helpers';

const { signInitData } = await import('../src/server/initdata');
const { getDb } = await import('../src/db');
const S = await import('../src/db/schema');
const { eq } = await import('drizzle-orm');
const { processDueRecurring, weeklySummaries } = await import('../src/server/plan');
const { dayKey, tashkentMidnight } = await import('../src/lib/dates');

type Session = Awaited<ReturnType<typeof login>>;
let owner: Session;
let alice: Session; // joins by request
let bob: Session; // joins by invite

// ───────────────────────────── Login ─────────────────────────────

test('login: a fake signature, an old signature and a missing one are refused', async () => {
  const good = signInitData({ id: 5, first_name: 'X' }, BOT_TOKEN);
  const tampered = good.replace('%22X%22', '%22Y%22');
  assert.equal((await api('POST', '/auth/telegram', null, { initData: tampered })).body.error, 'init_data_bad_hash');
  const wrongBot = signInitData({ id: 5, first_name: 'X' }, '999:' + 'Z'.repeat(35));
  assert.equal((await api('POST', '/auth/telegram', null, { initData: wrongBot })).body.error, 'init_data_bad_hash');
  const old = signInitData({ id: 5, first_name: 'X' }, BOT_TOKEN, { authDate: Math.floor(Date.now() / 1000) - 3 * 86400 });
  assert.equal((await api('POST', '/auth/telegram', null, { initData: old })).body.error, 'init_data_expired');
  assert.equal((await api('POST', '/auth/telegram', null, {})).status, 401);
});

test('the owner is recognised by OWNER_TELEGRAM_ID and is active at once', async () => {
  owner = await login(OWNER_TG, { first: 'Olim', lang: 'en' });
  assert.equal(owner.me.isOwner, true);
  assert.equal(owner.me.status, 'active');
  assert.equal(owner.me.lang, 'en');
  assert.equal((await api('GET', '/owner/status', owner.token)).status, 200);
});

test('a new person is "new": no member data, no owner panel', async () => {
  alice = await login(2001, { first: 'Alice', lang: 'ru' });
  assert.equal(alice.me.status, 'new');
  assert.equal(alice.me.isOwner, false);
  assert.equal((await api('GET', '/home', alice.token)).body.error, 'not_member');
  assert.equal((await api('GET', '/owner/status', alice.token)).status, 403);
  assert.equal((await api('GET', '/me', 'garbage')).status, 401);
});

// ───────────────────────────── Joining ─────────────────────────────

test('join request: the owner gets Approve / Decline in their bot chat', async () => {
  resetCalls();
  const r = await api('POST', '/me/join', alice.token, { note: 'Hi, it is Alice' });
  assert.equal(r.body.result, 'sent');
  const sends = callsOf('sendMessage');
  const toDev = sends.find((c) => c.params.chat_id === OWNER_TG);
  assert.ok(toDev, 'sent to the owner');
  assert.match(String(toDev!.params.text), /Join request/);
  const kb = JSON.stringify(toDev!.params.reply_markup);
  assert.match(kb, /ja:\d+/);
  assert.equal((await api('POST', '/me/join', alice.token, {})).body.result, 'already');
  const me = await api('GET', '/me', alice.token);
  assert.equal(me.body.me.status, 'pending');
});

test('only the owner can approve; approving creates defaults and tells the person', async () => {
  const reqs = await api('GET', '/owner/people', owner.token);
  const reqId = reqs.body.requests[0].id;
  // Someone else pressing the same button is refused.
  resetCalls();
  await botUpdate(callback(2222, `ja:${reqId}`));
  assert.equal(callsOf('editMessageText').length, 0);
  // The owner presses Approve in the bot.
  await botUpdate(callback(OWNER_TG, `ja:${reqId}`));
  assert.ok(callsOf('editMessageText').length >= 1, 'request messages updated');
  assert.ok(callsOf('sendMessage').some((c) => c.params.chat_id === 2001), 'Alice told');
  const me = await api('GET', '/me', alice.token);
  assert.equal(me.body.me.status, 'active');
  const boot = await api('GET', '/bootstrap', alice.token);
  assert.equal(boot.body.categories.length, 20);
  assert.equal(boot.body.accounts.length, 1);
  assert.equal(boot.body.accounts[0].name, 'Наличные');
});

test('invite link: a friend joins at once; used-up invites are refused', async () => {
  const inv = await api('GET', '/invite', alice.token);
  assert.equal(inv.body.invite.left, 5);
  assert.match(inv.body.invite.link, /^https:\/\/t\.me\/test_money_bot\?start=inv_/);
  const code = inv.body.invite.code;
  bob = await login(2002, { first: 'Bob', lang: 'en', startParam: `inv_${code}` });
  assert.equal(bob.invite, 'ok');
  assert.equal(bob.me.status, 'active');
  // Limit: 5 invites. Use up the other 4, then the next one is full.
  for (let i = 0; i < 4; i++) await login(2100 + i, { startParam: `inv_${code}` });
  const carol = await login(2003, { startParam: `inv_${code}` });
  assert.equal(carol.invite, 'full');
  assert.equal(carol.me.status, 'new');
  // Through the bot: /start inv_… says "full".
  resetCalls();
  await botUpdate(privateMessage(2004, `/start inv_${code}`));
  assert.match(String(callsOf('sendMessage')[0]?.params.text), /использована|used up|tugagan/);
});

// ───────────────────────────── Money ─────────────────────────────

let aliceCash: number;
let aliceUsd: number;
let food: number;
let salary: number;

test('operations: create, list, balances', async () => {
  const boot = (await api('GET', '/bootstrap', alice.token)).body;
  aliceCash = boot.accounts[0].id;
  food = boot.categories.find((c: any) => c.key === 'food').id;
  salary = boot.categories.find((c: any) => c.key === 'salary').id;
  aliceUsd = (await api('POST', '/accounts', alice.token, { name: 'Dollars', currency: 'USD', kind: 'cash', initialMinor: 10000 })).body.account.id;

  const e = await api('POST', '/operations', alice.token, { type: 'expense', amountMinor: 2_500_000, accountId: aliceCash, categoryId: food, note: 'кофе' });
  assert.equal(e.status, 200, JSON.stringify(e.body));
  await api('POST', '/operations', alice.token, { type: 'income', amountMinor: 800_000_000, accountId: aliceCash, categoryId: salary });
  const list = await api('GET', '/operations', alice.token);
  assert.equal(list.body.items.length, 2);
  const accts = (await api('GET', '/accounts', alice.token)).body.accounts;
  assert.equal(accts.find((a: any) => a.id === aliceCash).balanceMinor, 800_000_000 - 2_500_000);
});

test('validation: wrong category kind, zero, foreign ids', async () => {
  assert.equal((await api('POST', '/operations', alice.token, { type: 'income', amountMinor: 100, accountId: aliceCash, categoryId: food })).body.error, 'category_kind');
  assert.equal((await api('POST', '/operations', alice.token, { type: 'expense', amountMinor: 0, accountId: aliceCash })).body.error, 'invalid_amount');
  assert.equal((await api('POST', '/operations', alice.token, { type: 'expense', amountMinor: 1.5, accountId: aliceCash })).body.error, 'invalid_amount');
  const bobBoot = (await api('GET', '/bootstrap', bob.token)).body;
  // Bob can't use Alice's account or category.
  assert.equal((await api('POST', '/operations', bob.token, { type: 'expense', amountMinor: 100, accountId: aliceCash })).status, 404);
  assert.equal((await api('POST', '/operations', bob.token, { type: 'expense', amountMinor: 100, accountId: bobBoot.accounts[0].id, categoryId: food })).status, 404);
});

test('privacy: Bob can never read, change or delete Alice’s operations', async () => {
  const aliceOp = (await api('GET', '/operations', alice.token)).body.items[0];
  assert.equal((await api('GET', `/operations/${aliceOp.id}`, bob.token)).status, 404);
  assert.equal((await api('PATCH', `/operations/${aliceOp.id}`, bob.token, { amountMinor: 1 })).status, 404);
  assert.equal((await api('DELETE', `/operations/${aliceOp.id}`, bob.token)).status, 404);
  assert.equal((await api('PATCH', `/accounts/${aliceCash}`, bob.token, { name: 'mine' })).status, 404);
  assert.equal((await api('GET', '/operations', bob.token)).body.items.length, 0);
  assert.equal((await api('GET', `/operations/${aliceOp.id}`, alice.token)).status, 200);
});

test('transfer between currencies uses the Central Bank rate; delete + undo', async () => {
  const t = await api('POST', '/operations', alice.token, { type: 'transfer', amountMinor: 12_800_00 * 10, accountId: aliceCash, toAccountId: aliceUsd });
  assert.equal(t.status, 200, JSON.stringify(t.body));
  assert.equal(t.body.operation.toAmountMinor, 1000); // 128 000 so'm → $10.00
  const accts = (await api('GET', '/accounts', alice.token)).body.accounts;
  assert.equal(accts.find((a: any) => a.id === aliceUsd).balanceMinor, 10000 + 1000);
  await api('DELETE', `/operations/${t.body.operation.id}`, alice.token);
  assert.equal((await api('GET', '/accounts', alice.token)).body.accounts.find((a: any) => a.id === aliceUsd).balanceMinor, 10000);
  await api('POST', `/operations/${t.body.operation.id}/restore`, alice.token);
  assert.equal((await api('GET', '/accounts', alice.token)).body.accounts.find((a: any) => a.id === aliceUsd).balanceMinor, 11000);
});

test('smart text field: "кофе 25к на Dollars" picks the account and category', async () => {
  const r = await api('POST', '/parse', alice.token, { text: 'кофе 25к на Dollars' });
  assert.equal(r.body.parsed.ok, true);
  assert.equal(r.body.parsed.amountMinor, 2_500_000);
  assert.equal(r.body.accountId, aliceUsd);
  assert.ok(r.body.categoryId);
});

// ───────────────────────────── Bot ─────────────────────────────

test('webhook refuses a wrong secret and handles each update once', async () => {
  assert.equal((await botUpdate(privateMessage(2001, 'такси 20000'), 'wrong')).status, 403);
  resetCalls();
  const body = { update_id: 777777, ...privateMessage(2001, 'такси 20000') };
  const { webhookSecret } = await import('../src/server/session');
  const headers = { 'x-telegram-bot-api-secret-token': webhookSecret() };
  await api('POST', '/telegram', null, body, headers);
  await api('POST', '/telegram', null, body, headers);
  const saved = callsOf('sendMessage').filter((c) => /Сохранено/.test(String(c.params.text)));
  assert.equal(saved.length, 1, 'the same update is processed once');
});

test('quick entry in the bot, then Undo', async () => {
  resetCalls();
  await botUpdate(privateMessage(2001, 'вчера обед в ресторане 120000'));
  const m = callsOf('sendMessage').at(-1)!;
  assert.match(String(m.params.text), /Сохранено/);
  assert.match(String(m.params.text), /Кафе и рестораны/);
  const undoData = JSON.stringify(m.params.reply_markup).match(/qu:(\d+)/)![0];
  const opId = Number(undoData.slice(3));
  const op = (await api('GET', `/operations/${opId}`, alice.token)).body.operation;
  assert.equal(op.source, 'bot');
  assert.equal(dayKey(new Date(op.occurredAt)), dayKey(new Date(Date.now() - 86400000)));
  await botUpdate(callback(2001, undoData));
  assert.equal((await api('GET', `/operations/${opId}`, alice.token)).status, 404);
});

test('bot: unknown currency is explained; ambiguous numbers ask which one', async () => {
  resetCalls();
  await botUpdate(privateMessage(2001, 'кофе 25000 GBP'));
  assert.match(String(callsOf('sendMessage').at(-1)!.params.text), /GBP/);
  resetCalls();
  await botUpdate(privateMessage(2001, '5 2'));
  const ask = callsOf('sendMessage').at(-1)!;
  assert.match(JSON.stringify(ask.params.reply_markup), /qa:\d+:0/);
  const data = JSON.stringify(ask.params.reply_markup).match(/qa:\d+:0/)![0];
  await botUpdate(callback(2001, data));
  assert.ok(callsOf('editMessageText').some((c) => /Сохранено/.test(String(c.params.text))));
});

test('bot: people who are not members are told to join; /balance works for members', async () => {
  resetCalls();
  await botUpdate(privateMessage(2010, 'кофе 25к'));
  assert.ok(callsOf('sendMessage').at(-1)!.params.reply_markup, 'open-app button');
  resetCalls();
  await botUpdate(privateMessage(2001, '/balance'));
  assert.match(String(callsOf('sendMessage').at(-1)!.params.text), /Наличные/);
});

// ───────────────────────────── Home & analytics ─────────────────────────────

test('home: safe to spend from expected income minus savings', async () => {
  await api('PATCH', '/me/settings', alice.token, { monthlyIncomeMinor: 900_000_000, savingsPct: 10 });
  const h = (await api('GET', '/home', alice.token)).body.home;
  assert.equal(h.safe.planSource, 'income');
  assert.equal(h.safe.planMinor, 810_000_000);
  assert.ok(h.safe.dailyMinor > 0);
  assert.ok(h.accounts.length >= 2);
  assert.equal(h.ratesDay, '2026-11-15');
});

test('analytics month: totals, categories, comparison object', async () => {
  const a = (await api('GET', '/analytics?period=month', alice.token)).body.analytics;
  assert.ok(a.expense > 0);
  assert.ok(a.expenseCategories.length > 0);
  assert.ok(['pct', 'new', 'none'].includes(a.expenseChange.kind));
  assert.equal((await api('GET', '/analytics?period=decade', alice.token)).status, 400);
});

// ───────────────────────────── Planning ─────────────────────────────

test('budget alert at 80% is sent once', async () => {
  await api('PATCH', '/me/settings', alice.token, { notifyBudget: true });
  const { db } = await getDb();
  await db.update(S.users).set({ botStarted: true }).where(eq(S.users.id, alice.me.id));
  await api('POST', '/budgets', alice.token, { categoryId: food, amountMinor: 3_000_000 }); // 30 000; spent 25 000 = 83%
  resetCalls();
  await api('POST', '/operations', alice.token, { type: 'expense', amountMinor: 10_000, accountId: aliceCash, categoryId: food });
  await api('POST', '/operations', alice.token, { type: 'expense', amountMinor: 10_000, accountId: aliceCash, categoryId: food });
  const alerts = callsOf('sendMessage').filter((c) => /бюджета/.test(String(c.params.text)));
  assert.equal(alerts.length, 1);
  const plan = (await api('GET', '/plan', alice.token)).body;
  assert.ok(plan.budgets[0].pct >= 80);
});

test('regular payment: recorded once even if the job runs twice', async () => {
  const today = new Date();
  const day = Number(dayKey(today).slice(8));
  const r = await api('POST', '/recurring', alice.token, { type: 'expense', amountMinor: 15_000_000, accountId: aliceCash, note: 'Internet', dayOfMonth: day, mode: 'auto' });
  assert.equal(r.body.item.nextDate, dayKey(today));
  const before = (await api('GET', '/operations', alice.token)).body.items.length;
  await processDueRecurring(today);
  await processDueRecurring(today);
  const after = (await api('GET', '/operations', alice.token)).body.items.length;
  assert.equal(after, before + 1);
  const item = (await api('GET', '/plan', alice.token)).body.recurring[0];
  assert.ok(item.nextDate > dayKey(today));
});

test('goals and debts', async () => {
  const g = (await api('POST', '/goals', alice.token, { name: 'Laptop', targetMinor: 1_200_000_000, currency: 'UZS' })).body.goal;
  const after = (await api('POST', `/goals/${g.id}/entries`, alice.token, { amountMinor: 300_000_000 })).body.goal;
  assert.equal(after.pct, 25);
  const d = (await api('POST', '/debts', alice.token, { direction: 'owed_to_me', person: 'Aziz', amountMinor: 50_000_000, currency: 'UZS' })).body.debt;
  const paid = (await api('POST', `/debts/${d.id}/pay`, alice.token, { amountMinor: 50_000_000 })).body.debt;
  assert.equal(paid.remainingMinor, 0);
  assert.ok(paid.settledAt);
});

test('templates: one tap creates an operation', async () => {
  const t = (await api('POST', '/templates', alice.token, { name: 'Coffee', type: 'expense', amountMinor: 2_500_000, accountId: aliceCash, categoryId: food })).body.template;
  const op = (await api('POST', `/templates/${t.id}/use`, alice.token)).body.operation;
  assert.equal(op.source, 'template');
  assert.equal(op.amountMinor, 2_500_000);
});

test('weekly summary only on Sunday evening, once per week', async () => {
  const sunday = tashkentMidnight(2026, 11, 15); // 15 Nov 2026 is a Sunday
  const evening = new Date(sunday.getTime() + 19 * 3600000);
  const morning = new Date(sunday.getTime() + 9 * 3600000);
  assert.equal(await weeklySummaries(morning), 0);
  const first = await weeklySummaries(evening);
  const second = await weeklySummaries(evening);
  assert.ok(first >= 0);
  assert.equal(second, 0);
});

// ───────────────────────────── Export and deleting an account ─────────────────────────────

test('export my data: JSON + CSV to the person’s own chat, to nobody else', async () => {
  resetCalls();
  const r = await api('POST', '/me/export', alice.token);
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const docs = callsOf('sendDocument');
  assert.ok(docs.some((d) => d.params.chat_id === 2001 && d.file!.name.endsWith('.csv')));
  const csv = docs.find((d) => d.file!.name.endsWith('.csv'))!.file!.bytes;
  assert.deepEqual([...csv.subarray(0, 3)], [0xef, 0xbb, 0xbf], 'CSV starts with a BOM for Excel');
  assert.ok(docs.every((d) => d.params.chat_id === 2001), 'only to the person');
});

test('delete account: the person gets their files first, then everything is removed', async () => {
  const bobBoot = (await api('GET', '/bootstrap', bob.token)).body;
  await api('POST', '/operations', bob.token, { type: 'expense', amountMinor: 700_000, accountId: bobBoot.accounts[0].id });
  assert.equal((await api('POST', '/me/delete', bob.token, {})).body.error, 'confirm_required');
  resetCalls();
  const r = await api('POST', '/me/delete', bob.token, { confirm: true });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  const docs = callsOf('sendDocument');
  assert.ok(docs.length >= 1 && docs.every((d) => d.params.chat_id === 2002), 'files to Bob only');
  assert.equal((await api('GET', '/me', bob.token)).status, 401, 'Bob is gone');
  const { db } = await getDb();
  assert.equal((await db.select().from(S.operations).where(eq(S.operations.userId, bob.me.id))).length, 0);
  // The owner's own account can't be deleted this way.
  assert.equal((await api('POST', '/me/delete', owner.token, { confirm: true })).body.error, 'owner_cannot_delete');
});

test('blocking: blocked person gets 403, the owner cannot be blocked; members cannot use owner routes', async () => {
  await api('PATCH', `/owner/people/${alice.me.id}`, owner.token, { blocked: true });
  assert.equal((await api('GET', '/home', alice.token)).body.error, 'blocked');
  await api('PATCH', `/owner/people/${alice.me.id}`, owner.token, { blocked: false });
  assert.equal((await api('GET', '/home', alice.token)).status, 200);
  assert.equal((await api('PATCH', `/owner/people/${owner.me.id}`, owner.token, { blocked: true })).body.error, 'cannot_block_owner');
  assert.equal((await api('PATCH', `/owner/people/${owner.me.id}`, alice.token, { vip: true })).status, 403);
  assert.equal((await api('GET', '/owner/people', alice.token)).status, 403);
});

// ───────────────────────────── Owner panel and scheduled jobs ─────────────────────────────

test('Connect bot sets webhook with secret, commands and menu in 3 languages', async () => {
  resetCalls();
  const r = await api('POST', '/owner/connect-bot', owner.token, undefined, { 'x-forwarded-host': 'my-money-app.vercel.app' });
  assert.equal(r.body.ok, true, JSON.stringify(r.body));
  const wh = callsOf('setWebhook')[0];
  assert.equal(wh.params.url, 'https://my-money-app.vercel.app/api/telegram');
  assert.ok(typeof wh.params.secret_token === 'string' && (wh.params.secret_token as string).length >= 32);
  assert.ok(callsOf('setMyCommands').length >= 3);
  assert.equal(callsOf('setChatMenuButton').length, 1);
});

test('owner status lists settings by name with problems, never values', async () => {
  const s = (await api('GET', '/owner/status', owner.token)).body.status;
  assert.equal(s.settings.total, 7);
  assert.ok(!JSON.stringify(s).includes('s'.repeat(64)));
  assert.equal(s.siteUrl, 'https://my-money-app.vercel.app');
  assert.ok(s.people.active >= 2);
});

test('daily and 10-minute jobs need the cron secret and report each step', async () => {
  assert.equal((await api('GET', '/cron', null)).status, 403);
  const d = await api('GET', '/cron', null, undefined, cronAuth);
  assert.equal(d.status, 200);
  const steps = d.body.results.map((r: any) => r.step);
  for (const s of ['heartbeat', 'rates', 'recurring', 'cleanup']) assert.ok(steps.includes(s), s);
  assert.ok(d.body.results.every((r: any) => r.ok), JSON.stringify(d.body.results));
  const t = await api('POST', '/cron/tick', null, undefined, cronAuth);
  assert.equal(t.status, 200);
});

test('an error inside a route is logged; the person gets a plain error', async () => {
  fakeTg.failAll = true;
  const r = await api('POST', '/me/export', alice.token);
  fakeTg.failAll = false;
  assert.ok(r.status >= 400);
});
