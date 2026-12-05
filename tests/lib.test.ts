import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toNewUz, convertDict } from '../src/lib/uz';
import { formatMoney, formatMinor, parseAmountInput, minorToInput } from '../src/lib/money';
import { computeSafe } from '../src/lib/safe';
import { analyze, change, compareRange, periodRange } from '../src/lib/analytics';
import { dayKey, monthDay, nextMonthlyAfter, nextMonthlyOnOrAfter, tashkentMidnight, weekKey } from '../src/lib/dates';
import { makeConverter } from '../src/lib/rates';
import { rewardsFor } from '../src/lib/rewards';
import { DICTIONARIES } from '../src/client/i18n';

test('Uzbek new alphabet: letters converted, commands/links/placeholders/brands untouched', () => {
  assert.equal(toNewUz('Oʻzbekcha shaxsiy choy gʻalaba'), 'Özbekça şaxsiy çoy ğalaba');
  assert.equal(toNewUz('SHAXSIY Chiqish'), 'ŞAXSIY Çiqiş');
  assert.equal(toNewUz('/balance yuboring'), '/balance yuboring');
  assert.equal(toNewUz('https://t.me/x?ch=1 {shablon} @money_bot #tag'), 'https://t.me/x?ch=1 {shablon} @money_bot #tag');
  assert.equal(toNewUz('Touch ID va Telegram'), 'Touch ID va Telegram');
  assert.deepEqual(convertDict({ a: 'shu', b: ['choy'] }), { a: 'şu', b: ['çoy'] });
});

test('every app text exists in all three languages and Uzbek has no old digraphs left', () => {
  const keys = Object.keys(DICTIONARIES.en);
  for (const lang of ['uz', 'ru'] as const) assert.deepEqual(Object.keys(DICTIONARIES[lang]).sort(), [...keys].sort(), lang);
  for (const [k, v] of Object.entries(DICTIONARIES.uz)) {
    const plain = String(v).replace(/\{[^}]+\}|https?:\/\/\S+|@\w+|\/[a-z_]+/g, '');
    assert.ok(!/oʻ|gʻ|[^A-Z]sh|ch/.test(plain.replace(/Touch|English/g, '')), `old letters in uz.${k}: ${v}`);
  }
});

test('money: whole numbers, grouping, signs, currencies', () => {
  assert.equal(formatMinor(2_500_000, 'UZS'), '25 000');
  assert.equal(formatMinor(1250, 'USD'), '12.50');
  assert.equal(formatMinor(-150_000, 'UZS'), '−1 500');
  assert.equal(formatMoney(2_500_000, 'UZS', 'ru'), '25 000 сум');
  assert.equal(formatMoney(1250, 'USD', 'en', { sign: true }), '+$12.50');
  assert.equal(parseAmountInput('1 250 000'), 125_000_000);
  assert.equal(parseAmountInput('12,5'), 1250);
  assert.equal(parseAmountInput('0'), null);
  assert.equal(parseAmountInput('1.234'), null);
  assert.equal(minorToInput(1250), '12.5');
  assert.equal(minorToInput(2_500_000), '25000');
});

test('safe to spend: plan from income − savings, committed payments, daily amount fixed for the day', () => {
  const base = { dayOfMonth: 16, daysInMonth: 30, manualPlanMinor: null, expectedIncomeMinor: 1_000_000, savingsPct: 10, lastMonthIncomeMinor: 0, avgMonthlySpendMinor: null, incomeThisMonthMinor: 0, spentBeforeTodayMinor: 400_000, spentTodayMinor: 0, committedMinor: 50_000 };
  const r = computeSafe(base);
  assert.equal(r.planSource, 'income');
  assert.equal(r.planMinor, 900_000);
  assert.equal(r.daysLeft, 15);
  assert.equal(r.dailyMinor, Math.floor((900_000 - 400_000 - 50_000) / 15));
  // Spending today lowers "left today", not the daily amount.
  const later = computeSafe({ ...base, spentTodayMinor: 10_000 });
  assert.equal(later.dailyMinor, r.dailyMinor);
  assert.equal(later.leftTodayMinor, r.dailyMinor - 10_000);
  // Overspending today → "over".
  assert.equal(computeSafe({ ...base, spentTodayMinor: r.dailyMinor + 1 }).state, 'over');
  // No plan at all → "none". Manual plan wins.
  assert.equal(computeSafe({ ...base, expectedIncomeMinor: null }).state, 'none');
  assert.equal(computeSafe({ ...base, manualPlanMinor: 2_000_000 }).planSource, 'manual');
  // Income above expectations → suggestion.
  assert.equal(computeSafe({ ...base, incomeThisMonthMinor: 1_200_000 }).suggestRaiseMinor, 200_000);
  // Last day of the month: 1 day left, never divide by zero.
  assert.equal(computeSafe({ ...base, dayOfMonth: 30 }).daysLeft, 1);
});

