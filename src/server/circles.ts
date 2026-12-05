import { randomBytes } from 'node:crypto';
import { and, count, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import { getDb, type DB } from '@/db';
import * as S from '@/db/schema';
import type { Currency } from '@/lib/money';
import { isOwner, type Auth, type UserRow } from './auth';
import { msg, type MsgKey } from './messages';
import { bad, HttpError, notFound } from './router';
import { botUsername, esc, sendSafe } from './telegram';
import { displayName, ensureDefaults, notifyInviterJoined, openAppKeyboard } from './users';
import * as v from './validate';
import { badgeLevel } from '@/lib/rewards';
import { ADMIN_ONLY, can, FEATURES, featuresOf, GROUP_EMOJIS, RIGHTS, rightsOf, type Feature, type Right } from '@/lib/circlePerms';

/**
 * Stage F: "circles" — one family and up to two friends groups per person.
 *
 * Rules checked here, on the server, for every request:
 * - only active members of a circle can see or change anything in it;
 * - in a family, adults manage money; children see the shopping list, family goals and their own pocket money;
 * - members can be Puldon people or just a name; a name can later be claimed by a person through an invite link;
 * - nothing from anyone's personal Puldon is shown to a circle unless they choose to share it (family only).
 */

export type CircleRow = typeof S.circles.$inferSelect;
export type MemberRow = typeof S.circleMembers.$inferSelect;
export type Kind = 'family' | 'friends';

export const LIMITS = { family: 1, friends: 2 } as const; // circles per person
export const MAX_MEMBERS = { family: 12, friends: 20 } as const;
const INVITE_DAYS = 30;

const circleLabel = (c: Pick<CircleRow, 'name'>) => esc(c.name);

// ───────────────────────────── Access ─────────────────────────────

/** The circle and "me" in it. Not a member (or left) = not found, so circles of others can't even be detected. */
export async function access(userId: number, circleId: number, opts: { adult?: boolean } = {}) {
  const { db } = await getDb();
  const [c] = await db.select().from(S.circles).where(eq(S.circles.id, circleId)).limit(1);
  if (!c) throw notFound();
  const [me] = await db
    .select()
    .from(S.circleMembers)
    .where(and(eq(S.circleMembers.circleId, circleId), eq(S.circleMembers.userId, userId), isNull(S.circleMembers.leftAt)))
    .limit(1);
  if (!me) throw notFound();
  if (opts.adult && c.kind === 'family' && me.role !== 'adult') throw new HttpError(403, 'adults_only');
  return { circle: c, me };
}

/** The right to do something here (owner: all; admins: chosen; members: the group's member rights). */
export function need(circle: CircleRow, me: MemberRow, right: Right) {
  if (!can(circle, me, right)) throw new HttpError(403, 'no_right', { right });
}
export function needFeature(circle: CircleRow, f: Feature) {
  if (!featuresOf(circle)[f]) throw new HttpError(403, 'feature_off', { feature: f });
}
export { rightsOf, featuresOf };

export async function activeMembers(circleId: number, db?: DB): Promise<MemberRow[]> {
  const d = db ?? (await getDb()).db;
  return d.select().from(S.circleMembers).where(and(eq(S.circleMembers.circleId, circleId), isNull(S.circleMembers.leftAt))).orderBy(S.circleMembers.id);
}

/** A member of this circle (for "paid by", "for whom"…). Left members are refused for new records. */
export async function memberOf(circleId: number, memberId: number, opts: { includeLeft?: boolean } = {}): Promise<MemberRow> {
  const { db } = await getDb();
  const [m] = await db.select().from(S.circleMembers).where(and(eq(S.circleMembers.id, memberId), eq(S.circleMembers.circleId, circleId))).limit(1);
  if (!m || (!opts.includeLeft && m.leftAt)) throw bad('invalid', { field: 'memberId' });
  return m;
}

async function myCounts(userId: number, db?: DB) {
  const d = db ?? (await getDb()).db;
  const rows = await d
    .select({ kind: S.circles.kind, n: count() })
    .from(S.circleMembers)
    .innerJoin(S.circles, eq(S.circles.id, S.circleMembers.circleId))
    .where(and(eq(S.circleMembers.userId, userId), isNull(S.circleMembers.leftAt)))
    .groupBy(S.circles.kind);
  const out = { family: 0, friends: 0 };
  for (const r of rows) out[r.kind as Kind] = Number(r.n);
  return out;
}

// ───────────────────────────── Circles ─────────────────────────────

export async function listMyCircles(userId: number) {
  const { db } = await getDb();
  const mine = await db
    .select({ c: S.circles, me: S.circleMembers })
    .from(S.circleMembers)
    .innerJoin(S.circles, eq(S.circles.id, S.circleMembers.circleId))
    .where(and(eq(S.circleMembers.userId, userId), isNull(S.circleMembers.leftAt)))
    .orderBy(S.circles.id);
  const out = [];
  const { unreadCounts } = await import('./chat');
  const unread = await unreadCounts(userId);
  for (const r of mine) {
    const members = await activeMembers(r.c.id);
    out.push({ ...r.c, me: r.me, members: members.length, unread: unread.get(r.c.id) ?? 0 });
  }
  const counts = await myCounts(userId);
  return { circles: out, limits: LIMITS, counts };
}

export async function createCircle(auth: Auth, body: Record<string, unknown>) {
  const kind = v.oneOf(body.kind, ['family', 'friends'] as const, 'kind');
  const name = v.reqStr(body.name, 'name', 40);
  const currency = body.currency !== undefined ? v.currency(body.currency) : (auth.user.mainCurrency as Currency);
  const { db } = await getDb();
  const circle = await db.transaction(async (tx) => {
    const d = tx as unknown as DB;
    await d.execute(sql`select pg_advisory_xact_lock(${7401}, ${auth.userId})`);
    const counts = await myCounts(auth.userId, d);
    if (counts[kind] >= LIMITS[kind]) throw new HttpError(409, 'circle_limit', { kind });
    const [c] = await d.insert(S.circles).values({ kind, name, currency, createdBy: auth.userId }).returning();
    await d.insert(S.circleMembers).values({ circleId: c.id, userId: auth.userId, name: displayName(auth.user).slice(0, 40), role: kind === 'family' ? 'adult' : 'member', isOwner: true });
    return c;
  });
  return circle;
}

/** Group settings: name, description, icon, which features are on, what every member may do. */
export async function updateCircle(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle, me } = await access(auth.userId, circleId);
  need(circle, me, 'edit_group');
  const kind = circle.kind as Kind;
  const patch: Partial<CircleRow> = {};
  if (body.name !== undefined) patch.name = v.reqStr(body.name, 'name', 40);
  if (body.description !== undefined) patch.description = v.str(body.description, 'description', { max: 200, optional: true });
  if (body.emoji !== undefined) {
    if (body.emoji !== null && !GROUP_EMOJIS.includes(String(body.emoji))) throw bad('invalid', { field: 'emoji' });
    patch.emoji = (body.emoji as string | null) ?? null;
  }
  const flags = (raw: unknown, allowed: readonly string[], field: string) => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw bad('invalid', { field });
    const out: Record<string, boolean> = {};
    for (const [k, val] of Object.entries(raw as Record<string, unknown>)) {
      if (!allowed.includes(k) || typeof val !== 'boolean') throw bad('invalid', { field });
      out[k] = val;
    }
    return out;
  };
  if (body.features !== undefined) patch.features = { ...((circle.features ?? {}) as object), ...flags(body.features, FEATURES[kind], 'features') };
  if (body.memberPerms !== undefined) {
    patch.memberPerms = { ...((circle.memberPerms ?? {}) as object), ...flags(body.memberPerms, RIGHTS[kind].filter((r) => !ADMIN_ONLY.includes(r)), 'memberPerms') };
  }
  const { db } = await getDb();
  const [c] = await db.update(S.circles).set(patch).where(eq(S.circles.id, circle.id)).returning();
  return c;
}

