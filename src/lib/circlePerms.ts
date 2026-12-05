/**
 * Group permissions, the Telegram way:
 * - the OWNER can do everything (and is the only one who can delete the group or hand it over);
 * - ADMINS get the rights the owner (or an admin allowed to add admins) chose for them;
 * - everyone else has the group's "what members can do" rights.
 * Features can be switched off for the whole group (the tab disappears and the server refuses).
 * In a family, children never manage money, regardless of rights.
 * Shared by the server (enforcement) and the app (what to show).
 */

export type Kind = 'family' | 'friends';

export const RIGHTS = {
  friends: ['send_messages', 'add_bills', 'edit_others', 'invite', 'manage_people', 'manage_gap', 'manage_trips', 'manage_challenges', 'manage_fund', 'delete_messages', 'edit_group', 'add_admins'],
  family: ['send_messages', 'manage_money', 'manage_goals', 'toyona', 'pocket', 'list', 'manage_fund', 'invite', 'manage_people', 'delete_messages', 'edit_group', 'add_admins'],
} as const;
export type Right = (typeof RIGHTS)['friends'][number] | (typeof RIGHTS)['family'][number];

/** Only for admins (never part of "what members can do"). */
export const ADMIN_ONLY: Right[] = ['delete_messages', 'edit_group', 'add_admins'];

export const FEATURES = {
  friends: ['chat', 'gap', 'trips', 'challenges', 'islamic'],
  family: ['chat', 'money', 'goals', 'toyona', 'pocket', 'list', 'islamic'],
} as const;
/** Features that start switched OFF (the owner turns them on). */
export const FEATURES_OFF_BY_DEFAULT: string[] = ['islamic'];
export type Feature = (typeof FEATURES)['friends'][number] | (typeof FEATURES)['family'][number];

/** What a right needs switched on. */
export const RIGHT_FEATURE: Partial<Record<Right, Feature>> = {
  manage_gap: 'gap',
  manage_trips: 'trips',
  manage_challenges: 'challenges',
  manage_money: 'money',
  manage_goals: 'goals',
  toyona: 'toyona',
  pocket: 'pocket',
  list: 'list',
  manage_fund: 'islamic',
  send_messages: 'chat',
  delete_messages: 'chat',
};

/** Defaults = how groups worked before admins existed. */
export const DEFAULT_MEMBER_PERMS: Record<Kind, Partial<Record<Right, boolean>>> = {
  friends: { send_messages: true, add_bills: true, edit_others: false, invite: true, manage_people: true, manage_gap: true, manage_trips: true, manage_challenges: true },
  family: { send_messages: true, manage_money: true, manage_goals: true, toyona: true, pocket: true, list: true, invite: true, manage_people: true },
};

/** Children in a family: only these, whatever the settings say. */
export const CHILD_RIGHTS: Right[] = ['list', 'send_messages'];

export interface CircleLike {
  kind: string;
  features?: unknown;
  memberPerms?: unknown;
}
export interface MemberLike {
  isOwner: boolean;
  isAdmin?: boolean | null;
  rights?: unknown;
  role: string;
}

export function featuresOf(c: CircleLike): Record<string, boolean> {
  const all = FEATURES[c.kind as Kind] ?? [];
  const saved = (c.features ?? {}) as Record<string, boolean>;
  return Object.fromEntries(all.map((f) => [f, typeof saved[f] === 'boolean' ? saved[f] : !FEATURES_OFF_BY_DEFAULT.includes(f)]));
}

export function memberPermsOf(c: CircleLike): Record<string, boolean> {
  const kind = c.kind as Kind;
  const saved = (c.memberPerms ?? {}) as Record<string, boolean>;
  return Object.fromEntries((RIGHTS[kind] ?? []).filter((r) => !ADMIN_ONLY.includes(r)).map((r) => [r, typeof saved[r] === 'boolean' ? saved[r] : Boolean(DEFAULT_MEMBER_PERMS[kind]?.[r])]));
}

/** Everything this member may do in this group. */
export function rightsOf(c: CircleLike, m: MemberLike): Record<string, boolean> {
  const kind = c.kind as Kind;
  const list = RIGHTS[kind] ?? [];
  const feats = featuresOf(c);
  const base = memberPermsOf(c);
  const own = (m.rights ?? {}) as Record<string, boolean>;
  const out: Record<string, boolean> = {};
  for (const r of list) {
    let ok = m.isOwner ? true : Boolean(base[r]) || (Boolean(m.isAdmin) && Boolean(own[r]));
    const f = RIGHT_FEATURE[r];
    if (f && !feats[f]) ok = false;
    if (kind === 'family' && m.role === 'child' && !CHILD_RIGHTS.includes(r)) ok = false;
    out[r] = ok;
  }
  return out;
}

export const can = (c: CircleLike, m: MemberLike, r: Right) => Boolean(rightsOf(c, m)[r]);

export const GROUP_EMOJIS = ['👥', '🏠', '👨‍👩‍👧‍👦', '🎓', '💼', '⚽', '✈️', '🏔️', '🍽️', '🕌', '💰', '🎉'];
