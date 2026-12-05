import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, botUpdate, callback, callsOf, OWNER_TG, login, privateMessage, putTgFile, resetCalls } from './helpers';

/** Regression tests for the findings of the independent review (all fixed). */
const { getDb } = await import('../src/db');
const S = await import('../src/db/schema');
const { eq } = await import('drizzle-orm');
const { processDueRecurring } = await import('../src/server/plan');
const { dayKey } = await import('../src/lib/dates');

const owner = await login(OWNER_TG, { lang: 'en' });

async function member(id: number) {
  const s = await login(id);
  const reqs = (await api('POST', '/me/join', s.token, {})).body;
  void reqs;
  const list = (await api('GET', '/owner/people', owner.token)).body.requests;
  const r = list.find((x: any) => x.telegramId === id);
  await api('POST', `/owner/requests/${r.id}`, owner.token, { approve: true });
  const boot = (await api('GET', '/bootstrap', s.token)).body;
  return { ...s, cash: boot.accounts[0].id as number, cats: boot.categories as any[] };
}

test('two people redeeming the last invite at the same time: only one gets in', async () => {
  const inviter = await member(5002);
  const code = (await api('GET', '/invite', inviter.token)).body.invite.code;
  // Use 4 of the 5 invites first, so only one is left.
  for (let i = 0; i < 4; i++) await api('POST', '/me/invite', (await login(5110 + i)).token, { code });
  const a = await login(5101);
  const b = await login(5102);
  const [ra, rb] = await Promise.all([api('POST', '/me/invite', a.token, { code }), api('POST', '/me/invite', b.token, { code })]);
  const results = [ra.body.result, rb.body.result].sort();
  assert.deepEqual(results, ['full', 'ok']);
});

test('pressing "which amount" twice saves only once', async () => {
  const u = await member(5003);
  const { db } = await getDb();
  await db.update(S.users).set({ botStarted: true }).where(eq(S.users.id, u.me.id));
  resetCalls();
  await botUpdate(privateMessage(5003, '5 2'));
  const data = JSON.stringify(callsOf('sendMessage').at(-1)!.params.reply_markup).match(/qa:\d+:0/)![0];
  await Promise.all([botUpdate(callback(5003, data)), botUpdate(callback(5003, data))]);
  const ops = (await api('GET', '/operations', u.token)).body.items;
  assert.equal(ops.length, 1);
});

test('editing only the note of a cross-currency transfer keeps the received amount', async () => {
  const u = await member(5004);
  const usd = (await api('POST', '/accounts', u.token, { name: 'USD', currency: 'USD' })).body.account.id;
  const t = (await api('POST', '/operations', u.token, { type: 'transfer', amountMinor: 1_000_000, accountId: u.cash, toAccountId: usd, toAmountMinor: 99 })).body.operation;
  const edited = (await api('PATCH', `/operations/${t.id}`, u.token, { note: 'exchange office' })).body.operation;
  assert.equal(edited.toAmountMinor, 99);
});

test('changing the main currency converts the plan and budgets', async () => {
  const u = await member(5005);
  const food = u.cats.find((c) => c.key === 'food').id;
  await api('PATCH', '/me/settings', u.token, { monthlyIncomeMinor: 1_280_000_000, planManualMinor: 640_000_000 }); // 12.8M / 6.4M so'm
  await api('POST', '/budgets', u.token, { categoryId: food, amountMinor: 128_000_000 }); // 1.28M so'm
  const me = (await api('PATCH', '/me/settings', u.token, { mainCurrency: 'USD' })).body.me;
  assert.equal(me.monthlyIncomeMinor, 100_000); // $1000.00
  assert.equal(me.planManualMinor, 50_000);
  const plan = (await api('GET', '/plan', u.token)).body;
  assert.equal(plan.budgets[0].amountMinor, 10_000); // $100.00
});