/** Everything of a circle, gone (owner only, or the last Puldon member leaving). */
export async function wipeCircle(d: DB, circleId: number) {
  const exp = await d.select({ id: S.splitExpenses.id }).from(S.splitExpenses).where(eq(S.splitExpenses.circleId, circleId));
  if (exp.length) await d.delete(S.splitShares).where(inArray(S.splitShares.expenseId, exp.map((e) => e.id)));
  const gs = await d.select({ id: S.gaps.id }).from(S.gaps).where(eq(S.gaps.circleId, circleId));
  if (gs.length) await d.delete(S.gapPayments).where(inArray(S.gapPayments.gapId, gs.map((g) => g.id)));
  const ch = await d.select({ id: S.challenges.id }).from(S.challenges).where(eq(S.challenges.circleId, circleId));
  if (ch.length) await d.delete(S.challengeMembers).where(inArray(S.challengeMembers.challengeId, ch.map((c) => c.id)));
  const fg = await d.select({ id: S.familyGoals.id }).from(S.familyGoals).where(eq(S.familyGoals.circleId, circleId));
  if (fg.length) await d.delete(S.familyGoalEntries).where(inArray(S.familyGoalEntries.goalId, fg.map((g) => g.id)));
  for (const t of [S.circleMessages, S.circleFund, S.splitExpenses, S.settlements, S.circleEvents, S.gaps, S.challenges, S.familyAccounts, S.familyOps, S.familyBudgets, S.familyGoals, S.familyGifts, S.allowances, S.pocketEntries, S.listItems, S.circleInvites, S.circleMembers]) {
    await d.delete(t).where(eq(t.circleId, circleId));
  }
  await d.delete(S.circles).where(eq(S.circles.id, circleId));
}

