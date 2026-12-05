import { test } from 'node:test';
import assert from 'node:assert/strict';
import { api, callback, botUpdate, callsOf, OWNER_TG, login, resetCalls } from './helpers';

/** Stage K: loans and nasiya (the truth check), deposits, gold, net worth, pay days, utilities, calendar, reviews. */
const { getDb } = await import('../src/db');
const S = await import('../src/db/schema');
const { eq } = await import('drizzle-orm');
const LN = await import('../src/lib/loans');
const PD = await import('../src/lib/paydays');
const DP = await import('../src/lib/deposits');
const { dayKey, addDays, monthKey, tashkentMidnight } = await import('../src/lib/dates');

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
const text = (c: { params: Record<string, unknown> }) => String(c.params.text);
const near = (a: number | null, b: number, tol: number) => assert.ok(a !== null && Math.abs(a - b) <= tol, `${a} ≉ ${b}`);

const loan = (x: Partial<import('../src/lib/loans').LoanInput> = {}): import('../src/lib/loans').LoanInput => ({
  kind: 'bank',
  receivedMinor: 1_000_000_000, // 10 mln so'm
  downMinor: 0,
  cashPriceMinor: null,
  advertisedBp: 2100,
  advertisedBasis: 'year',
  termMonths: 60,
  paymentType: 'equal',
  upfrontFeesMinor: 0,
  monthlyFeesMinor: 0,
  insuranceYearlyMinor: 0,
  contractMonthlyMinor: null,
  contractTotalMinor: null,
  schedule: null,
  ...x,
});

// ───────────────────────────── the loan truth check ─────────────────────────────

test('an honest loan: the real rate is the advertised one, no tricks', () => {
  const pay = LN.annuity(1_000_000_000, 0.21 / 12, 60)[0].amountMinor;
  const t = LN.truthCheck(loan({ contractMonthlyMinor: pay }));
  near(t.realYearlyPct, 21, 0.2);
  assert.deepEqual(t.tricks, []);
  assert.ok(t.ratio > 1.6 && t.ratio < 1.63);
});

test('"21%" on 10 mln, 25 mln to pay back: Puldon finds the real rate and says it is not 21%', () => {
  const t = LN.truthCheck(loan({ contractTotalMinor: 2_500_000_000 }));
  assert.equal(t.ratio, 2.5);
  assert.equal(t.overpaidMinor, 1_500_000_000);
  assert.ok(t.realYearlyPct! > 40, `real ${t.realYearlyPct}`);
  assert.ok(t.extraMinor! > 800_000_000, 'millions beyond an honest 21% loan');
  assert.ok(t.tricks.includes('unexplained'));
  assert.equal(t.breakdown!.interestBeyondMinor, t.extraMinor);
});

test('the trick is named when the numbers match it', () => {
  // 21% a year on the FULL 10 mln for 7 years (never shrinking) — 24.7 mln in total.
  const flat = LN.truthCheck(loan({ termMonths: 84, contractMonthlyMinor: Math.round(1_000_000_000 / 84 + 1_000_000_000 * 0.21 / 12) }));
  assert.equal(flat.matched?.trick, 'flat_on_full');
  assert.ok(flat.ratio > 2.45 && flat.ratio < 2.5);
  // "17%" taken again every month on the full amount.
  const monthly = LN.truthCheck(loan({ advertisedBp: 1700, termMonths: 12, contractMonthlyMinor: Math.round(1_000_000_000 / 12 + 1_000_000_000 * 0.17) }));
  assert.equal(monthly.matched?.trick, 'monthly_on_full');
  // "17% a year" charged as 17% a month.
  const perMonth = LN.truthCheck(loan({ advertisedBp: 1700, termMonths: 12, contractMonthlyMinor: LN.annuity(1_000_000_000, 0.17, 12)[0].amountMinor }));
  assert.equal(perMonth.matched?.trick, 'rate_is_monthly');
  near(perMonth.realYearlyPct, 204, 1);
});

