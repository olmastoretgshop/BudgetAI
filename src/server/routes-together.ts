import { route, ok, fail } from './router';
import * as C from './circles';
import * as F from './friends';
import * as Fam from './family';
import * as v from './validate';
import { islamicOverview, updateIslamic } from './islamic';
import { insights } from './insights';
import { groupStats } from './groupStats';
import * as GI from './groupIslamic';

/**
 * Stage F routes: family and friends groups. Every handler checks membership itself (circles.access),
 * so a circle id that isn't yours behaves as "not found".
 */

const cid = (p: Record<string, string>) => v.id(p.id, 'id');

// ── circles, members, invites ──
route('GET', '/circles', 'member', async ({ auth }) => ok(await C.listMyCircles(auth.userId)));
route('POST', '/circles', 'member', async ({ auth, body }) => ok({ circle: await C.createCircle(auth, body) }));
route('GET', '/circles/:id', 'member', async ({ auth, params }) => {
  const { circle } = await C.access(auth.userId, cid(params));
  const group = circle.kind === 'friends' ? await F.friendsOverview(auth, circle.id) : await Fam.familyOverview(auth, circle.id);
  const { unreadCounts } = await import('./chat');
  return ok({ group: { ...group, chatUnread: (await unreadCounts(auth.userId)).get(circle.id) ?? 0 } });
});
route('PATCH', '/circles/:id', 'member', async ({ auth, params, body }) => ok({ circle: await C.updateCircle(auth, cid(params), body) }));
route('DELETE', '/circles/:id', 'member', async ({ auth, params }) => ok(await C.deleteCircle(auth, cid(params))));
route('POST', '/circles/:id/delete-vote', 'member', async ({ auth, params, body }) => ok(await C.deleteVote(auth, cid(params), v.oneOf(body.action, ['start', 'approve', 'reject', 'cancel'] as const, 'action'))));
route('POST', '/circles/:id/members', 'member', async ({ auth, params, body }) => ok({ member: await C.addNameMember(auth, cid(params), body) }));
route('PATCH', '/circles/:id/members/:mid', 'member', async ({ auth, params, body }) => ok({ member: await C.updateMember(auth, cid(params), v.id(params.mid, 'mid'), body) }));
route('DELETE', '/circles/:id/members/:mid', 'member', async ({ auth, params }) => ok(await C.removeMember(auth, cid(params), v.id(params.mid, 'mid'))));
route('POST', '/circles/:id/invite', 'member', async ({ auth, params, body }) => ok({ invite: await C.createInvite(auth, cid(params), body) }));
// Invites are read and accepted by people who may not be members of Puldon yet ("user" guard).
route('GET', '/invites/:code', 'user', async ({ params }) => {
  const p = await C.previewInvite(String(params.code).slice(0, 20));
  return p ? ok({ invite: p }) : fail(410, 'invite_invalid');
});
route('POST', '/invites/:code/accept', 'user', async ({ auth, params }) => ok(await C.acceptInvite(auth.user, String(params.code).slice(0, 20))));
route('GET', '/together/balances', 'member', async ({ auth }) => ok({ balances: await F.myGroupBalances(auth.userId) }));

// ── friends: bills, settling up, events, gap, challenges ──
route('POST', '/circles/:id/splits', 'member', async ({ auth, params, body }) => ok({ split: await F.addSplit(auth, cid(params), body) }));
route('PATCH', '/circles/:id/splits/:sid', 'member', async ({ auth, params, body }) => ok({ split: await F.updateSplit(auth, cid(params), v.id(params.sid, 'sid'), body) }));
route('DELETE', '/circles/:id/splits/:sid', 'member', async ({ auth, params }) => ok(await F.deleteSplit(auth, cid(params), v.id(params.sid, 'sid'))));
route('POST', '/circles/:id/settlements', 'member', async ({ auth, params, body }) => ok({ settlement: await F.addSettlement(auth, cid(params), body) }));
route('DELETE', '/circles/:id/settlements/:sid', 'member', async ({ auth, params }) => ok(await F.deleteSettlement(auth, cid(params), v.id(params.sid, 'sid'))));
route('POST', '/circles/:id/events', 'member', async ({ auth, params, body }) => ok({ event: await F.addEvent(auth, cid(params), body) }));
route('GET', '/circles/:id/events/:eid', 'member', async ({ auth, params }) => ok({ summary: await F.eventSummary(auth, cid(params), v.id(params.eid, 'eid')) }));
route('POST', '/circles/:id/events/:eid/close', 'member', async ({ auth, params, body }) => ok(await F.closeEvent(auth, cid(params), v.id(params.eid, 'eid'), body.reopen === true)));
route('POST', '/circles/:id/gaps', 'member', async ({ auth, params, body }) => ok({ gap: await F.addGap(auth, cid(params), body) }));
route('POST', '/circles/:id/gaps/:gid/pay', 'member', async ({ auth, params, body }) => ok(await F.markGap(auth, cid(params), v.id(params.gid, 'gid'), body, body.paid !== false)));
route('POST', '/circles/:id/gaps/:gid/stop', 'member', async ({ auth, params }) => ok(await F.stopGap(auth, cid(params), v.id(params.gid, 'gid'))));
route('POST', '/circles/:id/challenges', 'member', async ({ auth, params, body }) => ok({ challenge: await F.addChallenge(auth, cid(params), body) }));
route('POST', '/circles/:id/challenges/:chid/join', 'member', async ({ auth, params, body }) => ok(await F.joinChallenge(auth, cid(params), v.id(params.chid, 'chid'), body.join !== false)));