test('goals: cannot take out more than saved; debts: lowering the amount to what is paid settles it', async () => {
  const u = await member(5006);
  const g = (await api('POST', '/goals', u.token, { name: 'Trip', targetMinor: 1000, currency: 'UZS' })).body.goal;
  await api('POST', `/goals/${g.id}/entries`, u.token, { amountMinor: 300 });
  assert.equal((await api('POST', `/goals/${g.id}/entries`, u.token, { amountMinor: -500 })).body.error, 'invalid_amount');
  const d = (await api('POST', '/debts', u.token, { direction: 'i_owe', person: 'Ali', amountMinor: 1000, currency: 'UZS' })).body.debt;
  await api('POST', `/debts/${d.id}/pay`, u.token, { amountMinor: 600 });
  const lowered = (await api('PATCH', `/debts/${d.id}`, u.token, { amountMinor: 600 })).body.debt;
  assert.ok(lowered.settledAt);
  // Two payments at once can't overpay.
  const d2 = (await api('POST', '/debts', u.token, { direction: 'i_owe', person: 'Vali', amountMinor: 1000, currency: 'UZS' })).body.debt;
  await Promise.all([api('POST', `/debts/${d2.id}/pay`, u.token, { amountMinor: 1000 }), api('POST', `/debts/${d2.id}/pay`, u.token, { amountMinor: 1000 })]);
  const after = (await api('GET', '/plan', u.token)).body.debts.find((x: any) => x.id === d2.id);
  assert.equal(after.paidMinor, 1000);
});

test('a regular payment keeps working after its account is hidden', async () => {
  const u = await member(5007);
  const card = (await api('POST', '/accounts', u.token, { name: 'Card', currency: 'UZS' })).body.account.id;
  const day = Number(dayKey(new Date()).slice(8));
  await api('POST', '/recurring', u.token, { type: 'expense', amountMinor: 500, accountId: card, note: 'Gym', dayOfMonth: day, mode: 'auto' });
  await api('PATCH', `/accounts/${card}`, u.token, { archived: true });
  await processDueRecurring(new Date());
  const ops = (await api('GET', '/operations', u.token)).body.items;
  assert.equal(ops.length, 1);
  assert.equal(ops[0].source, 'recurring');
});

test('request bodies larger than the limit are refused', async () => {
  const r = await api('POST', '/operations', owner.token, { note: 'x'.repeat(300 * 1024) });
  assert.equal(r.status, 413);
});

test('VIP: only the owner can grant it; it unlocks every reward and +15 invites, and the person is told', async () => {
  const u = await member(5009);
  const { db } = await getDb();
  await db.update(S.users).set({ botStarted: true }).where(eq(S.users.id, u.me.id));
  // A member can't make themselves VIP.
  assert.equal((await api('PATCH', `/owner/people/${u.me.id}`, u.token, { vip: true })).status, 403);
  assert.equal((await api('GET', '/invite', u.token)).body.invite.limit, 5);
  resetCalls();
  await api('PATCH', `/owner/people/${u.me.id}`, owner.token, { vip: true });
  const inv = (await api('GET', '/invite', u.token)).body.invite;
  assert.equal(inv.rewards.vip, true);
  assert.equal(inv.rewards.extraIcons, true);
  assert.equal(inv.rewards.earlyAccess, true);
  assert.equal(inv.limit, 20);
  assert.ok(callsOf('sendMessage').some((c) => c.params.chat_id === 5009 && /VIP/.test(String(c.params.text))));
  // Unlocked reward icons now work for them.
  assert.equal((await api('POST', '/categories', u.token, { kind: 'expense', name: 'Pets', icon: 'paw' })).status, 200);
  const people = (await api('GET', '/owner/people', owner.token)).body.people;
  assert.equal(people.find((p: any) => p.id === u.me.id).vip, true);
  // Removing VIP takes the extras away again.
  await api('PATCH', `/owner/people/${u.me.id}`, owner.token, { vip: false });
  assert.equal((await api('GET', '/invite', u.token)).body.invite.limit, 5);
});

test('a transfer without "To" says so clearly', async () => {
  const u = await member(5010);
  const r = await api('POST', '/operations', u.token, { type: 'transfer', amountMinor: 20_220_000, accountId: u.cash, toAccountId: null });
  assert.equal(r.status, 400);
  assert.equal(r.body.error, 'to_account_required');
  // Editing an expense into a transfer without "To" gets the same clear answer, and changes nothing.
  const e = (await api('POST', '/operations', u.token, { type: 'expense', amountMinor: 20_220_000, accountId: u.cash })).body.operation;
  const p = await api('PATCH', `/operations/${e.id}`, u.token, { type: 'transfer', toAccountId: null });
  assert.equal(p.body.error, 'to_account_required');
  assert.equal((await api('GET', `/operations/${e.id}`, u.token)).body.operation.type, 'expense');
  // With a second account it works.
  const card = (await api('POST', '/accounts', u.token, { name: 'Card', kind: 'card', currency: 'UZS' })).body.account.id;
  assert.equal((await api('PATCH', `/operations/${e.id}`, u.token, { type: 'transfer', toAccountId: card })).status, 200);
});