test('fees, insurance and "0%" nasiya are counted in the real cost', () => {
  const pay = LN.annuity(1_000_000_000, 0.21 / 12, 36)[0].amountMinor;
  const fees = LN.truthCheck(loan({ termMonths: 36, contractMonthlyMinor: pay, upfrontFeesMinor: 50_000_000, insuranceYearlyMinor: 10_000_000 }));
  assert.ok(fees.tricks.includes('upfront_fees') && fees.tricks.includes('insurance'));
  assert.ok(fees.realYearlyPct! > 25);
  assert.equal(fees.breakdown!.insuranceMinor, 30_000_000);
  const nasiya = LN.truthCheck(loan({ kind: 'nasiya', advertisedBp: 0, termMonths: 6, receivedMinor: 600_000_000, cashPriceMinor: 600_000_000, contractTotalMinor: 720_000_000 }));
  assert.ok(nasiya.tricks.includes('zero_not_zero'));
  assert.ok(nasiya.realYearlyPct! > 60, `nasiya real ${nasiya.realYearlyPct}`);
});

test('the bank\'s schedule is checked line by line', () => {
  const fair = LN.annuity(1_000_000_000, 0.21 / 12, 12);
  const schedule = fair.map((r, k) => ({ n: r.n, amountMinor: r.amountMinor + (k === 0 ? 5_000_000 : 0), principalMinor: r.principalMinor, interestMinor: r.interestMinor + (k === 0 ? 5_000_000 : 0) }));
  const t = LN.truthCheck(loan({ termMonths: 12, schedule }));
  assert.equal(t.source, 'schedule');
  assert.ok(t.tricks.includes('schedule_interest'));
  const short = LN.truthCheck(loan({ termMonths: 12, schedule: fair.map((r) => ({ ...r, principalMinor: r.principalMinor - 2_000_000 })) }));
  assert.ok(short.tricks.includes('schedule_principal'));
});

test('payments the person records are checked against the loan', () => {
  const i = loan({ termMonths: 12 });
  const fair = LN.annuity(1_000_000_000, 0.21 / 12, 12);
  const r = LN.checkPayments(i, '2026-01-10', [
    { paidOn: '2026-01-10', amountMinor: fair[0].amountMinor, interestMinor: fair[0].interestMinor + 3_000_000, principalMinor: fair[0].principalMinor - 3_000_000 },
    { paidOn: '2026-02-09', amountMinor: fair[1].amountMinor + 1_000_000, penaltyMinor: 1_000_000 },
    { paidOn: '2026-03-10', amountMinor: fair[2].amountMinor + 500_000, feesMinor: 500_000 },
  ]);
  const kinds = r.issues.map((x) => x.kind);
  assert.ok(kinds.includes('interest_over'), 'interest above the rate');
  assert.ok(kinds.includes('penalty_on_time'), 'a penalty though paid on time');
  assert.ok(kinds.includes('hidden_fee'), 'a fee the contract never mentioned');
  assert.ok(!kinds.includes('paid_more'), 'a fee or a penalty is named once, not also as "paid more"');
  const more = LN.checkPayments(i, '2026-01-10', [{ paidOn: '2026-01-10', amountMinor: fair[0].amountMinor + 2_000_000 }]);
  assert.deepEqual(more.issues.map((x) => x.kind), ['paid_more']);
  assert.equal(r.regularPaid, 3);
  assert.ok(r.leftMinor < 1_000_000_000 && r.leftMinor > 700_000_000);
});

test('due dates keep the day, short months fall back to their last day', () => {
  assert.equal(LN.dueDate('2026-01-31', 1), '2026-01-31');
  assert.equal(LN.dueDate('2026-01-31', 2), '2026-02-28');
  assert.equal(LN.dueDate('2026-01-31', 14), '2027-02-28');
});

// ───────────────────────────── loans in the app ─────────────────────────────

