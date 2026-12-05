import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, callsOf, OWNER_TG, login, resetCalls } from './helpers';

/** Islamic finance. */
const { getDb } = await import('../src/db');
const S = await import('../src/db/schema');
const { eq } = await import('drizzle-orm');
const { toHijri, nextHijriDate, daysBetween } = await import('../src/lib/hijri');
const { zakatDue } = await import('../src/lib/islamic');
const { setMetalFetcher, islamicReminders } = await import('../src/server/islamic');

// Offline prices: 1 g gold = 1 000 000 so'm, 1 g silver = 15 000 so'm (per troy ounce here).
setMetalFetcher(async (m) => (m === 'xau' ? 1_000_000 : 15_000) * 31.1034768);

const owner = await login(OWNER_TG, { lang: 'en' });
async function member(id: number) {
  const s = await login(id, { lang: 'en' });
  await api('POST', '/me/join', s.token, {});
  const r = (await api('GET', '/owner/people', owner.token)).body.requests.find((x: any) => x.telegramId === id);
  await api('POST', `/owner/requests/${r.id}`, owner.token, { approve: true });
  const { db } = await getDb();
  await db.update(S.users).set({ botStarted: true }).where(eq(S.users.id, s.me.id));
  const boot = (await api('GET', '/bootstrap', s.token)).body;
  return { ...s, cash: boot.accounts[0].id as number };
}
const cat = async (token: string, key: string) => (await api('GET', '/bootstrap', token)).body.categories.find((c: any) => c.key === key);

test('Hijri calendar and the zakat rule', () => {
  const h = toHijri(new Date('2026-11-16T07:00:00Z'));
  assert.deepEqual([h.year, h.month], [1448, 6]);
  const r = nextHijriDate(9, 1, new Date('2026-11-16T07:00:00Z'))!;
  assert.deepEqual([toHijri(r).month, toHijri(r).day], [9, 1]);
  assert.ok(daysBetween(new Date('2026-11-16T07:00:00Z'), r) > 0);
  assert.equal(zakatDue(100_000_000_00, 85_000_000_00), 2_500_000_00);
  assert.equal(zakatDue(80_000_000_00, 85_000_000_00), 0);
  assert.equal(zakatDue(80_000_000_00, null), 0);
});

