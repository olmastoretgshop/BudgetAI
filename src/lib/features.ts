/**
 * feature switches. The owner can switch a part of Puldon off for everyone and give it back to
 * chosen people ("early access"). Testers get every switched-off feature. The owner always sees everything.
 * Shared by the server (which enforces it) and the app (which hides what's off and marks early access with β).
 *
 * Nothing is ever deleted: a switched-off feature is only hidden; switched back on, the person's data is there.
 */

export const FEATURE_KEYS = [
  'together',
  'group_chat',
  'islamic',
  'learn',
  'methods',
  'tools',
  'loans',
  'wealth',
  'utilities',
  'calendar',
  'subscriptions',
  'reviews',
  'paydays',
  'insights',
  'import',
] as const;
export type FeatureKey = (typeof FEATURE_KEYS)[number];

/** on = everyone has it · early = off for everyone, this person has it · off = hidden for this person. */
export type FeatureState = 'on' | 'early' | 'off';

/** Off for everyone = false. Missing = on (every feature starts on, so nothing changes until the owner acts). */
export type FeatureFlags = Partial<Record<FeatureKey, boolean>>;

export interface FeaturePerson {
  isOwner: boolean;
  earlyTester: boolean;
  earlyFeatures: string[];
}

export function featureState(flags: FeatureFlags, p: FeaturePerson, key: FeatureKey): FeatureState {
  if (flags[key] !== false) return 'on';
  if (p.isOwner || p.earlyTester || p.earlyFeatures.includes(key)) return 'early';
  return 'off';
}

export const hasFeature = (flags: FeatureFlags, p: FeaturePerson, key: FeatureKey) => featureState(flags, p, key) !== 'off';

/** Group chat lives inside groups: it needs both. */
export const NEEDS: Partial<Record<FeatureKey, FeatureKey[]>> = { group_chat: ['together'] };

/**
 * Which feature an API path belongs to (owner routes are never switched off).
 * Learning the app (help, guides, What's new) and the tip settings always stay.
 */
export function featuresForPath(path: string): FeatureKey[] {
  const p = path.replace(/\/+$/, '');
  if (/^\/circles\/\d+\/chat/.test(p)) return ['together', 'group_chat'];
  if (/^\/(circles|invites|together)(\/|$)/.test(p)) return ['together'];
  if (/^\/islamic(\/|$)/.test(p)) return ['islamic'];
  if (/^\/learn$/.test(p) || /^\/learn\/(lessons|glossary|checkup|tip)(\/|$)/.test(p)) return ['learn'];
  if (/^\/budget\/(?!cfg$)[a-z]+/.test(p) || /^\/envelopes(\/|$)/.test(p)) return ['methods'];
  if (/^\/(bigcosts|wishes|challenges|debtplan)(\/|$)/.test(p)) return ['tools'];
  if (/^\/loans(\/|$)/.test(p)) return ['loans'];
  if (/^\/(networth|deposits|gold|valuables|inflation)(\/|$)/.test(p)) return ['wealth'];
  if (/^\/meters(\/|$)/.test(p)) return ['utilities'];
  if (/^\/calendar(\/|$)/.test(p)) return ['calendar'];
  if (/^\/subscriptions(\/|$)/.test(p)) return ['subscriptions'];
  if (/^\/review(\/|$)/.test(p)) return ['reviews'];
  if (/^\/analytics\/insights(\/|$)/.test(p)) return ['insights'];
  if (/^\/me\/imports?(\/|$)/.test(p)) return ['import'];
  return [];
}

/** Home widgets and the feature each one needs. */
export const WIDGET_FEATURE: Record<string, FeatureKey> = {
  groups: 'together',
  islamic: 'islamic',
  learn: 'learn',
  ratio: 'methods',
  kakeibo: 'methods',
  payfirst: 'methods',
  envelopes: 'methods',
  jars: 'methods',
  bigcosts: 'tools',
  wishes: 'tools',
  challenges: 'tools',
  debtplan: 'tools',
  loans: 'loans',
  networth: 'wealth',
  calendar: 'calendar',
  health: 'insights',
};

/** App screens and the feature each one needs (a hidden screen opened from a link shows nothing). */
export const SCREEN_FEATURE: Record<string, FeatureKey> = {
  circle: 'together',
  'circle-settings': 'together',
  'circle-new': 'together',
  'circle-join': 'together',
  split: 'together',
  settle: 'together',
  'gap-new': 'together',
  'event-new': 'together',
  event: 'together',
  'challenge-new': 'together',
  member: 'together',
  'fam-account': 'together',
  'fam-op': 'together',
  'fam-topup': 'together',
  'fam-budget': 'together',
  'fam-goal': 'together',
  gift: 'together',
  fund: 'together',
  pocket: 'together',
  islamic: 'islamic',
  learn: 'learn',
  course: 'learn',
  lesson: 'learn',
  glossary: 'learn',
  checkup: 'learn',
  calc: 'learn',
  method: 'methods',
  ratio: 'methods',
  kakeibo: 'methods',
  payfirst: 'methods',
  envelopes: 'methods',
  envelope: 'methods',
  'envelope-money': 'methods',
  bigcosts: 'tools',
  bigcost: 'tools',
  wishes: 'tools',
  wish: 'tools',
  challenges: 'tools',
  'pchallenge-new': 'tools',
  debtplan: 'tools',
  loans: 'loans',
  loan: 'loans',
  'loan-edit': 'loans',
  'loan-pay': 'loans',
  'loan-schedule': 'loans',
  'loan-letter': 'loans',
  wealth: 'wealth',
  valuable: 'wealth',
  deposits: 'wealth',
  deposit: 'wealth',
  'deposit-edit': 'wealth',
  gold: 'wealth',
  'gold-edit': 'wealth',
  inflation: 'wealth',
  utilities: 'utilities',
  meter: 'utilities',
  'meter-edit': 'utilities',
  calendar: 'calendar',
  subscriptions: 'subscriptions',
  review: 'reviews',
  paydays: 'paydays',
  insights: 'insights',
  import: 'import',
};