test('a loan: create, truth check, "Paid" records an expense, a payment can be undone, the letter cites the law', async () => {
  const m = await member(9501, 'Aziz');
  const first = dayKey(addDays(new Date(), 3));
  const bad = await api('POST', '/loans', m.token, { lender: 'X', receivedMinor: 1, termMonths: 0, firstDue: first });
  assert.equal(bad.status, 400);
  const created = await api('POST', '/loans', m.token, {
    kind: 'bank',
    lender: 'Good Bank',
    name: 'Car',
    receivedMinor: 1_000_000_000,
    advertisedPct: '21',
    advertisedBasis: 'year',
    termMonths: 60,
    paymentType: 'equal',
    firstDue: first,
    contractTotalMinor: 2_500_000_000,
    accountId: m.accounts[0].id,
  });
  assert.equal(created.status, 200);
  const id = created.body.loan.id;
  const d = (await api('GET', `/loans/${id}`, m.token)).body;
  assert.equal(d.truth.ratio, 2.5);
  assert.ok(d.truth.realYearlyPct > 40);
  assert.equal(d.next.n, 1);
  assert.equal(d.next.due, first);
  assert.equal(d.contractLeftMinor, 2_500_000_000);

  const before = (await api('GET', '/bootstrap', m.token)).body.accounts[0].balanceMinor;
  const paid = await api('POST', `/loans/${id}/payments`, m.token, {});
  assert.equal(paid.status, 200);
  assert.equal(paid.body.payments.length, 1);
  assert.equal(paid.body.next.n, 2);
  const after = (await api('GET', '/bootstrap', m.token)).body;
  assert.equal(after.accounts[0].balanceMinor, before - paid.body.payments[0].amountMinor);
  assert.ok(after.categories.some((c: any) => c.key === 'loans'), 'a "Loans and nasiya" category was made');

  const undone = await api('DELETE', `/loans/${id}/payments/${paid.body.payments[0].id}`, m.token);
  assert.equal(undone.body.payments.length, 0);
  assert.equal((await api('GET', '/bootstrap', m.token)).body.accounts[0].balanceMinor, before, 'the expense went with it');

  for (const lang of ['uz', 'ru', 'en']) {
    const l = (await api('GET', `/loans/${id}/letter?lang=${lang}`, m.token)).body.text as string;
    assert.ok(/66/.test(l) && /Good Bank/.test(l), lang);
  }
  const list = (await api('GET', '/loans', m.token)).body.loans;
  assert.equal(list.length, 1);
  assert.ok(list[0].truth.tricks.includes('unexplained'));
});

test('the bot reminds before a loan payment and its "Paid" button records it', async () => {
  const m = await member(9502, 'Dilnoza');
  const due = dayKey(addDays(new Date(), 2));
  const id = (await api('POST', '/loans', m.token, { lender: 'Nasiya Shop', kind: 'nasiya', receivedMinor: 600_000_000, advertisedPct: 0, termMonths: 6, firstDue: due, contractTotalMinor: 720_000_000 })).body.loan.id;
  const { loanReminders } = await import('../src/server/loans');
  resetCalls();
  assert.ok((await loanReminders()) >= 1);
  assert.equal(await loanReminders(), 0, 'once');
  const msg = callsOf('sendMessage').find((c) => c.params.chat_id === 9502 && /Nasiya Shop/.test(text(c)));
  assert.ok(msg);
  const btn = JSON.stringify(msg!.params.reply_markup);
  assert.ok(btn.includes(`lp:${id}:1`));
  await botUpdate(callback(9502, `lp:${id}:1`));
  const d = (await api('GET', `/loans/${id}`, m.token)).body;
  assert.equal(d.payments.length, 1);
  assert.equal(d.payments[0].amountMinor, 120_000_000);
  await botUpdate(callback(9502, `lp:${id}:1`));
  assert.equal((await api('GET', `/loans/${id}`, m.token)).body.payments.length, 1, 'pressing twice records once');
});

test('loans join the debt plan at their real rate, and count as debts in net worth', async () => {
  const m = await member(9503, 'Sardor');
  await api('POST', '/loans', m.token, { lender: 'Micro', kind: 'micro', receivedMinor: 500_000_000, advertisedPct: 30, termMonths: 12, firstDue: dayKey(addDays(new Date(), 10)), contractMonthlyMinor: 60_000_000 });
  const plan = (await api('GET', '/debtplan', m.token)).body;
  const l = (plan.plan ?? plan.debtplan ?? plan).debts.find((d: any) => d.id < 0);
  assert.ok(l, 'the loan is in the plan');
  assert.ok(l.interestBp > 3000, 'at the real rate, above the advertised 30%');
  const nw = (await api('GET', '/networth', m.token)).body.now;
  assert.ok(nw.parts.loans > 0);
});