test('switching on adds the giving categories; zakat from balances, gold, debts; giving and riba', async () => {
  const u = await member(7101);
  assert.equal((await api('GET', '/islamic', u.token)).body.islamic.settings.enabled, false);
  assert.equal(await cat(u.token, 'zakat'), undefined);
  await api('PATCH', '/islamic', u.token, { enabled: true });
  const zakatCat = await cat(u.token, 'zakat');
  assert.equal(zakatCat.name, 'Zakat');
  assert.ok(await cat(u.token, 'interest'));
  assert.equal((await api('GET', '/me', u.token)).body.me.islamicEnabled, true);
  // 90 000 000 so'm in cash + 10 g gold (10 000 000) − 5 000 000 I owe = 95 000 000 ≥ nisab 85 g gold (85 000 000).
  await api('POST', '/operations', u.token, { type: 'income', amountMinor: 9_000_000_000, accountId: u.cash });
  await api('POST', '/debts', u.token, { direction: 'i_owe', person: 'Akmal', amountMinor: 500_000_000, currency: 'UZS' });
  await api('PATCH', '/islamic', u.token, { goldGrams: 10, zakatDate: '2026-01-10' });
  let o = (await api('GET', '/islamic', u.token)).body.islamic;
  assert.equal(o.zakat.nisab, 8_500_000_000);
  assert.equal(o.zakat.gold, 1_000_000_000);
  assert.equal(o.zakat.payable, 500_000_000);
  assert.equal(o.zakat.net, 9_500_000_000);
  assert.equal(o.zakat.due, 237_500_000); // 2.5%
  assert.ok(o.zakat.cycle.next > '2026-11-16');
  // Giving zakat (recorded as an expense in the Zakat category) counts as paid.
  await api('POST', '/operations', u.token, { type: 'expense', amountMinor: 100_000_000, accountId: u.cash, categoryId: zakatCat.id });
  o = (await api('GET', '/islamic', u.token)).body.islamic;
  assert.equal(o.zakat.paid, 100_000_000);
  assert.equal(o.giving.byKey.zakat, 100_000_000);
  // Silver nisab is lower.
  await api('PATCH', '/islamic', u.token, { nisabBasis: 'silver' });
  assert.equal((await api('GET', '/islamic', u.token)).body.islamic.zakat.nisab, 892_500_000);
  // Riba: interest received, then given away as sadaqa (♻ note) — the rest is shown.
  await api('POST', '/operations', u.token, { type: 'income', amountMinor: 30_000_000, accountId: u.cash, categoryId: (await cat(u.token, 'interest')).id });
  await api('POST', '/operations', u.token, { type: 'expense', amountMinor: 10_000_000, accountId: u.cash, categoryId: (await cat(u.token, 'sadaqa')).id, note: '♻ Interest given away' });
  o = (await api('GET', '/islamic', u.token)).body.islamic;
  assert.deepEqual([o.riba.interest, o.riba.givenAway, o.riba.left], [30_000_000, 10_000_000, 20_000_000]);
  assert.equal(o.sadaqaMonth.given, 10_000_000);
  // Wrong input is refused.
  assert.equal((await api('PATCH', '/islamic', u.token, { nisabBasis: 'copper' })).status, 400);
  assert.equal((await api('PATCH', '/islamic', u.token, { zakatDate: '10.01.2026' })).status, 400);
  // Switching off hides the categories; the records stay.
  await api('PATCH', '/islamic', u.token, { enabled: false });
  assert.equal((await cat(u.token, 'zakat')).hidden, true);
  assert.equal((await api('GET', '/operations', u.token)).body.items.length, 4);
});

test('fitr counts the family group; reminders come once, only to people who switched it on', async () => {
  const u = await member(7102);
  await api('PATCH', '/islamic', u.token, { enabled: true, fitrPerPersonMinor: 1_500_000 });
  const fam = (await api('POST', '/circles', u.token, { kind: 'family', name: 'Home' })).body.circle;
  await api('POST', `/circles/${fam.id}/members`, u.token, { name: 'Malika' });
  await api('POST', `/circles/${fam.id}/members`, u.token, { name: 'Kamola', role: 'child' });
  let o = (await api('GET', '/islamic', u.token)).body.islamic;
  assert.equal(o.fitr.household, 3);
  assert.equal(o.fitr.total, 4_500_000);
  await api('PATCH', '/islamic', u.token, { householdSize: 5 });
  o = (await api('GET', '/islamic', u.token)).body.islamic;
  assert.equal(o.fitr.total, 7_500_000);
  // Zakat date 7 days from now (same Hijri date): a reminder, once.
  const in7 = new Date(Date.now() + 7 * 86400000 + 5 * 3600000).toISOString().slice(0, 10);
  const h = toHijri(new Date(`${in7}T12:00:00+05:00`));
  const lastYear = nextHijriDate(h.month, h.day, new Date(Date.now() - 360 * 86400000))!;
  await api('PATCH', '/islamic', u.token, { zakatDate: new Date(lastYear.getTime() + 5 * 3600000).toISOString().slice(0, 10) });
  const other = await member(7103); // never switched on
  void other;
  resetCalls();
  await islamicReminders(new Date());
  await islamicReminders(new Date());
  const mine = callsOf('sendMessage').filter((c) => c.params.chat_id === 7102 && /zakat/i.test(String(c.params.text)));
  assert.equal(mine.length, 1);
  assert.equal(callsOf('sendMessage').filter((c) => c.params.chat_id === 7103).length, 0);
});
