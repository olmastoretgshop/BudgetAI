import { route, ok } from './router';
import * as Loans from './loans';
import * as W from './wealth';
import * as H from './household';
import { dayKey, tashkentParts } from '@/lib/dates';
import { asLang } from './messages';
import * as v from './validate';

/**
 * Stage K routes: loans and nasiya (truth check, payments, a letter to the bank), deposits, gold, valuables,
 * net worth, the inflation check, utility meters, the money calendar, subscriptions, month / year in review.
 */
const id = (p: Record<string, string>, k = 'id') => v.id(p[k], k);

// ── loans and nasiya ──
route('GET', '/loans', 'member', async ({ auth }) => ok({ loans: await Loans.listLoans(auth.user) }));
route('POST', '/loans', 'member', async ({ auth, body }) => ok({ loan: await Loans.createLoan(auth, body) }));
route('GET', '/loans/:id', 'member', async ({ auth, params }) => ok(await Loans.loanDetail(auth.user, id(params))));
route('PATCH', '/loans/:id', 'member', async ({ auth, params, body }) => ok({ loan: await Loans.updateLoan(auth, id(params), body) }));
route('DELETE', '/loans/:id', 'member', async ({ auth, params }) => ok(await Loans.deleteLoan(auth, id(params))));
route('POST', '/loans/:id/payments', 'member', async ({ auth, params, body }) => ok(await Loans.recordPayment(auth, id(params), body)));
route('DELETE', '/loans/:id/payments/:pid', 'member', async ({ auth, params }) => ok(await Loans.deletePayment(auth, id(params), id(params, 'pid'))));
route('GET', '/loans/:id/letter', 'member', async ({ auth, params, url }) => {
  const l = url.searchParams.get('lang');
  return ok({ text: await Loans.requestLetter(auth.user, id(params), l === 'ru' || l === 'en' || l === 'uz' ? l : asLang(auth.user.lang)) });
});

// ── deposits, gold, valuables, net worth, inflation ──
route('GET', '/deposits', 'member', async ({ auth }) => ok({ deposits: await W.listDeposits(auth.user) }));
route('POST', '/deposits', 'member', async ({ auth, body }) => ok({ deposit: await W.saveDeposit(auth, null, body) }));
route('PATCH', '/deposits/:id', 'member', async ({ auth, params, body }) => ok({ deposit: await W.saveDeposit(auth, id(params), body) }));
route('DELETE', '/deposits/:id', 'member', async ({ auth, params }) => ok(await W.deleteDeposit(auth, id(params))));
route('POST', '/deposits/:id/credits', 'member', async ({ auth, params, body }) => ok({ deposit: await W.addCredit(auth, id(params), body) }));
route('GET', '/gold', 'member', async ({ auth }) => ok({ gold: await W.goldValues(auth.user) }));
route('POST', '/gold', 'member', async ({ auth, body }) => ok({ item: await W.saveGold(auth, null, body) }));
route('PATCH', '/gold/:id', 'member', async ({ auth, params, body }) => ok({ item: await W.saveGold(auth, id(params), body) }));
route('DELETE', '/gold/:id', 'member', async ({ auth, params }) => ok(await W.deleteGold(auth, id(params))));
route('GET', '/valuables', 'member', async ({ auth }) => ok({ valuables: await W.listValuables(auth.userId) }));
route('POST', '/valuables', 'member', async ({ auth, body }) => ok({ item: await W.saveValuable(auth, null, body) }));
route('PATCH', '/valuables/:id', 'member', async ({ auth, params, body }) => ok({ item: await W.saveValuable(auth, id(params), body) }));
route('DELETE', '/valuables/:id', 'member', async ({ auth, params }) => ok(await W.deleteValuable(auth, id(params))));
route('GET', '/networth', 'member', async ({ auth }) => ok(await W.netWorthHistory(auth.user)));
route('GET', '/inflation', 'member', async ({ auth }) => ok({ inflation: await W.inflationCheck(auth.user), official: await W.officialInflation() }));
route('PUT', '/owner/inflation', 'owner', async (ctx) => {
  const r = await W.setInflation(ctx.body);
  return ok({ official: r });
});
route('POST', '/owner/gold/refresh', 'owner', async () => ok({ saved: await W.refreshGoldPrices() }));

// ── utility meters, the money calendar, subscriptions ──
route('GET', '/meters', 'member', async ({ auth }) => ok({ meters: await H.listMeters(auth.user) }));
route('POST', '/meters', 'member', async ({ auth, body }) => ok({ meter: await H.saveMeter(auth, null, body) }));
route('PATCH', '/meters/:id', 'member', async ({ auth, params, body }) => ok({ meter: await H.saveMeter(auth, id(params), body) }));
route('POST', '/meters/:id/readings', 'member', async ({ auth, params, body }) => ok({ meter: await H.saveReading(auth, id(params), body) }));
route('GET', '/calendar', 'member', async ({ auth, url }) => {
  const from = v.dayKeyValue(url.searchParams.get('from') ?? dayKey(new Date()), 'from') as string;
  const to = v.dayKeyValue(url.searchParams.get('to') ?? dayKey(new Date(Date.parse(from) + 31 * 86400000)), 'to') as string;
  if (Date.parse(to) - Date.parse(from) > 62 * 86400000 || to <= from) return ok({ items: [] });
  return ok({ items: await H.calendarItems(auth.user, from, to) });
});
route('GET', '/subscriptions', 'member', async ({ auth }) => ok(await H.subscriptionList(auth.user)));
route('POST', '/subscriptions/mark', 'member', async ({ auth, body }) => ok(await H.markSubscription(auth, body)));

// ── month and year in review ──
route('GET', '/review/month', 'member', async ({ auth, url }) => {
  const m = url.searchParams.get('month') ?? '';
  const t = tashkentParts(new Date());
  const last = t.month === 1 ? `${t.year - 1}-12` : `${t.year}-${String(t.month - 1).padStart(2, '0')}`;
  return ok({ review: await H.monthReview(auth.user, /^\d{4}-(0[1-9]|1[0-2])$/.test(m) ? m : last) });
});
route('GET', '/review/year', 'member', async ({ auth, url }) => ok({ review: await H.yearReview(auth.user, v.reqInt(url.searchParams.get('year') ?? new Date().getFullYear(), 'year', { min: 2020, max: 2100 })) }));
route('POST', '/review/image', 'member', async ({ auth, body }) => ok(await H.sendReviewImage(auth, body)));