// ───────────────────────────── deposits, gold, valuables, net worth ─────────────────────────────

test('deposits: expected interest, what the bank credited, a shortfall', async () => {
  const e = DP.expectedInterest({ amountMinor: 1_000_000_000, rateBp: 2400, termMonths: 12, startDate: '2026-01-15', capitalization: 'paid_out', topups: [] }, '2026-04-20');
  assert.equal(e.monthsDone, 3);
  near(e.dueByNowMinor, 60_000_000, 100);
  assert.equal(e.maturity, '2027-01-15');
  assert.equal(DP.depositShortfall(60_000_000, 50_000_000), 10_000_000);

  const m = await member(9504, 'Malika');
  const start = dayKey(addDays(new Date(), -95));
  const dep = (await api('POST', '/deposits', m.token, { bank: 'Safe Bank', amountMinor: 1_000_000_000, ratePct: 24, termMonths: 12, startDate: start, capitalization: 'paid_out', accountId: m.accounts[0].id, recordIncome: true })).body.deposit;
  const r = (await api('POST', `/deposits/${dep.id}/credits`, m.token, { kind: 'interest', amountMinor: 20_000_000 })).body.deposit;
  assert.equal(r.creditedMinor, 20_000_000);
  assert.ok(r.shortMinor > 30_000_000, 'about 3 months due, one credited');
  const boot = (await api('GET', '/bootstrap', m.token)).body;
  assert.ok(boot.categories.some((c: any) => c.key === 'interest'), 'interest income is in "Interest" (Islamic finance sees it)');
});

const CBU_HTML = `<html><body><table class="table">
<tr><th>Weight</th><th>Sale price</th><th>Buy-back (intact)</th><th>Buy-back (damaged)</th></tr>
<tr><td>5 grams</td><td>8 958 000</td><td>7 415 000</td><td>7 300 000</td></tr>
<tr><td>10 grams</td><td>17 610 000</td><td>14 830 000</td><td>14 600 000</td></tr>
<tr><td>100 grams</td><td>168 300 000</td><td>148 300 000</td><td>146 000 000</td></tr>
</table></body></html>`;

test('gold: Central Bank bar prices; bars at their own price, jewellery as an estimate; zakat counts it', async () => {
  const W = await import('../src/server/wealth');
  const p = W.parseGoldTable(CBU_HTML, '2026-11-17')!;
  assert.equal(p.bars.length, 3);
  assert.deepEqual(p.bars[0], { grams: 5, saleMinor: 895_800_000, buybackMinor: 741_500_000 });
  assert.equal(p.buybackGramMinor, 148_300_000);
  assert.equal(W.parseGoldTable('<p>nothing</p>', 'x'), null);
  W.setGoldFetcher(async () => W.parseGoldTable(CBU_HTML, dayKey(new Date())));
  assert.equal((await api('POST', '/owner/gold/refresh', dev.token)).body.saved, 3);

  const m = await member(9505, 'Nodira');
  assert.equal((await api('POST', '/gold', m.token, { kind: 'jewelry', name: 'Ring', grams: '4.5', fineness: 584 })).status, 400, 'unknown fineness');
  await api('POST', '/gold', m.token, { kind: 'bar', name: 'Bar', grams: '5', fineness: 999 });
  await api('POST', '/gold', m.token, { kind: 'jewelry', name: 'Ring', grams: '4.5', fineness: 585, paidMinor: 400_000_000 });
  const g = (await api('GET', '/gold', m.token)).body.gold;
  const bar = g.items.find((x: any) => x.kind === 'bar');
  const ring = g.items.find((x: any) => x.kind === 'jewelry');
  assert.equal(bar.valueMinor, 741_500_000, "the 5 g bar's own buy-back price");
  assert.equal(bar.saleMinor, 895_800_000);
  assert.equal(bar.estimate, false);
  assert.equal(ring.estimate, true);
  assert.equal(ring.valueMinor, Math.round(4.5 * 1_483_000_00 * (585 / 999.9)));
  assert.equal(g.totalMinor, bar.valueMinor + ring.valueMinor);

  await api('PATCH', '/islamic', m.token, { enabled: true });
  const z = (await api('GET', '/islamic', m.token)).body.islamic.zakat;
  assert.equal(z.goldItems, g.totalMinor);

  await api('POST', '/valuables', m.token, { kind: 'car', name: 'Cobalt', valueMinor: 12_000_000_000 });
  const nw = (await api('GET', '/networth', m.token)).body.now;
  assert.equal(nw.parts.gold, g.totalMinor);
  assert.equal(nw.parts.valuables, 12_000_000_000);
});