// ───────────────────────────── Deleting a group: everyone must agree ─────────────────────────────
// A group belongs to all its members. The owner asks; every Puldon member must say yes (names can't vote);
// one "no" cancels it. A request left unanswered for 7 days expires. Leaving is always possible.

export type DeleteVote = { startedBy: number; startedAt: string; approved: number[] };
const VOTE_DAYS = 7;

/** The running vote, or null (an expired one is ignored). */
export function voteOf(c: Pick<CircleRow, 'deleteVote'>): DeleteVote | null {
  const v = c.deleteVote as DeleteVote | null;
  if (!v || Date.now() - new Date(v.startedAt).getTime() > VOTE_DAYS * 86400000) return null;
  return v;
}

/** Who has to say yes: every member who is on Puldon. */
export function voters(members: MemberRow[]) {
  return members.filter((m) => m.userId && !m.leftAt).map((m) => m.id);
}

async function finishDelete(circle: CircleRow, exceptUserId: number | null) {
  const { db } = await getDb();
  const others = (await activeMembers(circle.id)).filter((m) => m.userId && m.userId !== exceptUserId);
  await db.transaction(async (tx) => wipeCircle(tx as unknown as DB, circle.id));
  for (const m of others) await notifyUser(m.userId!, 'grp_deleted', { group: circleLabel(circle) });
}