test('transfer with a commission: one entry saves both, edits and deletes move together', async () => {
  const u = await member(5011);
  const { db } = await getDb();
  // People who joined before this category existed don't have it: it is made on first use.
  await db.delete(S.categories).where(eq(S.categories.key, 'fees'));
  const card = (await api('POST', '/accounts', u.token, { name: 'Uzcard', kind: 'card', currency: 'UZS' })).body.account.id;
  const bal = async () => {
    const a = (await api('GET', '/accounts', u.token)).body.accounts;
    return { card: a.find((x: any) => x.id === card).balanceMinor, cash: a.find((x: any) => x.id === u.cash).balanceMinor };
  };
  const r = await api('POST', '/operations', u.token, { type: 'transfer', amountMinor: 20_000_000, accountId: card, toAccountId: u.cash, feeMinor: 220_000, note: 'cash out' });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  assert.equal(r.body.operation.feeMinor, 220_000);
  const tid = r.body.operation.id;
  assert.deepEqual(await bal(), { card: -20_220_000, cash: 20_000_000 });
  // The commission is an expense in "Fees & commissions", so analytics count only 2 200 as spending.
  const items = (await api('GET', '/operations', u.token)).body.items;
  const fee = items.find((o: any) => o.type === 'expense');
  const cats = (await api('GET', '/bootstrap', u.token)).body.categories;
  assert.equal(cats.find((c: any) => c.id === fee.categoryId).key, 'fees');
  assert.equal(fee.parentId, tid);
  assert.equal((await api('GET', `/operations/${tid}`, u.token)).body.operation.feeMinor, 220_000);
  // Editing the commission and the date: the expense follows.
  await api('PATCH', `/operations/${tid}`, u.token, { feeMinor: 300_000, occurredAt: '2026-11-14T09:50:00.000Z' });
  const fee2 = (await api('GET', `/operations/${fee.id}`, u.token)).body.operation;
  assert.equal(fee2.amountMinor, 300_000);
  assert.equal(fee2.occurredAt, '2026-11-14T09:50:00.000Z');
  // Editing only the note keeps the commission.
  await api('PATCH', `/operations/${tid}`, u.token, { note: 'Click' });
  assert.equal((await api('GET', `/operations/${tid}`, u.token)).body.operation.feeMinor, 300_000);
  // Delete → both gone; Undo → both back.
  await api('DELETE', `/operations/${tid}`, u.token);
  assert.deepEqual(await bal(), { card: 0, cash: 0 });
  await api('POST', `/operations/${tid}/restore`, u.token);
  assert.deepEqual(await bal(), { card: -20_300_000, cash: 20_000_000 });
  // Emptying the field removes the commission.
  await api('PATCH', `/operations/${tid}`, u.token, { feeMinor: null });
  assert.deepEqual(await bal(), { card: -20_000_000, cash: 20_000_000 });
  // Adding it back on edit, then turning the transfer into an expense drops the commission.
  await api('PATCH', `/operations/${tid}`, u.token, { feeMinor: 220_000 });
  assert.deepEqual(await bal(), { card: -20_220_000, cash: 20_000_000 });
  await api('PATCH', `/operations/${tid}`, u.token, { type: 'expense' });
  assert.deepEqual(await bal(), { card: -20_000_000, cash: 0 });
  // Only one "Fees & commissions" category was made, and a bad commission is refused.
  assert.equal((await db.select().from(S.categories).where(eq(S.categories.userId, u.me.id))).filter((c) => c.key === 'fees').length, 1);
  assert.equal((await api('POST', '/operations', u.token, { type: 'transfer', amountMinor: 100, accountId: card, toAccountId: u.cash, feeMinor: -5 })).status, 400);
});

test('"Show amounts in": saved per person, rates come with the app data', async () => {
  const u = await member(5012);
  assert.equal(u.me.displayCurrency ?? null, null);
  const r = await api('PATCH', '/me/settings', u.token, { displayCurrency: 'USD' });
  assert.equal(r.body.me.displayCurrency, 'USD');
  assert.equal((await api('PATCH', '/me/settings', u.token, { displayCurrency: 'GBP' })).status, 400);
  assert.equal((await api('PATCH', '/me/settings', u.token, { displayCurrency: null })).body.me.displayCurrency, null);
  const boot = (await api('GET', '/bootstrap', u.token)).body;
  assert.ok(boot.rates && typeof boot.rates.table === 'object');
});