// ───────────────────────────── pay days ─────────────────────────────

test('two pay days: the period runs to the next pay day', () => {
  const cfg = { mode: 'two' as const, days: [25, 10], amounts: [6_000_000_00, 4_000_000_00], reservePct: 10 };
  assert.deepEqual(PD.payPeriod(cfg, '2026-11-17'), { start: '2026-11-10', next: '2026-11-25', amountMinor: 4_000_000_00 });
  assert.deepEqual(PD.payPeriod(cfg, '2026-11-26'), { start: '2026-11-25', next: '2026-12-10', amountMinor: 6_000_000_00 });
  assert.deepEqual(PD.payPeriod(cfg, '2026-11-03'), { start: '2026-10-25', next: '2026-11-10', amountMinor: 6_000_000_00 });
  const r = PD.computeSafePeriod({ today: '2026-11-17', cfg, savingsPct: 10, incomeInPeriodMinor: 0, spentBeforeTodayMinor: 0, spentTodayMinor: 0, committedMinor: 0 });
  assert.equal(r.nextPayDay, '2026-11-25');
  assert.equal(r.planMinor, 3_600_000_00);
  assert.equal(r.daysLeft, 8);
  assert.equal(r.dailyMinor, 45_000_000);
  assert.equal(PD.irregularPlan([0, 0, 0], 10, 10), null);
  assert.equal(PD.irregularPlan([3_000_000_00, 5_000_000_00, 4_000_000_00], 10, 10), 3_240_000_00);
});

test('settings: pay days are checked, saved, and Home plans until the next pay day', async () => {
  const m = await member(9506, 'Bekzod');
  assert.equal((await api('PATCH', '/me/settings', m.token, { payCfg: { mode: 'two', days: [10, 10], amounts: [1, 1] } })).status, 400);
  assert.equal((await api('PATCH', '/me/settings', m.token, { payCfg: { mode: 'two', days: [10, 31], amounts: [1, 1] } })).status, 400);
  const ok = await api('PATCH', '/me/settings', m.token, { payCfg: { mode: 'two', days: [10, 25], amounts: [400_000_000, 600_000_000] } });
  assert.equal(ok.status, 200);
  const me = (await api('GET', '/me', m.token)).body.me;
  assert.deepEqual(me.payCfg.days, [10, 25]);
  const home = (await api('GET', '/home', m.token)).body.home;
  assert.equal(home.payMode, 'two');
  assert.ok(home.safe.nextPayDay, 'Home knows the next pay day');
  assert.ok(home.safe.planMinor > 0);
});

// ───────────────────────────── utilities, calendar, subscriptions ─────────────────────────────