export async function deleteVote(auth: Auth, circleId: number, action: 'start' | 'approve' | 'reject' | 'cancel') {
  const { circle, me } = await access(auth.userId, circleId);
  const { db } = await getDb();
  const members = await activeMembers(circle.id);
  const need = voters(members);
  const vote = voteOf(circle);

  if (action === 'start') {
    if (!me.isOwner) throw new HttpError(403, 'owner_only');
    if (need.length <= 1) {
      // Nobody else on Puldon to ask: the owner decides alone.
      await finishDelete(circle, auth.userId);
      return { deleted: true };
    }
    const v: DeleteVote = { startedBy: me.id, startedAt: new Date().toISOString(), approved: [me.id] };
    await db.update(S.circles).set({ deleteVote: v }).where(eq(S.circles.id, circle.id));
    for (const m of members) {
      if (!m.userId || m.id === me.id) continue;
      const [u] = await db.select().from(S.users).where(eq(S.users.id, m.userId)).limit(1);
      if (!u || u.status !== 'active' || !u.botStarted) continue;
      await sendSafe(u.telegramId, msg(u.lang, 'grp_delete_ask', { who: esc(me.name), group: circleLabel(circle), days: VOTE_DAYS }), {
        reply_markup: {
          inline_keyboard: [
            [
              { text: msg(u.lang, 'grp_delete_yes'), callback_data: `cd:${circle.id}:a` },
              { text: msg(u.lang, 'grp_delete_no'), callback_data: `cd:${circle.id}:r` },
            ],
          ],
        },
      });
    }
    return { vote: v, need };
  }

  if (!vote) throw new HttpError(409, 'no_vote');
  if (action === 'cancel') {
    if (!me.isOwner) throw new HttpError(403, 'owner_only');
    await db.update(S.circles).set({ deleteVote: null }).where(eq(S.circles.id, circle.id));
    return { cancelled: true };
  }
  if (!me.userId || !need.includes(me.id)) throw new HttpError(403, 'not_yours');
  if (action === 'reject') {
    await db.update(S.circles).set({ deleteVote: null }).where(eq(S.circles.id, circle.id));
    await notifyCircle(circle, [auth.userId], 'grp_delete_rejected', { who: esc(me.name), group: circleLabel(circle) });
    return { rejected: true };
  }
  // approve — under a lock, so two last "yes" at the same moment delete once.
  const done = await db.transaction(async (tx) => {
    const d = tx as unknown as DB;
    await d.execute(sql`select pg_advisory_xact_lock(${7403}, ${circle.id})`);
    const [fresh] = await d.select().from(S.circles).where(eq(S.circles.id, circle.id)).limit(1);
    const cur = fresh ? voteOf(fresh) : null;
    if (!cur) throw new HttpError(409, 'no_vote');
    const approved = [...new Set([...cur.approved, me.id])];
    const all = need.every((id) => approved.includes(id));
    if (!all) await d.update(S.circles).set({ deleteVote: { ...cur, approved } }).where(eq(S.circles.id, circle.id));
    return all;
  });
  if (done) {
    await finishDelete(circle, null);
    return { deleted: true };
  }
  return { approved: true };
}

/** Kept for the old route: DELETE /circles/:id now starts the vote. */
export const deleteCircle = (auth: Auth, circleId: number) => deleteVote(auth, circleId, 'start');

// ───────────────────────────── Members ─────────────────────────────

export async function addNameMember(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle, me } = await access(auth.userId, circleId);
  need(circle, me, 'manage_people');
  const name = v.reqStr(body.name, 'name', 40);
  const role = circle.kind === 'family' ? v.oneOf(body.role ?? 'adult', ['adult', 'child'] as const, 'role') : 'member';
  const { db } = await getDb();
  return db.transaction(async (tx) => {
    const d = tx as unknown as DB;
    await d.execute(sql`select pg_advisory_xact_lock(${7402}, ${circle.id})`);
    if ((await activeMembers(circle.id, d)).length >= MAX_MEMBERS[circle.kind as Kind]) throw new HttpError(409, 'circle_full');
    const [m] = await d.insert(S.circleMembers).values({ circleId: circle.id, userId: null, name, role }).returning();
    return m;
  });
}