// ── family: accounts, budget, goals, to'yona, pocket money, shopping list ──
route('POST', '/circles/:id/accounts', 'member', async ({ auth, params, body }) => ok({ account: await Fam.addFamilyAccount(auth, cid(params), body) }));
route('PATCH', '/circles/:id/accounts/:aid', 'member', async ({ auth, params, body }) => ok({ account: await Fam.updateFamilyAccount(auth, cid(params), v.id(params.aid, 'aid'), body) }));
route('POST', '/circles/:id/ops', 'member', async ({ auth, params, body }) => ok({ op: await Fam.addFamilyOp(auth, cid(params), body) }));
route('PATCH', '/circles/:id/ops/:oid', 'member', async ({ auth, params, body }) => ok({ op: await Fam.updateFamilyOp(auth, cid(params), v.id(params.oid, 'oid'), body) }));
route('DELETE', '/circles/:id/ops/:oid', 'member', async ({ auth, params }) => ok(await Fam.deleteFamilyOp(auth, cid(params), v.id(params.oid, 'oid'))));
route('POST', '/circles/:id/ops/:oid/restore', 'member', async ({ auth, params }) => ok(await Fam.deleteFamilyOp(auth, cid(params), v.id(params.oid, 'oid'), true)));
route('POST', '/circles/:id/topup', 'member', async ({ auth, params, body }) => ok({ op: await Fam.topUp(auth, cid(params), body) }));
route('POST', '/circles/:id/budgets', 'member', async ({ auth, params, body }) => ok({ budget: await Fam.setFamilyBudget(auth, cid(params), body) }));
route('POST', '/circles/:id/goals', 'member', async ({ auth, params, body }) => ok({ goal: await Fam.addFamilyGoal(auth, cid(params), body) }));
route('PATCH', '/circles/:id/goals/:gid', 'member', async ({ auth, params, body }) => ok({ goal: await Fam.updateFamilyGoal(auth, cid(params), v.id(params.gid, 'gid'), body) }));
route('POST', '/circles/:id/goals/:gid/entries', 'member', async ({ auth, params, body }) => ok({ entry: await Fam.goalEntry(auth, cid(params), v.id(params.gid, 'gid'), body) }));
route('GET', '/circles/:id/gifts', 'member', async ({ auth, params }) => ok(await Fam.listGifts(auth, cid(params))));
route('POST', '/circles/:id/gifts', 'member', async ({ auth, params, body }) => ok({ gift: await Fam.addGift(auth, cid(params), body) }));
route('PATCH', '/circles/:id/gifts/:gid', 'member', async ({ auth, params, body }) => ok({ gift: await Fam.updateGift(auth, cid(params), v.id(params.gid, 'gid'), body) }));
route('DELETE', '/circles/:id/gifts/:gid', 'member', async ({ auth, params }) => ok(await Fam.deleteGift(auth, cid(params), v.id(params.gid, 'gid'))));
route('GET', '/circles/:id/pocket/:mid', 'member', async ({ auth, params }) => ok(await Fam.pocketHistory(auth, cid(params), v.id(params.mid, 'mid'))));
route('POST', '/circles/:id/pocket/:mid', 'member', async ({ auth, params, body }) => ok({ entry: await Fam.pocketEntry(auth, cid(params), v.id(params.mid, 'mid'), body) }));
route('POST', '/circles/:id/allowance', 'member', async ({ auth, params, body }) => ok({ allowance: await Fam.setAllowance(auth, cid(params), body) }));
route('POST', '/circles/:id/list', 'member', async ({ auth, params, body }) => ok({ item: await Fam.addListItem(auth, cid(params), body) }));
route('POST', '/circles/:id/list/:lid', 'member', async ({ auth, params, body }) => ok({ item: await Fam.toggleListItem(auth, cid(params), v.id(params.lid, 'lid'), body.done !== false) }));
route('DELETE', '/circles/:id/list/:lid', 'member', async ({ auth, params }) => ok(await Fam.deleteListItem(auth, cid(params), params.lid === 'done' ? 'done' : v.id(params.lid, 'lid'))));

// ── Islamic finance (private to each person) ──
route('GET', '/islamic', 'member', async ({ auth }) => ok({ islamic: await islamicOverview(auth.user) }));
route('PATCH', '/islamic', 'member', async ({ auth, body }) => ok({ settings: await updateIslamic(auth, body) }));

// ── more insights (personal analytics) ──
route('GET', '/analytics/insights', 'member', async ({ auth }) => ok({ insights: await insights(auth.user) }));
route('GET', '/circles/:id/islamic', 'member', async ({ auth, params }) => ok({ islamic: await GI.groupIslamic(auth, cid(params)) }));
route('PATCH', '/circles/:id/islamic', 'member', async ({ auth, params, body }) => ok({ settings: await GI.updateGroupIslamic(auth, cid(params), body) }));
route('POST', '/circles/:id/fund', 'member', async ({ auth, params, body }) => ok(await GI.addFundEntry(auth, cid(params), body)));
route('DELETE', '/circles/:id/fund/:eid', 'member', async ({ auth, params }) => ok(await GI.deleteFundEntry(auth, cid(params), v.id(params.eid, 'eid'))));
route('GET', '/circles/:id/stats', 'member', async ({ auth, params }) => ok({ stats: await groupStats(auth, cid(params)) }));