test('meters: usage, cost of a unit, a jump is flagged; a lower reading is refused', async () => {
  const { meterMonths } = await import('../src/server/household');
  const rows = meterMonths([
    { month: '2026-06', reading: 1000, billMinor: null },
    { month: '2026-07', reading: 1100, billMinor: 6_000_000 },
    { month: '2026-08', reading: 1210, billMinor: 6_600_000 },
    { month: '2026-09', reading: 1310, billMinor: 6_000_000 },
    { month: '2026-10', reading: 1560, billMinor: 15_000_000 },
  ]);
  assert.equal(rows[1].usage, 100);
  assert.equal(rows[1].unitCostMinor, 60_000);
  assert.equal(rows[4].jump, true);
  assert.ok(rows[4].jumpPct! > 100);
  assert.equal(rows[3].jump, false);

  const m = await member(9507, 'Jasur');
  const meter = (await api('POST', '/meters', m.token, { kind: 'electricity', name: 'Electricity', unit: 'kWh', remindDay: 5 })).body.meter;
  const lm = monthKey(addDays(new Date(), -31));
  await api('POST', `/meters/${meter.id}/readings`, m.token, { month: lm, reading: '1200' });
  assert.equal((await api('POST', `/meters/${meter.id}/readings`, m.token, { month: monthKey(new Date()), reading: '1100' })).body.error, 'reading_lower');
  const before = (await api('GET', '/bootstrap', m.token)).body.accounts[0].balanceMinor;
  const r = (await api('POST', `/meters/${meter.id}/readings`, m.token, { month: monthKey(new Date()), reading: '1350', billMinor: 9_000_000, accountId: m.accounts[0].id })).body.meter;
  assert.equal(r.last.usage, 150);
  await api('POST', `/meters/${meter.id}/readings`, m.token, { month: monthKey(new Date()), reading: '1351', billMinor: 9_000_000, accountId: m.accounts[0].id });
  assert.equal((await api('GET', '/bootstrap', m.token)).body.accounts[0].balanceMinor, before - 9_000_000, 'the bill is recorded once');
});

test('the money calendar shows pay days, loan payments and meter days', async () => {
  const m = await member(9508, 'Kamola');
  const due = dayKey(addDays(new Date(), 4));
  await api('PATCH', '/me/settings', m.token, { payCfg: { mode: 'two', days: [10, 25], amounts: [400_000_000, 600_000_000] } });
  await api('POST', '/loans', m.token, { lender: 'Phone shop', kind: 'nasiya', receivedMinor: 300_000_000, advertisedPct: 0, termMonths: 3, firstDue: due, contractTotalMinor: 330_000_000 });
  await api('POST', '/meters', m.token, { kind: 'gas', name: 'Gas', unit: 'm³', remindDay: 20 });
  const from = dayKey(new Date());
  const to = dayKey(addDays(new Date(), 40));
  const items = (await api('GET', `/calendar?from=${from}&to=${to}`, m.token)).body.items as any[];
  assert.ok(items.some((x) => x.kind === 'loan' && x.date === due && x.amountMinor === 110_000_000));
  assert.ok(items.some((x) => x.kind === 'pay_day'));
  assert.ok(items.some((x) => x.kind === 'meter' && x.title === 'Gas'));
  assert.ok(items.every((x, i) => i === 0 || items[i - 1].date <= x.date), 'in date order');
  assert.deepEqual((await api('GET', `/calendar?from=${from}&to=${dayKey(addDays(new Date(), 90))}`, m.token)).body.items, [], 'at most 62 days');
});

test('subscriptions: keep, ignore, a reminder to cancel', async () => {
  const m = await member(9509, 'Otabek');
  const marked = (await api('POST', '/subscriptions/mark', m.token, { key: 'netflix', status: 'cancel', remindOn: dayKey(new Date()) })).body;
  assert.ok(Array.isArray(marked.items));
  const { subscriptionReminders } = await import('../src/server/household');
  const { db } = await getDb();
  const [row] = await db.select().from(S.subscriptionMarks).where(eq(S.subscriptionMarks.userId, m.me.id));
  assert.equal(row.status, 'cancel');
  resetCalls();
  const noon = new Date(tashkentMidnight(...(dayKey(new Date()).split('-').map(Number) as [number, number, number])).getTime() + 12 * 3600000);
  assert.ok((await subscriptionReminders(noon)) >= 1);
  assert.ok(callsOf('sendMessage').some((c) => c.params.chat_id === 9509 && /netflix/.test(text(c))));
  assert.equal((await api('POST', '/subscriptions/mark', m.token, { key: 'netflix', status: 'never' })).status, 400);
});

// ───────────────────────────── reviews ─────────────────────────────

