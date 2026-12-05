import { GIVING_KEYS } from './islamic';

/**
 * Stage H: budgeting methods and money tools. Pure functions only — no database — so every rule is easy to test.
 * Amounts are whole minor units (tiyin) and are never rounded to "nice" numbers: shares that don't divide
 * exactly give their remainder to the first group/jar, so the parts always add up to the whole.
 */

// ───────────────────────────── Methods and Home widgets ─────────────────────────────

export const METHODS = ['safe', 'ratio', 'kakeibo', 'payfirst', 'envelopes', 'jars'] as const;
export type Method = (typeof METHODS)[number];

export const WIDGETS = [
  'balance',
  'safe',
  'accounts',
  'groups',
  'recent',
  'budgets',
  'goals',
  'debts',
  'upcoming',
  'health',
  'rates',
  'islamic',
  'quick',
  'ratio',
  'kakeibo',
  'payfirst',
  'envelopes',
  'jars',
  'bigcosts',
  'wishes',
  'challenges',
  'debtplan',
  'learn',
  'calendar',
  'networth',
  'loans',
] as const;
export type WidgetId = (typeof WIDGETS)[number];

/** Today's Home, in today's order: nobody's Home changes until they edit it. */
export const DEFAULT_WIDGETS: WidgetId[] = ['balance', 'safe', 'accounts', 'groups', 'recent'];

/** The widget that shows each method. */
export const METHOD_WIDGET: Record<Method, WidgetId> = { safe: 'safe', ratio: 'ratio', kakeibo: 'kakeibo', payfirst: 'payfirst', envelopes: 'envelopes', jars: 'jars' };

/** A saved widget list: known ids only, each once. */
export function cleanWidgets(input: unknown): WidgetId[] | null {
  if (!Array.isArray(input)) return null;
  const out: WidgetId[] = [];
  for (const x of input) if (typeof x === 'string' && (WIDGETS as readonly string[]).includes(x) && !out.includes(x as WidgetId)) out.push(x as WidgetId);
  return out;
}

/** Puts a widget at the top (adding it if it was off). */
export function widgetOnTop(list: WidgetId[], id: WidgetId): WidgetId[] {
  return [id, ...list.filter((x) => x !== id)];
}

// ───────────────────────────── Ratio methods (50/30/20 family) ─────────────────────────────

export const RATIO_PRESETS = ['50_30_20', '60_30_10', '70_20_10', '80_20', 'custom'] as const;
export type RatioPreset = (typeof RATIO_PRESETS)[number];
export type Bucket = 'needs' | 'wants' | 'spend' | 'give' | 'save';
export type Split = Partial<Record<Bucket, number>>;

export const PRESET_SPLITS: Record<Exclude<RatioPreset, 'custom'>, Split> = {
  '50_30_20': { needs: 50, wants: 30, save: 20 },
  '60_30_10': { needs: 60, wants: 30, save: 10 },
  '70_20_10': { spend: 70, save: 20, give: 10 }, // 70 to live on, 20 saved, 10 for giving and paying debts
  '80_20': { spend: 80, save: 20 }, // save 20%, spend the rest freely
};

export interface RatioCfg {
  preset: RatioPreset;
  custom: { needs: number; wants: number; save: number };
}
export const DEFAULT_RATIO: RatioCfg = { preset: '50_30_20', custom: { needs: 50, wants: 30, save: 20 } };

export function splitOf(cfg: RatioCfg): Split {
  return cfg.preset === 'custom' ? { ...cfg.custom } : PRESET_SPLITS[cfg.preset];
}

export type NeedGroup = 'needs' | 'wants' | 'give';
export const NEED_GROUPS: NeedGroup[] = ['needs', 'wants', 'give'];
const NEEDS_KEYS = new Set(['food', 'transport', 'bills', 'health', 'home', 'education', 'fees']);
const GIVE_KEYS = new Set<string>(['gifts', ...GIVING_KEYS]);

/** A category's group when the person hasn't chosen one. Custom categories start as Wants. */
export function defaultNeedGroup(key: string | null | undefined): NeedGroup {
  if (key && NEEDS_KEYS.has(key)) return 'needs';
  if (key && GIVE_KEYS.has(key)) return 'give';
  return 'wants';
}

export interface RatioLine {
  bucket: Bucket;
  pct: number;
  planMinor: number;
  actualMinor: number;
  state: 'ok' | 'over' | 'behind';
}

/**
 * Plan vs actual for this month. base = this month's income (or the expected income before any arrives).
 * Saved = base − everything spent. Groups a preset doesn't have fold into the nearest one
 * (needs + wants → spend; give → wants, or spend).
 */