/** Rename a name-only member, change role (family owner), my share level (myself), owner hand-over. */
export async function updateMember(auth: Auth, circleId: number, memberId: number, body: Record<string, unknown>) {
  const { circle, me } = await access(auth.userId, circleId);
  const m = await memberOf(circle.id, memberId);
  const patch: Partial<MemberRow> = {};
  const isMe = m.id === me.id;
  if (body.name !== undefined) {
    if (!isMe && m.userId) throw new HttpError(403, 'not_yours'); // a Puldon person names themselves
    if (!isMe) need(circle, me, 'manage_people');
    patch.name = v.reqStr(body.name, 'name', 40);
  }
  if (body.role !== undefined) {
    if (circle.kind !== 'family' || m.isOwner || isMe) throw new HttpError(403, 'owner_only');
    need(circle, me, 'manage_people');
    if (m.isAdmin && !me.isOwner) throw new HttpError(403, 'owner_only');
    patch.role = v.oneOf(body.role, ['adult', 'child'] as const, 'role');
    if (patch.role === 'child') Object.assign(patch, { isAdmin: false, rights: null });
  }
  // Admins: only Puldon people (not names), never the owner; children can't be admins.
  if (body.admin !== undefined || body.rights !== undefined) {
    need(circle, me, 'add_admins');
    if (isMe || m.isOwner || !m.userId || (circle.kind === 'family' && (patch.role ?? m.role) !== 'adult')) throw bad('invalid', { field: 'admin' });
    if (m.isAdmin && !me.isOwner) throw new HttpError(403, 'owner_only'); // only the owner changes other admins
    const admin = body.admin !== undefined ? v.bool(body.admin, 'admin') : m.isAdmin;
    patch.isAdmin = admin;
    if (!admin) patch.rights = null;
    else {
      const mine = rightsOf(circle, me);
      const raw = (body.rights ?? m.rights ?? {}) as Record<string, unknown>;
      if (typeof raw !== 'object' || Array.isArray(raw)) throw bad('invalid', { field: 'rights' });
      const out: Record<string, boolean> = {};
      for (const [k, val] of Object.entries(raw)) {
        if (!(RIGHTS[circle.kind as Kind] as readonly string[]).includes(k) || typeof val !== 'boolean') throw bad('invalid', { field: 'rights' });
        if (val && !mine[k]) throw new HttpError(403, 'no_right', { right: k }); // nobody gives a right they don't have
        out[k] = val;
      }
      patch.rights = out;
    }
  }
  if (body.shareLevel !== undefined) {
    if (!isMe || circle.kind !== 'family') throw new HttpError(403, 'not_yours');
    patch.shareLevel = v.oneOf(body.shareLevel, ['none', 'totals', 'full'] as const, 'shareLevel');
  }
  const { db } = await getDb();
  if (body.makeOwner === true) {
    if (!me.isOwner || !m.userId || isMe || (circle.kind === 'family' && m.role !== 'adult')) throw new HttpError(403, 'owner_only');
    await db.update(S.circleMembers).set({ isOwner: false }).where(eq(S.circleMembers.id, me.id));
    patch.isOwner = true;
  }
  if (!Object.keys(patch).length) return m;
  const [r] = await db.update(S.circleMembers).set(patch).where(eq(S.circleMembers.id, m.id)).returning();
  return r;
}

/** Does anything in the circle point at this member? Then they stay in the history (as a name). */
async function memberHasHistory(d: DB, circleId: number, memberId: number) {
  const r = await d.execute(sql`
    select 1 from split_expenses where circle_id = ${circleId} and paid_by = ${memberId} and deleted_at is null
    union all select 1 from split_shares s join split_expenses e on e.id = s.expense_id where e.circle_id = ${circleId} and s.member_id = ${memberId} and e.deleted_at is null
    union all select 1 from settlements where circle_id = ${circleId} and (from_member = ${memberId} or to_member = ${memberId}) and deleted_at is null
    union all select 1 from gap_payments p join gaps g on g.id = p.gap_id where g.circle_id = ${circleId} and p.member_id = ${memberId}
    union all select 1 from family_goal_entries x join family_goals g on g.id = x.goal_id where g.circle_id = ${circleId} and x.member_id = ${memberId}
    union all select 1 from pocket_entries where circle_id = ${circleId} and child_member = ${memberId}
    union all select 1 from family_ops where circle_id = ${circleId} and member_id = ${memberId} and deleted_at is null
    limit 1`);
  return (Array.isArray(r) ? r.length : ((r as { rows?: unknown[] }).rows?.length ?? 0)) > 0;
}

/**
 * Leave (myself) or remove (owner). A Puldon person becomes a plain name, so the group's history and
 * balances stay correct. A name with no history is removed completely. The last Puldon member leaving
 * deletes the circle; an owner leaving hands the circle to another Puldon member.
 */