test('month in review: in, spent, left; the bot sends it on the 1st; the year picture goes to the chat', async () => {
  const m = await member(9510, 'Shahzoda');
  const cat = (key: string) => m.categories.find((c: any) => c.key === key).id;
  const lastMonthDay = addDays(tashkentMidnight(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, 1), -10);
  await api('POST', '/operations', m.token, { type: 'income', amountMinor: 1_000_000_000, accountId: m.accounts[0].id, categoryId: cat('salary'), occurredAt: lastMonthDay.toISOString() });
  await api('POST', '/operations', m.token, { type: 'expense', amountMinor: 300_000_000, accountId: m.accounts[0].id, categoryId: cat('food'), occurredAt: lastMonthDay.toISOString() });
  const month = monthKey(lastMonthDay);
  const r = (await api('GET', `/review/month?month=${month}`, m.token)).body.review;
  assert.equal(r.incomeMinor, 1_000_000_000);
  assert.equal(r.spentMinor, 300_000_000);
  assert.equal(r.savedMinor, 700_000_000);
  assert.equal(r.savingsRate, 70);

  const { reviewMessages } = await import('../src/server/household');
  const [y, mo] = monthKey(new Date()).split('-').map(Number);
  const firstAt11 = new Date(tashkentMidnight(y, mo, 1).getTime() + 11 * 3600000);
  resetCalls();
  await reviewMessages(firstAt11, 60000);
  const sent = callsOf('sendMessage').find((c) => c.params.chat_id === 9510);
  assert.ok(sent && /Last month/.test(text(sent)));
  resetCalls();
  await reviewMessages(firstAt11, 60000);
  assert.ok(!callsOf('sendMessage').some((c) => c.params.chat_id === 9510), 'once a month');

  const year = (await api('GET', `/review/year?year=${new Date().getUTCFullYear()}`, m.token)).body.review;
  assert.ok(year.monthly.length >= 1);
  const jpeg = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3]).toString('base64');
  assert.equal((await api('POST', '/review/image', m.token, { image: jpeg })).status, 200);
  assert.ok(callsOf('sendPhoto').some((c) => c.params.chat_id === 9510));
  assert.equal((await api('POST', '/review/image', m.token, { image: 'not base64!' })).status, 400);
});

// ───────────────────────────── inflation, backup ─────────────────────────────

test('inflation: the owner enters the monthly figures; so\'m savings shrink in buying power', async () => {
  assert.equal((await api('PUT', '/owner/inflation', dev.token, { month: '2026-13', pct: 1 })).status, 400);
  const y = new Date().getUTCFullYear();
  await api('PUT', '/owner/inflation', dev.token, { month: `${y}-01`, pct: 1, url: 'https://stat.uz/en/' });
  await api('PUT', '/owner/inflation', dev.token, { month: `${y}-02`, pct: '0,5' });
  const m = await member(9511, 'Lola');
  await api('POST', '/operations', m.token, { type: 'income', amountMinor: 1_015_000_000, accountId: m.accounts.find((a: any) => a.currency === 'UZS').id, categoryId: m.categories.find((c: any) => c.key === 'salary').id });
  const r = (await api('GET', '/inflation', m.token)).body;
  assert.equal(r.inflation.months, 2);
  assert.equal(r.inflation.yearPct, 1.5);
  assert.ok(r.inflation.lostMinor > 14_000_000 && r.inflation.lostMinor < 16_000_000);
  assert.equal(r.official.url, 'https://stat.uz/en/');
  assert.equal((await api('PUT', '/owner/inflation', m.token, { month: `${y}-03`, pct: 1 })).status, 403);
});

test('a personal backup carries loans, deposits, gold, meters and pay days', async () => {
  const m = await member(9512, 'Ravshan');
  await api('POST', '/loans', m.token, { lender: 'B', receivedMinor: 100_000_000, advertisedPct: 20, termMonths: 6, firstDue: dayKey(addDays(new Date(), 5)) });
  await api('POST', '/gold', m.token, { kind: 'coin', name: 'Coin', grams: '7.78', fineness: 999 });
  const { buildPersonalBackup } = await import('../src/server/export');
  const { db } = await getDb();
  const [u] = await db.select().from(S.users).where(eq(S.users.id, m.me.id));
  const b = await buildPersonalBackup(u);
  const { gunzipSync } = await import('node:zlib');
  const j = JSON.parse(gunzipSync(b.json).toString('utf8'));
  assert.equal(j.data.loans.length, 1);
  assert.equal(j.data.gold_items.length, 1);
  assert.ok(Array.isArray(j.data.meter_readings));
});