test('analytics compares with the SAME days of the previous period', () => {
  const now = new Date(tashkentMidnight(2026, 11, 15).getTime() + 14 * 3600000); // 15 Nov 14:00
  const cur = periodRange('month', 0, now);
  const prev = compareRange('month', cur);
  assert.equal(dayKey(cur.start), '2026-11-01');
  assert.equal(dayKey(prev.start), '2026-10-01');
  assert.equal(dayKey(new Date(prev.end.getTime() - 1)), '2026-10-15', 'previous window ends on the same day number');
  // 31 March vs February (shorter): the window is cut at the end of February.
  const mar31 = new Date(tashkentMidnight(2027, 3, 31).getTime() + 20 * 3600000);
  const p2 = compareRange('month', periodRange('month', 0, mar31));
  assert.equal(dayKey(new Date(p2.end.getTime() - 1)), '2027-02-28');
  // Year boundary.
  const jan5 = tashkentMidnight(2027, 1, 5);
  assert.equal(dayKey(compareRange('month', periodRange('month', 0, jan5)).start), '2026-12-01');
  // A past month is compared in full.
  const oct = periodRange('month', 1, now);
  assert.equal(dayKey(oct.start), '2026-10-01');
  assert.equal(dayKey(new Date(oct.end.getTime() - 1)), '2026-10-31');
});

test('change: growth from zero is "new", never a fake percentage', () => {
  assert.deepEqual(change(150, 100), { kind: 'pct', value: 50 });
  assert.deepEqual(change(100, 0), { kind: 'new' });
  assert.deepEqual(change(0, 0), { kind: 'none' });
});

test('analyze: totals, categories, forecast after day 5', () => {
  const now = new Date(tashkentMidnight(2026, 11, 10).getTime() + 10 * 3600000);
  const at = (d: number) => new Date(tashkentMidnight(2026, 11, d).getTime() + 12 * 3600000);
  const ops = [
    { id: 1, type: 'expense' as const, main: 1000, categoryId: 1, occurredAt: at(2), note: null },
    { id: 2, type: 'expense' as const, main: 3000, categoryId: 2, occurredAt: at(5), note: 'big' },
    { id: 3, type: 'income' as const, main: 9000, categoryId: 9, occurredAt: at(3), note: null },
  ];
  const a = analyze(ops, 'month', 0, now, false);
  assert.equal(a.expense, 4000);
  assert.equal(a.income, 9000);
  assert.equal(a.expenseCategories[0].categoryId, 2);
  assert.equal(a.expenseCategories[0].share, 75);
  assert.equal(a.topExpenses[0].id, 2);
  assert.equal(a.forecastMinor, Math.round((4000 / 10) * 30));
  assert.equal(a.series.length, 30);
  assert.deepEqual(a.insights, [], 'no insights without history');
});

test('dates: monthly days, last day of short months, week keys', () => {
  assert.equal(monthDay(2027, 2, 31), '2027-02-28');
  assert.equal(monthDay(2026, 13, 5), '2027-01-05');
  assert.equal(nextMonthlyOnOrAfter('2026-11-15', 10), '2026-12-10');
  assert.equal(nextMonthlyOnOrAfter('2026-11-15', 15), '2026-11-15');
  assert.equal(nextMonthlyAfter('2027-01-31', 31), '2027-02-28');
  assert.equal(nextMonthlyAfter('2027-02-28', 31), '2027-03-31');
  assert.equal(weekKey(tashkentMidnight(2026, 11, 15)), '2026-W46');
  assert.equal(dayKey(new Date(Date.UTC(2026, 10, 15, 19, 30))), '2026-11-16', '00:30 Tashkent is the next day');
});

test('rates and rewards', () => {
  const conv = makeConverter({ USD: 12800 });
  assert.equal(conv(1000, 'USD', 'UZS'), 12_800_000); // $10.00 = 128 000 so'm
  assert.equal(conv(12_800_000, 'UZS', 'USD'), 1000);
  assert.equal(conv(100, 'EUR', 'UZS'), null);
  assert.equal(rewardsFor(0).badge, false);
  assert.equal(rewardsFor(1).badge, true);
  assert.equal(rewardsFor(3).extraInvites, 5);
  assert.equal(rewardsFor(5).earlyAccess, true);
});