test('exchange rate sources: Central Bank by default, global, and "my rate" learned from a real exchange', async () => {
  const u = await member(5013);
  // Default: Central Bank (helpers: 1 USD = 12 800).
  let boot = (await api('GET', '/bootstrap', u.token)).body;
  assert.equal(boot.rates.source, 'cbu');
  assert.equal(boot.rates.table.USD, 12800);
  const usd = (await api('POST', '/accounts', u.token, { name: 'Dollars', kind: 'cash', currency: 'USD' })).body.account.id;
  await api('POST', '/operations', u.token, { type: 'income', amountMinor: 130_000_000, accountId: u.cash }); // 1 300 000 so'm
  // A real exchange: 1 300 000 so'm → $100 means 13 000 per dollar.
  await api('POST', '/operations', u.token, { type: 'transfer', amountMinor: 130_000_000, accountId: u.cash, toAccountId: usd, toAmountMinor: 10_000, occurredAt: '2026-11-14T10:00:00.000Z' });
  const rates = (await api('GET', '/rates', u.token)).body;
  assert.equal(rates.mine.USD.uzsPerUnit, 13000);
  assert.equal(rates.mine.USD.from, 'auto');
  assert.equal(rates.global.table.USD, 12900);
  assert.equal(rates.mine.EUR, undefined);
  // An older exchange entered later does not replace it; a typo-like rate is ignored.
  await api('POST', '/operations', u.token, { type: 'transfer', amountMinor: 1_200_000, accountId: u.cash, toAccountId: usd, toAmountMinor: 100, occurredAt: '2026-11-01T10:00:00.000Z' });
  await api('POST', '/operations', u.token, { type: 'transfer', amountMinor: 100, accountId: u.cash, toAccountId: usd, toAmountMinor: 100, occurredAt: '2026-11-15T10:00:00.000Z' });
  assert.equal((await api('GET', '/rates', u.token)).body.mine.USD.uzsPerUnit, 13000);
  // Choosing "my rate": totals use it ($100 → 1 300 000 so'm instead of 1 280 000).
  await api('PATCH', '/me/settings', u.token, { rateSource: 'mine' });
  boot = (await api('GET', '/bootstrap', u.token)).body;
  assert.equal(boot.rates.source, 'mine');
  assert.equal(boot.rates.table.USD, 13000);
  assert.deepEqual(boot.rates.fallback, ['EUR', 'RUB']);
  const home = (await api('GET', '/home', u.token)).body.home;
  const usdBalance = home.accounts.find((a: any) => a.id === usd).balanceMinor;
  const cashBalance = home.accounts.find((a: any) => a.id === u.cash).balanceMinor;
  assert.equal(home.totalMinor, cashBalance + usdBalance * 13000); // 1 cent = 130 so'm = 13 000 tiyin
  // Global market.
  await api('PATCH', '/me/settings', u.token, { rateSource: 'global' });
  assert.equal((await api('GET', '/bootstrap', u.token)).body.rates.table.USD, 12900);
  // Typing my own rate: near the market only; null forgets it.
  assert.equal((await api('PATCH', '/me/settings', u.token, { myRates: { EUR: 1390 } })).body.error, 'rate_unlikely');
  const typed = (await api('PATCH', '/me/settings', u.token, { myRates: { EUR: '14 100,50' } })).body.me.myRates;
  assert.equal(typed.EUR.uzsPerUnit, 14100.5);
  assert.equal(typed.EUR.from, 'manual');
  assert.equal((await api('PATCH', '/me/settings', u.token, { myRates: { EUR: null } })).body.me.myRates.EUR, undefined);
  assert.equal((await api('PATCH', '/me/settings', u.token, { rateSource: 'bank' })).status, 400);
});