export function ratioSummary(split: Split, baseMinor: number, spent: Record<NeedGroup, number>): { baseMinor: number; lines: RatioLine[]; spentMinor: number } {
  const has = (b: Bucket) => (split[b] ?? 0) > 0;
  const actual: Record<Bucket, number> = { needs: 0, wants: 0, spend: 0, give: 0, save: 0 };
  const into = (g: NeedGroup): Bucket => {
    if (g === 'give' && has('give')) return 'give';
    if (has('spend')) return 'spend';
    return g === 'needs' ? 'needs' : 'wants';
  };
  let total = 0;
  for (const g of NEED_GROUPS) {
    actual[into(g)] += spent[g];
    total += spent[g];
  }
  actual.save = baseMinor - total;
  const order: Bucket[] = ['needs', 'wants', 'spend', 'give', 'save'];
  const parts = order.filter(has);
  const plans = shares(baseMinor, parts.map((b) => split[b] ?? 0));
  const lines = parts.map((b, i) => {
    const plan = plans[i];
    const a = actual[b];
    const state: RatioLine['state'] = b === 'save' ? (a < plan ? 'behind' : 'ok') : a > plan ? 'over' : 'ok';
    return { bucket: b, pct: split[b] ?? 0, planMinor: plan, actualMinor: a, state };
  });
  return { baseMinor, lines, spentMinor: total };
}

/** Splits an amount by percentages, exactly: floors each share and gives the remainder to the first one. */
export function shares(amount: number, pcts: number[]): number[] {
  const total = pcts.reduce((s, p) => s + p, 0);
  if (!pcts.length || total <= 0) return pcts.map(() => 0);
  const out = pcts.map((p) => Math.floor((amount * p) / 100));
  const rest = Math.round((amount * Math.min(total, 100)) / 100) - out.reduce((s, x) => s + x, 0);
  out[0] += rest;
  return out;
}

export function validSplit(c: { needs: number; wants: number; save: number }): boolean {
  return [c.needs, c.wants, c.save].every((x) => Number.isInteger(x) && x >= 0 && x <= 100) && c.needs + c.wants + c.save === 100;
}

// ───────────────────────────── Kakeibo ─────────────────────────────

export type KGroup = 'survival' | 'optional' | 'culture' | 'unexpected';
export const K_GROUPS: KGroup[] = ['survival', 'optional', 'culture', 'unexpected'];
const SURVIVAL_KEYS = new Set(['food', 'transport', 'bills', 'health', 'home', 'fees']);

export function defaultKakeiboGroup(key: string | null | undefined): KGroup {
  if (key && SURVIVAL_KEYS.has(key)) return 'survival';
  if (key === 'education') return 'culture';
  return 'optional';
}

export interface KakeiboMonth {
  haveMinor: number | null;
  saveMinor: number | null;
  spentMinor: number;
  byGroup: Record<KGroup, number>;
  /** have − spent: what is left to save, if "have" was answered. */
  leftMinor: number | null;
  /** On track to save the target? null until both answers exist. */
  onTrack: boolean | null;
}

export function kakeiboMonth(byGroup: Record<KGroup, number>, haveMinor: number | null, saveMinor: number | null): KakeiboMonth {
  const spent = K_GROUPS.reduce((s, g) => s + byGroup[g], 0);
  const left = haveMinor === null ? null : haveMinor - spent;
  return { haveMinor, saveMinor, spentMinor: spent, byGroup, leftMinor: left, onTrack: left === null || saveMinor === null ? null : left >= saveMinor };
}

// ───────────────────────────── Pay yourself first ─────────────────────────────

export interface PayFirstCfg {
  mode: 'pct' | 'fixed';
  value: number; // pct: 1..90 · fixed: minor units a month
  givePct: number; // 0..20 — giving (sadaqa) set aside too
  accountId: number | null; // the savings account the money goes to
}
export const DEFAULT_PAYFIRST: PayFirstCfg = { mode: 'pct', value: 20, givePct: 0, accountId: null };

/** This month's target: pct of the income that arrived, or the fixed amount. */
export function payFirstTarget(cfg: PayFirstCfg, incomeMinor: number): { saveMinor: number; giveMinor: number } {
  const save = cfg.mode === 'pct' ? Math.floor((incomeMinor * cfg.value) / 100) : cfg.value;
  return { saveMinor: Math.max(0, save), giveMinor: Math.max(0, Math.floor((incomeMinor * cfg.givePct) / 100)) };
}