export async function removeMember(auth: Auth, circleId: number, memberId: number) {
  const { circle, me } = await access(auth.userId, circleId);
  const m = await memberOf(circle.id, memberId);
  const isMe = m.id === me.id;
  if (!isMe) {
    need(circle, me, 'manage_people');
    if (m.isOwner || (m.isAdmin && !me.isOwner)) throw new HttpError(403, 'owner_only');
  }
  const { db } = await getDb();
  const result = await db.transaction(async (tx) => {
    const d = tx as unknown as DB;
    await detachMember(d, circle, m);
    return { left: true };
  });
  if (m.userId && !isMe) await notifyUser(m.userId, 'grp_removed', { group: circleLabel(circle) });
  return result;
}

/** Shared by leave / remove / account deletion. */
async function detachMember(d: DB, circle: CircleRow, m: MemberRow) {
  if (m.userId) {
    // Stop gap reminders / challenges for them; keep their name in history.
    await d.update(S.circleMembers).set({ userId: null, isOwner: false, isAdmin: false, rights: null, shareLevel: 'none' }).where(eq(S.circleMembers.id, m.id));
    const rest = (await activeMembers(circle.id, d)).filter((x) => x.userId);
    if (!rest.length) return wipeCircle(d, circle.id);
    if (m.isOwner) {
      const next = rest.find((x) => circle.kind !== 'family' || x.role === 'adult') ?? rest[0];
      await d.update(S.circleMembers).set({ isOwner: true, role: circle.kind === 'family' ? 'adult' : next.role }).where(eq(S.circleMembers.id, next.id));
    }
    return;
  }
  if (await memberHasHistory(d, circle.id, m.id)) await d.update(S.circleMembers).set({ leftAt: new Date() }).where(eq(S.circleMembers.id, m.id));
  else {
    await d.delete(S.circleInvites).where(eq(S.circleInvites.memberId, m.id));
    await d.delete(S.circleMembers).where(eq(S.circleMembers.id, m.id));
  }
}

/** Account deletion: in every circle the person becomes a name (or the circle goes, if no Puldon member is left). */
export async function detachUserEverywhere(d: DB, userId: number) {
  const rows = await d
    .select({ c: S.circles, m: S.circleMembers })
    .from(S.circleMembers)
    .innerJoin(S.circles, eq(S.circles.id, S.circleMembers.circleId))
    .where(and(eq(S.circleMembers.userId, userId), isNull(S.circleMembers.leftAt)));
  for (const r of rows) await detachMember(d, r.c, r.m);
}

// ───────────────────────────── Invites ─────────────────────────────

function newCode(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(randomBytes(10), (b) => alphabet[b % alphabet.length]).join('');
}

const inviteLink = (code: string) => `https://t.me/${botUsername()}?startapp=c_${code}`;

/** An invite link: for the group, or for one name already in it ("this is you, Akmal"). */
export async function createInvite(auth: Auth, circleId: number, body: Record<string, unknown>) {
  const { circle, me } = await access(auth.userId, circleId);
  need(circle, me, 'invite');
  let memberId: number | null = null;
  let role = circle.kind === 'family' ? 'adult' : 'member';
  if (body.memberId !== undefined && body.memberId !== null) {
    const m = await memberOf(circle.id, v.id(body.memberId, 'memberId'));
    if (m.userId) throw new HttpError(409, 'member_has_account');
    memberId = m.id;
    role = m.role;
  } else if (circle.kind === 'family' && body.role !== undefined) role = v.oneOf(body.role, ['adult', 'child'] as const, 'role');
  const { db } = await getDb();
  // Reuse a still-valid link of the same kind, so sharing twice gives the same link.
  const [existing] = await db
    .select()
    .from(S.circleInvites)
    .where(
      and(
        eq(S.circleInvites.circleId, circle.id),
        eq(S.circleInvites.createdBy, auth.userId),
        memberId ? eq(S.circleInvites.memberId, memberId) : isNull(S.circleInvites.memberId),
        eq(S.circleInvites.role, role),
        isNull(S.circleInvites.revokedAt),
        gt(S.circleInvites.expiresAt, new Date(Date.now() + 7 * 86400000)),
      ),
    )
    .limit(1);
  const inv =
    existing ??
    (await db.insert(S.circleInvites).values({ code: newCode(), circleId: circle.id, createdBy: auth.userId, memberId, role, expiresAt: new Date(Date.now() + INVITE_DAYS * 86400000) }).returning())[0];
  return { code: inv.code, link: inviteLink(inv.code), memberId, role, expiresAt: inv.expiresAt, circle: { id: circle.id, name: circle.name, kind: circle.kind } };
}