test('import my own export: adds what is new, skips duplicates, undo removes it all', async () => {
  const a = await member(5014);
  const { db } = await getDb();
  await db.update(S.users).set({ botStarted: true }).where(eq(S.users.id, a.me.id));
  const card = (await api('POST', '/accounts', a.token, { name: 'Uzcard', kind: 'card', currency: 'UZS' })).body.account.id;
  const usd = (await api('POST', '/accounts', a.token, { name: 'Dollars', kind: 'cash', currency: 'USD' })).body.account.id;
  const food = a.cats.find((c: any) => c.key === 'food').id;
  await api('POST', '/operations', a.token, { type: 'expense', amountMinor: 2_500_000, accountId: a.cash, categoryId: food, note: 'bozor', occurredAt: '2026-11-10T08:00:00.000Z' });
  await api('POST', '/operations', a.token, { type: 'transfer', amountMinor: 20_000_000, accountId: card, toAccountId: a.cash, feeMinor: 220_000, occurredAt: '2026-11-11T08:00:00.000Z' });
  await api('POST', '/operations', a.token, { type: 'transfer', amountMinor: 128_000_000, accountId: card, toAccountId: usd, toAmountMinor: 10_000, occurredAt: '2026-11-12T08:00:00.000Z' });
  await api('POST', '/budgets', a.token, { categoryId: food, amountMinor: 100_000_000 });
  await api('POST', '/goals', a.token, { name: 'Car', targetMinor: 5_000_000_000, currency: 'UZS' });
  await api('POST', '/debts', a.token, { direction: 'i_owe', person: 'Akmal', amountMinor: 50_000_000, currency: 'UZS' });
  resetCalls();
  assert.equal((await api('POST', '/me/export', a.token)).status, 200);
  const file = callsOf('sendDocument').find((c) => String(c.file?.name).endsWith('.json.gz'))!.file!.bytes as Buffer;

  // 1) Importing into the same person: everything is already here.
  const same = await api('POST', '/me/import', a.token, { file: file.toString('base64'), name: 'export.json.gz' });
  assert.equal(same.status, 200, JSON.stringify(same.body));
  assert.equal(same.body.import.counts.operations, 0);
  assert.equal(same.body.import.counts.skipped, 4); // expense, 2 transfers, commission
  assert.equal(same.body.import.counts.accounts, 0);
  assert.equal(same.body.import.counts.goals, 0);

  // 2) Importing into a fresh person: all of it arrives, links kept (commission → its transfer).
  const b = await member(5015);
  const r = await api('POST', '/me/import', b.token, { file: file.toString('base64'), name: 'export.json.gz' });
  const c = r.body.import.counts;
  assert.equal(c.operations, 4);
  assert.equal(c.accounts, 2); // Uzcard + Dollars (the default cash account matched the one already there)
  assert.equal(c.budgets + c.goals + c.debts, 3);
  const items = (await api('GET', '/operations', b.token)).body.items;
  const tr = items.find((o: any) => o.type === 'transfer' && o.amountMinor === 20_000_000);
  assert.equal((await api('GET', `/operations/${tr.id}`, b.token)).body.operation.feeMinor, 220_000);
  const accts = async () => (await api('GET', '/accounts', b.token)).body.accounts as any[];
  assert.equal((await accts()).find((x) => x.id === b.cash).balanceMinor, 20_000_000 - 2_500_000);
  // Importing the same file again adds nothing.
  assert.equal((await api('POST', '/me/import', b.token, { file: file.toString('base64') })).body.import.counts.operations, 0);

  // 3) Undo the first import: operations, accounts and plan it added are gone; Cash (already there) stays.
  const undo = await api('POST', `/me/imports/${r.body.import.id}/undo`, b.token);
  assert.equal(undo.status, 200, JSON.stringify(undo.body));
  assert.equal((await api('GET', '/operations', b.token)).body.items.length, 0);
  assert.deepEqual((await accts()).map((x) => x.id), [b.cash]);
  assert.equal((await api('GET', '/plan', b.token)).body.goals.length, 0);
  assert.equal((await api('POST', `/me/imports/${r.body.import.id}/undo`, b.token)).body.error, 'import_already_undone');
  // Another person cannot undo someone else's import.
  assert.equal((await api('POST', `/me/imports/${same.body.import.id}/undo`, b.token)).status, 404);

  // 4) A file that is not a Puldon export is refused, nothing added.
  assert.equal((await api('POST', '/me/import', b.token, { file: Buffer.from('{"hello":1}').toString('base64') })).body.error, 'import_unreadable');

  // 5) Forwarding the file to the bot imports it too, with an Undo button.
  await db.update(S.users).set({ botStarted: true }).where(eq(S.users.id, b.me.id));
  putTgFile('EXPORT1', file);
  resetCalls();
  await botUpdate({ message: { message_id: 77, from: { id: 5015, first_name: 'B', language_code: 'en' }, chat: { id: 5015, type: 'private' }, document: { file_id: 'EXPORT1', file_name: 'puldon-export.json.gz', file_size: file.length } } });
  const reply = callsOf('sendMessage').at(-1)!;
  assert.match(String(reply.params.text), /📥/);
  const btn = JSON.stringify(reply.params.reply_markup).match(/iu:\d+/)![0];
  assert.equal((await api('GET', '/operations', b.token)).body.items.length, 4);
  await botUpdate(callback(5015, btn));
  assert.equal((await api('GET', '/operations', b.token)).body.items.length, 0);
});
