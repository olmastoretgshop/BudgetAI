import { route, ok } from './router';
import * as Bud from './budgeting';
import * as v from './validate';
import { onOperationSaved } from './money';

// Pay yourself first: when income is saved, the bot offers to put the share aside.
onOperationSaved((userId, op) => Bud.payFirstPrompt(userId, op));

/**
 * Stage H routes: budgeting method, Home widgets, the methods' screens and the money tools.
 * Everything is the person's own data; "See as → view" can only read (central rule + editable()).
 */

// ── method, settings, Home widgets ──
route('GET', '/budget', 'member', async ({ auth }) => ok({ method: auth.user.budgetMethod, cfg: Bud.cfgOf(auth.user), widgets: Bud.widgetsOf(auth.user) }));
route('PATCH', '/budget/method', 'member', async ({ auth, body }) => ok(await Bud.setMethod(auth, body)));
route('PATCH', '/budget/cfg', 'member', async ({ auth, body }) => ok({ cfg: await Bud.updateCfg(auth, body) }));
route('PATCH', '/me/home', 'member', async ({ auth, body }) => ok({ widgets: await Bud.setWidgets(auth, body.widgets) }));
route('PATCH', '/categories/:id/groups', 'member', async ({ auth, params, body }) => ok({ category: await Bud.setCategoryGroups(auth, v.id(params.id), body) }));

// ── ratio methods, Kakeibo, pay yourself first ──
route('GET', '/budget/ratio', 'member', async ({ auth }) => ok({ ratio: await Bud.ratioData(auth.user) }));
route('GET', '/budget/kakeibo', 'member', async ({ auth, url }) => ok({ kakeibo: await Bud.kakeiboData(auth.user, url.searchParams.get('month')?.slice(0, 7) ?? null), journal: await Bud.kakeiboJournal(auth.user) }));
route('PUT', '/budget/kakeibo/:month', 'member', async ({ auth, params, body }) => ok({ kakeibo: await Bud.saveMonthNote(auth, params.month, body) }));
route('GET', '/budget/payfirst', 'member', async ({ auth }) => ok({ payfirst: await Bud.payFirstData(auth.user) }));
route('POST', '/budget/payfirst/put', 'member', async ({ auth, body }) => ok({ operation: await Bud.putAside(auth, body) }));

// ── envelopes and jars ──
const mode = (m: string) => v.oneOf(m, ['envelopes', 'jars'] as const, 'mode');
route('GET', '/budget/:mode', 'member', async ({ auth, params }) => ok({ data: await Bud.envelopesData(auth.user, mode(params.mode)) }));
route('POST', '/budget/envelopes/start', 'member', async ({ auth, body }) => ok({ data: await Bud.startEnvelopes(auth, body) }));
route('POST', '/budget/jars/start', 'member', async ({ auth, body }) => ok({ data: await Bud.startJars(auth, body) }));
route('POST', '/budget/:mode/items', 'member', async ({ auth, params, body }) => ok({ envelope: await Bud.createEnvelope(auth, mode(params.mode), body) }));
route('PATCH', '/envelopes/:id', 'member', async ({ auth, params, body }) => ok({ envelope: await Bud.updateEnvelope(auth, v.id(params.id), body) }));
route('DELETE', '/envelopes/:id', 'member', async ({ auth, params }) => ok(await Bud.deleteEnvelope(auth, v.id(params.id))));
route('POST', '/envelopes/assign', 'member', async ({ auth, body }) => ok({ data: await Bud.assign(auth, body) }));
route('POST', '/envelopes/move', 'member', async ({ auth, body }) => ok({ data: await Bud.moveBetween(auth, body) }));

// ── big known costs ──
route('GET', '/bigcosts', 'member', async ({ auth }) => ok(await Bud.listBigCosts(auth.user)));
route('POST', '/bigcosts', 'member', async ({ auth, body }) => ok({ item: await Bud.createBigCost(auth, body) }));
route('PATCH', '/bigcosts/:id', 'member', async ({ auth, params, body }) => ok({ item: await Bud.updateBigCost(auth, v.id(params.id), body) }));
route('DELETE', '/bigcosts/:id', 'member', async ({ auth, params }) => ok(await Bud.deleteBigCost(auth, v.id(params.id))));
route('POST', '/bigcosts/:id/aside', 'member', async ({ auth, params, body }) => ok({ item: await Bud.bigCostAside(auth, v.id(params.id), body) }));

// ── 30-day wish list ──
route('GET', '/wishes', 'member', async ({ auth }) => ok(await Bud.listWishes(auth.user)));
route('POST', '/wishes', 'member', async ({ auth, body }) => ok({ wish: await Bud.createWish(auth, body) }));
route('POST', '/wishes/:id/decide', 'member', async ({ auth, params, body }) => ok({ wish: await Bud.decideWish(auth, v.id(params.id), body) }));
route('DELETE', '/wishes/:id', 'member', async ({ auth, params }) => ok(await Bud.deleteWish(auth, v.id(params.id))));

// ── savings challenges ──
route('GET', '/challenges', 'member', async ({ auth }) => ok({ challenges: await Bud.listChallenges(auth.user) }));
route('POST', '/challenges', 'member', async ({ auth, body }) => ok({ challenge: await Bud.createChallenge(auth, body) }));
route('POST', '/challenges/:id/mark', 'member', async ({ auth, params, body }) => ok({ challenge: await Bud.markWeek(auth, v.id(params.id), body) }));
route('DELETE', '/challenges/:id', 'member', async ({ auth, params }) => ok(await Bud.deleteChallenge(auth, v.id(params.id))));

// ── debt payoff plan ──
route('GET', '/debtplan', 'member', async ({ auth }) => ok({ plan: await Bud.debtPlanData(auth.user) }));
