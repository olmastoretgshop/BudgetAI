/**
 * Invite rewards (docs/ROADMAP.md). An invited friend counts once they are "active":
 * 10 operations within their first 14 days. Money features are never locked.
 *
 * What each level gives (all visible in the app, locked ones shown with a lock):
 * - 1 friend:  the "Döst" badge (others see it in your groups) + 4 extra accent colours;
 * - 3 friends: the "Yaqin döst" badge + extra category icons and colours + 5 more invites;
 * - 5 friends: the "Oltin döst" (golden) badge + the Rishton theme (turquoise and cobalt, girih pattern).
 * VIP (given by the owner) and the owner themselves: everything unlocked.
 */
export const ACTIVE_FRIEND_OPS = 10;
export const ACTIVE_FRIEND_DAYS = 14;
export const DEFAULT_INVITE_LIMIT = 5;
/** Extra invites a VIP gets on top of their limit. */
export const VIP_EXTRA_INVITES = 15;
/** Active friends needed for each level. */
export const REWARD_LEVELS = [1, 3, 5] as const;

/** 0 = no badge; 1 Döst; 2 Yaqin döst; 3 Oltin döst. */
export type BadgeLevel = 0 | 1 | 2 | 3;

export interface Rewards {
  activeFriends: number;
  vip: boolean; // given by the owner: every reward unlocked
  level: BadgeLevel;
  badge: boolean; // any "Döst" badge
  extraAccents: boolean; // 1 friend
  extraIcons: boolean; // 3 friends: custom category icons and colours
  extraInvites: number; // 3 friends: +5
  rishton: boolean; // 5 friends: the Rishton theme
  /** Same as rishton (the 5-friend level); kept for apps that haven't updated yet. */
  earlyAccess: boolean;
  next: { at: number; left: number; level: 1 | 2 | 3 } | null;
}

export function badgeLevel(activeFriends: number): BadgeLevel {
  return activeFriends >= 5 ? 3 : activeFriends >= 3 ? 2 : activeFriends >= 1 ? 1 : 0;
}

export function rewardsFor(activeFriends: number, vip = false): Rewards {
  const n = Math.max(0, activeFriends);
  const level: BadgeLevel = vip ? 3 : badgeLevel(n);
  const nextAt = REWARD_LEVELS.find((x) => x > n);
  return {
    activeFriends: n,
    vip,
    level,
    badge: level >= 1,
    extraAccents: level >= 1,
    extraIcons: level >= 2,
    extraInvites: (n >= 3 ? 5 : 0) + (vip ? VIP_EXTRA_INVITES : 0),
    rishton: level >= 3,
    earlyAccess: level >= 3,
    next: vip || nextAt === undefined ? null : { at: nextAt, left: nextAt - n, level: (REWARD_LEVELS.indexOf(nextAt) + 1) as 1 | 2 | 3 },
  };
}