async function validInvite(code: string) {
  const { db } = await getDb();
  const [inv] = await db.select().from(S.circleInvites).where(eq(S.circleInvites.code, code.trim().toLowerCase())).limit(1);
  if (!inv || inv.revokedAt || inv.expiresAt < new Date()) return null;
  const [c] = await db.select().from(S.circles).where(eq(S.circles.id, inv.circleId)).limit(1);
  if (!c) return null;
  let slot: MemberRow | null = null;
  if (inv.memberId) {
    const [m] = await db.select().from(S.circleMembers).where(eq(S.circleMembers.id, inv.memberId)).limit(1);
    if (!m || m.userId || m.leftAt) return null; // already claimed
    slot = m;
  }
  const [inviter] = await db.select().from(S.users).where(eq(S.users.id, inv.createdBy)).limit(1);
  return { inv, circle: c, slot, inviter: inviter ?? null };
}

/** What the invite says, before accepting (shown on the join screen). */
export async function previewInvite(code: string) {
  const x = await validInvite(code);
  if (!x) return null;
  const members = await activeMembers(x.circle.id);
  return {
    code: x.inv.code,
    circle: { id: x.circle.id, name: x.circle.name, kind: x.circle.kind, members: members.length },
    inviter: x.inviter ? displayName(x.inviter) : null,
    slotName: x.slot?.name ?? null,
    role: x.inv.role,
  };
}

/**
 * Accepting an invite. Someone not yet in Puldon gets in through it (counted as invited by the sender,
 * so it counts for their rewards) — the group's size limit keeps this from being an open door.
 */
export async function acceptInvite(user: UserRow, code: string) {
  if (user.status === 'blocked') throw new HttpError(403, 'blocked');
  const x = await validInvite(code);
  if (!x) throw new HttpError(410, 'invite_invalid');
  const { db } = await getDb();
  const kind = x.circle.kind as Kind;
  const joinedNew = user.status !== 'active';
  const res = await db.transaction(async (tx) => {
    const d = tx as unknown as DB;
    await d.execute(sql`select pg_advisory_xact_lock(${7402}, ${x.circle.id})`);
    const [already] = await d
      .select()
      .from(S.circleMembers)
      .where(and(eq(S.circleMembers.circleId, x.circle.id), eq(S.circleMembers.userId, user.id), isNull(S.circleMembers.leftAt)))
      .limit(1);
    if (already) return { circleId: x.circle.id, already: true };
    const counts = await myCounts(user.id, d);
    if (counts[kind] >= LIMITS[kind]) throw new HttpError(409, 'circle_limit', { kind });
    const members = await activeMembers(x.circle.id, d);
    if (x.slot) {
      const [claimed] = await d
        .update(S.circleMembers)
        .set({ userId: user.id })
        .where(and(eq(S.circleMembers.id, x.slot.id), isNull(S.circleMembers.userId)))
        .returning();
      if (!claimed) throw new HttpError(410, 'invite_invalid');
    } else {
      if (members.length >= MAX_MEMBERS[kind]) throw new HttpError(409, 'circle_full');
      await d.insert(S.circleMembers).values({ circleId: x.circle.id, userId: user.id, name: displayName(user).slice(0, 40), role: x.inv.role });
    }
    await d.update(S.circleInvites).set({ uses: sql`${S.circleInvites.uses} + 1` }).where(eq(S.circleInvites.code, x.inv.code));
    if (joinedNew) {
      await d.update(S.users).set({ status: 'active', invitedBy: x.inv.createdBy, joinedVia: 'circle', joinedAt: new Date() }).where(and(eq(S.users.id, user.id), sql`${S.users.status} in ('new','pending')`));
    }
    return { circleId: x.circle.id, already: false };
  });
  if (res.already) return res;
  if (joinedNew) {
    const [u] = await db.select().from(S.users).where(eq(S.users.id, user.id)).limit(1);
    await ensureDefaults(db, u);
    await db.update(S.joinRequests).set({ status: 'approved', decidedAt: new Date(), decidedBy: x.inv.createdBy }).where(and(eq(S.joinRequests.userId, user.id), eq(S.joinRequests.status, 'pending')));
    await notifyInviterJoined(user.id);
  }
  const name = x.slot?.name ?? displayName(user);
  await notifyCircle(x.circle, [user.id], 'grp_joined', { name: esc(name), group: circleLabel(x.circle) });
  return res;
}