/** What to put aside from one new income: its share (pct), or what's still missing of the fixed amount. */
export function payFirstFor(cfg: PayFirstCfg, incomeMinor: number, paidThisMonthMinor: number): number {
  if (cfg.mode === 'pct') return Math.max(0, Math.floor((incomeMinor * cfg.value) / 100));
  return Math.max(0, Math.min(incomeMinor, cfg.value - paidThisMonthMinor));
}

// ───────────────────────────── Envelopes and jars ─────────────────────────────

export interface EnvDef {
  id: number;
  key: string | null;
  pct: number | null;
  targetMinor: number | null;
  rollover: boolean;
  categoryIds: number[];
}

export interface EnvState {
  id: number;
  assignedMinor: number; // everything put in since the start
  spentMinor: number; // everything spent from it since the start
  balanceMinor: number; // assigned − spent (negative = overspent)
  monthAssignedMinor: number;
  monthSpentMinor: number;
  full: boolean; // a jar with a target that is full (its share flows on)
}

export interface EnvInput {
  mode: 'envelopes' | 'jars';
  envs: EnvDef[];
  startMinor: number; // money the person had when starting, to share out
  startThisMonth?: boolean; // the start was this month (its jar shares count as "this month")
  incomes: { amount: number; thisMonth: boolean }[]; // every income since the start, oldest first (jars split each one)
  incomeTotalMinor: number;
  moves: { envelopeId: number; amountMinor: number; thisMonth: boolean }[];
  spent: Map<number, { total: number; month: number }>; // by envelope id
}

/**
 * Envelopes: "left to assign" = start + income − everything assigned. Each envelope's balance = assigned − spent.
 * Jars: every income (and the starting amount) is split by the jars' % automatically, exactly; a jar with a
 * target (Barefoot Mojo) stops taking money once full and passes its share to the jar marked as overflow ("grow").
 */
export function computeEnvelopes(i: EnvInput): { toAssignMinor: number; envs: EnvState[] } {
  const assigned = new Map<number, number>();
  const monthAssigned = new Map<number, number>();
  const add = (m: Map<number, number>, id: number, v: number) => m.set(id, (m.get(id) ?? 0) + v);
  let movedTotal = 0;
  for (const mv of i.moves) {
    add(assigned, mv.envelopeId, mv.amountMinor);
    if (mv.thisMonth) add(monthAssigned, mv.envelopeId, mv.amountMinor);
    movedTotal += mv.amountMinor;
  }
  let toAssign = i.startMinor + i.incomeTotalMinor - movedTotal;
  if (i.mode === 'jars') {
    const jars = i.envs.filter((e) => (e.pct ?? 0) > 0);
    const overflow = i.envs.find((e) => e.key === 'grow') ?? jars[jars.length - 1];
    const auto = new Map<number, number>();
    for (const { amount, thisMonth } of [{ amount: i.startMinor, thisMonth: Boolean(i.startThisMonth) }, ...i.incomes]) {
      if (amount <= 0 || !jars.length) continue;
      const parts = shares(amount, jars.map((j) => j.pct ?? 0));
      jars.forEach((j, k) => {
        let part = parts[k];
        if (j.targetMinor && overflow && overflow.id !== j.id) {
          const spentHere = i.spent.get(j.id)?.total ?? 0;
          const room = Math.max(0, j.targetMinor + spentHere - (auto.get(j.id) ?? 0) - (assigned.get(j.id) ?? 0));
          const keep = Math.min(part, room);
          add(auto, overflow.id, part - keep);
          if (thisMonth) add(monthAssigned, overflow.id, part - keep);
          part = keep;
        }
        add(auto, j.id, part);
        if (thisMonth) add(monthAssigned, j.id, part);
      });
      toAssign -= parts.reduce((s, x) => s + x, 0);
    }
    for (const [id, v] of auto) add(assigned, id, v);
  }
  const envs = i.envs.map((e) => {
    const a = assigned.get(e.id) ?? 0;
    const s = i.spent.get(e.id) ?? { total: 0, month: 0 };
    const bal = a - s.total;
    return { id: e.id, assignedMinor: a, spentMinor: s.total, balanceMinor: bal, monthAssignedMinor: monthAssigned.get(e.id) ?? 0, monthSpentMinor: s.month, full: Boolean(e.targetMinor && bal >= e.targetMinor) };
  });
  return { toAssignMinor: toAssign, envs };
}