// ───────────────────────────── Bot messages ─────────────────────────────

type Vars = Record<string, string | number>;
/** vars may depend on the reader's language (amounts are formatted for them). */
export type VarsFor = Vars | ((lang: string) => Vars);

export async function notifyUser(userId: number, key: MsgKey, vars: VarsFor, circleId?: number, extra: Record<string, unknown> = {}) {
  const { db } = await getDb();
  const [u] = await db.select().from(S.users).where(eq(S.users.id, userId)).limit(1);
  if (!u || u.status !== 'active' || !u.notifyGroups || !u.botStarted) return;
  if (!(await (await import('./features')).allowed(u, 'together'))) return; // groups hidden for this person
  const markup = extra.reply_markup ?? (circleId ? await openAppKeyboard(u.lang, `g_${circleId}`) : undefined);
  const vv = typeof vars === 'function' ? vars(u.lang) : vars;
  await sendSafe(u.telegramId, msg(u.lang, key, vv), markup ? { ...extra, reply_markup: markup } : extra);
}

/** Message every Puldon member of a circle (except some), in each one's language. vars may depend on the member. */
export async function notifyCircle(
  circle: Pick<CircleRow, 'id'>,
  exceptUserIds: number[],
  key: MsgKey,
  vars: Vars | ((m: MemberRow) => VarsFor | null),
  opts: { adultsOnly?: boolean } = {},
) {
  for (const m of await activeMembers(circle.id)) {
    if (!m.userId || exceptUserIds.includes(m.userId)) continue;
    if (opts.adultsOnly && m.role === 'child') continue;
    const vv = typeof vars === 'function' ? vars(m) : vars;
    if (vv) await notifyUser(m.userId, key, vv, circle.id);
  }
}

/** Each Puldon member's invite badge (0 none, 1 Döst, 2 Yaqin döst, 3 Oltin döst) — shown next to their name in the group. */
export async function badgeLevels(members: MemberRow[]): Promise<Map<number, number>> {
  const ids = members.map((m) => m.userId).filter((x): x is number => Boolean(x));
  const out = new Map<number, number>();
  if (!ids.length) return out;
  const { db } = await getDb();
  const counts = await db
    .select({ by: S.users.invitedBy, n: sql<number>`count(*)::int` })
    .from(S.users)
    .where(and(inArray(S.users.invitedBy, ids), sql`${S.users.activeFriendAt} is not null`))
    .groupBy(S.users.invitedBy);
  const people = await db.select({ id: S.users.id, vip: S.users.vip, telegramId: S.users.telegramId }).from(S.users).where(inArray(S.users.id, ids));
  const n = new Map(counts.map((c) => [c.by!, Number(c.n)]));
  for (const m of members) {
    if (!m.userId) continue;
    const p = people.find((x) => x.id === m.userId);
    const level = p && (p.vip || isOwner(p.telegramId)) ? 3 : badgeLevel(n.get(m.userId) ?? 0); // VIP and the owner have every reward
    if (level) out.set(m.id, level);
  }
  return out;
}

/** Member names for messages and screens. */
export function nameMap(members: MemberRow[]) {
  return new Map(members.map((m) => [m.id, m.name]));
}