/** Preset jars. cats = default category keys spent from each jar (none = a savings jar). */
export interface JarPreset {
  key: string;
  pct: number;
  icon: string;
  color: string;
  cats: string[] | 'rest';
  target?: 'months3';
}
const NECESSITIES = ['food', 'transport', 'bills', 'health', 'home', 'fees', 'other_expense'];
export const JAR_PRESETS: Record<'six' | 'barefoot', JarPreset[]> = {
  six: [
    { key: 'necessities', pct: 55, icon: 'home', color: '#5AA9F0', cats: NECESSITIES },
    { key: 'freedom', pct: 10, icon: 'trend', color: '#3DC2A5', cats: [] },
    { key: 'longterm', pct: 10, icon: 'coins', color: '#C9A06B', cats: [] },
    { key: 'education', pct: 10, icon: 'book', color: '#4FB3C9', cats: ['education'] },
    { key: 'play', pct: 10, icon: 'film', color: '#F29A4A', cats: ['cafe', 'entertainment', 'shopping'] },
    { key: 'give', pct: 5, icon: 'gift', color: '#E58AD6', cats: ['gifts', ...GIVING_KEYS] },
  ],
  barefoot: [
    { key: 'blow', pct: 60, icon: 'wallet', color: '#5AA9F0', cats: 'rest' },
    { key: 'mojo', pct: 20, icon: 'shield', color: '#3DC2A5', cats: [], target: 'months3' },
    { key: 'grow', pct: 20, icon: 'trend', color: '#C9A06B', cats: [] },
  ],
};

/** Kids' jars: pocket money split into Spend / Save / Give. */
export const KID_JARS = ['spend', 'save', 'give'] as const;
export type KidJar = (typeof KID_JARS)[number];
export const DEFAULT_KID_SPLIT: Record<KidJar, number> = { spend: 55, save: 30, give: 15 };

export function splitPocket(amount: number, split: Record<KidJar, number> | null): { jar: KidJar; amountMinor: number }[] {
  if (!split) return [{ jar: 'spend', amountMinor: amount }];
  const parts = shares(amount, KID_JARS.map((j) => split[j]));
  return KID_JARS.map((jar, k) => ({ jar, amountMinor: parts[k] })).filter((p) => p.amountMinor > 0);
}

export function validKidSplit(s: Record<KidJar, number>): boolean {
  return KID_JARS.every((j) => Number.isInteger(s[j]) && s[j] >= 0 && s[j] <= 100) && KID_JARS.reduce((t, j) => t + s[j], 0) === 100;
}

// ───────────────────────────── Big known costs ─────────────────────────────

export const BIG_KINDS = ['navruz', 'ramadan', 'school', 'heating', 'toy', 'umrah', 'custom'] as const;
export type BigKind = (typeof BIG_KINDS)[number];

/** Months to set money aside: this month up to the month before it's due (at least 1). */
export function monthsUntil(todayKey: string, dueKey: string): number {
  const [y, m] = todayKey.split('-').map(Number);
  const [dy, dm] = dueKey.split('-').map(Number);
  return Math.max(1, (dy - y) * 12 + (dm - m));
}

export function bigCostPlan(amountMinor: number, savedMinor: number, todayKey: string, dueKey: string) {
  const left = Math.max(0, amountMinor - savedMinor);
  const months = monthsUntil(todayKey, dueKey);
  return { leftMinor: left, months, perMonthMinor: Math.ceil(left / months), daysLeft: Math.round((Date.parse(dueKey) - Date.parse(todayKey)) / 86400000) };
}

/** Fixed-date kinds: the next date on or after today. Ramadan comes from the Hijri calendar (server). */
export function nextFixedDate(kind: BigKind, todayKey: string): string | null {
  const md: Partial<Record<BigKind, string>> = { navruz: '03-21', school: '09-01', heating: '11-01' };
  const d = md[kind];
  if (!d) return null;
  const y = Number(todayKey.slice(0, 4));
  const here = `${y}-${d}`;
  return here >= todayKey ? here : `${y + 1}-${d}`;
}

// ───────────────────────────── Savings challenges ─────────────────────────────

export const WEEK52_DEFAULT_STEP = 1_000_000; // 10 000 so'm in tiyin

export function week52Amount(n: number, stepMinor: number, reverse: boolean): number {
  return stepMinor * (reverse ? 53 - n : n);
}
export const week52Total = (stepMinor: number) => stepMinor * 1378; // 1 + 2 + … + 52

/** Which week (1..52) of the challenge "today" falls in; 53 = finished. */
export function weekNo(startKey: string, todayKey: string): number {
  const days = Math.floor((Date.parse(todayKey) - Date.parse(startKey)) / 86400000);
  return Math.min(53, Math.max(1, Math.floor(days / 7) + 1));
}

/**
 * No-spend challenge over `days` days from the start. A day counts when nothing was spent outside the
 * allowed categories. Today counts as "so far" (it can still be lost).
 */
export function noSpend(startKey: string, days: number, todayKey: string, spendDays: Set<string>) {
  const dayKeys: string[] = [];
  for (let k = 0; k < days; k++) dayKeys.push(new Date(Date.parse(startKey) + k * 86400000).toISOString().slice(0, 10));
  const passed = dayKeys.filter((d) => d < todayKey);
  const won = passed.filter((d) => !spendDays.has(d)).length;
  let streak = 0;
  for (let k = passed.length - 1; k >= 0 && !spendDays.has(passed[k]); k--) streak++;
  let best = 0;
  let run = 0;
  for (const d of passed) {
    run = spendDays.has(d) ? 0 : run + 1;
    best = Math.max(best, run);
  }
  const inToday = dayKeys.includes(todayKey);
  return { days, won, lost: passed.length - won, streak, best, todayClean: inToday ? !spendDays.has(todayKey) : null, finished: !inToday && passed.length === days, endKey: dayKeys[dayKeys.length - 1] };
}

// ───────────────────────────── Debt payoff plan ─────────────────────────────

export interface PayoffDebt {
  id: number;
  name: string;
  balanceMinor: number;
  interestBp: number | null; // yearly, basis points
  minPaymentMinor: number | null;
}
export type PayoffOrder = 'snowball' | 'avalanche';

export interface PayoffResult {
  order: PayoffOrder;
  ok: boolean; // false = the monthly amount doesn't cover the minimums or the interest
  months: number;
  totalInterestMinor: number;
  payoff: { id: number; month: number }[]; // month 1 = this month
  thisMonth: { id: number; amountMinor: number }[];
  minimumsMinor: number;
}

/** Month by month: interest is added, every debt gets its minimum, and the rest goes to the first debt in the order. */
export function simulatePayoff(debts: PayoffDebt[], monthlyMinor: number, order: PayoffOrder, maxMonths = 600): PayoffResult {
  const rank = (a: PayoffDebt, b: PayoffDebt) =>
    order === 'snowball' ? a.balanceMinor - b.balanceMinor || a.id - b.id : (b.interestBp ?? 0) - (a.interestBp ?? 0) || a.balanceMinor - b.balanceMinor || a.id - b.id;
  const ordered = [...debts].filter((d) => d.balanceMinor > 0).sort(rank);
  const bal = new Map(ordered.map((d) => [d.id, d.balanceMinor]));
  const minimums = ordered.reduce((s, d) => s + Math.min(d.minPaymentMinor ?? 0, d.balanceMinor), 0);
  const res: PayoffResult = { order, ok: true, months: 0, totalInterestMinor: 0, payoff: [], thisMonth: [], minimumsMinor: minimums };
  if (!ordered.length) return res;
  if (monthlyMinor <= 0 || monthlyMinor < minimums) return { ...res, ok: false };
  for (let month = 1; month <= maxMonths; month++) {
    const open = ordered.filter((d) => (bal.get(d.id) ?? 0) > 0);
    if (!open.length) break;
    let interestThisMonth = 0;
    for (const d of open) {
      const i = Math.round(((bal.get(d.id) ?? 0) * (d.interestBp ?? 0)) / 10000 / 12);
      bal.set(d.id, (bal.get(d.id) ?? 0) + i);
      interestThisMonth += i;
    }
    res.totalInterestMinor += interestThisMonth;
    let left = monthlyMinor;
    const pay = new Map<number, number>();
    for (const d of open) {
      const p = Math.min(d.minPaymentMinor ?? 0, bal.get(d.id) ?? 0, left);
      pay.set(d.id, p);
      left -= p;
    }
    for (const d of open) {
      if (left <= 0) break;
      const room = (bal.get(d.id) ?? 0) - (pay.get(d.id) ?? 0);
      const p = Math.min(room, left);
      pay.set(d.id, (pay.get(d.id) ?? 0) + p);
      left -= p;
    }
    if (month === 1) res.thisMonth = open.map((d) => ({ id: d.id, amountMinor: pay.get(d.id) ?? 0 })).filter((x) => x.amountMinor > 0);
    const paidTotal = [...pay.values()].reduce((s, x) => s + x, 0);
    if (paidTotal <= interestThisMonth && month > 1) return { ...res, ok: false, months: 0 };
    for (const d of open) {
      const nb = (bal.get(d.id) ?? 0) - (pay.get(d.id) ?? 0);
      bal.set(d.id, nb);
      if (nb <= 0) res.payoff.push({ id: d.id, month });
    }
    res.months = month;
  }
  if ([...bal.values()].some((b) => b > 0)) return { ...res, ok: false };
  return res;
}
