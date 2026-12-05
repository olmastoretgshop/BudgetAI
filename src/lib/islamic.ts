import type { DefaultCategory } from './categories';

/**
 * Islamic finance (a Puldon-only feature). The giving categories are added to a person's own
 * categories when they switch the section on (and hidden again when they switch it off).
 *
 * Rules used (the common Hanafi practice in Uzbekistan; screens suggest asking an imam for one's own case):
 * - zakat: 2.5% of zakatable wealth held for a lunar year, when it is at or above the nisab;
 * - nisab: by default the official yearly figure of the Muslim Board of Uzbekistan's Fatwa Center (85 g of 585-proof
 *   gold, entered by the owner); else today's gold price. The Fatwa Center no longer uses silver, so the app no
 *   longer offers it (a person who chose it before keeps it until they change it);
 * - zakatable: cash and accounts, gold, silver, goods for trade, money others owe you; your own debts due are subtracted;
 * - fitr and fidya: per person / per day, at the amount the Muslim Board of Uzbekistan announces each year (typed by the person).
 */

export const ZAKAT_RATE = 0.025;
export const NISAB_GRAMS = { gold: 85, silver: 595 } as const;
export const TROY_OUNCE_GRAMS = 31.1034768;

export const GIVING_KEYS = ['zakat', 'sadaqa', 'ehson', 'hadiya', 'fitr', 'fidya', 'kaffara', 'qurbon', 'nazr'] as const;
export type GivingKey = (typeof GIVING_KEYS)[number];

export const ISLAMIC_CATEGORIES: DefaultCategory[] = [
  { key: 'zakat', kind: 'expense', icon: 'moon', color: '#2FA36B', name: { uz: 'Zakot', ru: 'Закят', en: 'Zakat' } },
  { key: 'sadaqa', kind: 'expense', icon: 'heart', color: '#3DC2A5', name: { uz: 'Sadaqa', ru: 'Садака', en: 'Sadaqah' } },
  { key: 'ehson', kind: 'expense', icon: 'coffee', color: '#4FB3C9', name: { uz: 'Ehson', ru: 'Эхсан', en: 'Ehson (feeding, kindness)' } },
  { key: 'hadiya', kind: 'expense', icon: 'gift', color: '#E58AD6', name: { uz: 'Hadya', ru: 'Хадия (подарок)', en: 'Hadiya (gift)' } },
  { key: 'fitr', kind: 'expense', icon: 'star', color: '#F2C14E', name: { uz: 'Fitr sadaqasi', ru: 'Садака-фитр', en: 'Zakat al-Fitr' } },
  { key: 'fidya', kind: 'expense', icon: 'clock', color: '#C9A06B', name: { uz: 'Fidya', ru: 'Фидья', en: 'Fidya' } },
  { key: 'kaffara', kind: 'expense', icon: 'shield', color: '#8A93A0', name: { uz: 'Kafforat', ru: 'Каффара', en: 'Kaffarah' } },
  { key: 'qurbon', kind: 'expense', icon: 'paw', color: '#B28CF0', name: { uz: 'Qurbonlik', ru: 'Курбан', en: 'Qurbani' } },
  { key: 'nazr', kind: 'expense', icon: 'flag', color: '#F29A4A', name: { uz: 'Nazr', ru: 'Назр (обет)', en: 'Nazr (vow)' } },
  { key: 'interest', kind: 'income', icon: 'percent', color: '#F07C9A', name: { uz: 'Foiz daromadi', ru: 'Процентный доход', en: 'Interest income' } },
];

export interface IslamicSettings {
  enabled: boolean;
  nisabBasis: 'gold' | 'silver' | 'official'; // official = the Muslim Board of Uzbekistan's figure for the year
  zakatDate: string | null; // YYYY-MM-DD: the day the person's zakat year starts (repeats on the same Hijri date)
  goldGrams: number;
  silverGrams: number;
  otherAssetsMinor: number; // goods for trade etc., in the main currency
  householdSize: number | null; // null = from the family group (or 1)
  fitrPerPersonMinor: number | null;
  fidyaPerDayMinor: number | null;
  fidyaDays: number;
  sadaqaMonthlyMinor: number | null;
  reminders: boolean;
}

export const DEFAULT_ISLAMIC: IslamicSettings = {
  enabled: false,
  nisabBasis: 'official', // falls back to gold until the year's official figures are entered
  zakatDate: null,
  goldGrams: 0,
  silverGrams: 0,
  otherAssetsMinor: 0,
  householdSize: null,
  fitrPerPersonMinor: null,
  fidyaPerDayMinor: null,
  fidyaDays: 0,
  sadaqaMonthlyMinor: null,
  reminders: true,
};

/** Zakat on a net amount (minor units): 2.5% when at or above the nisab, else 0. */
export function zakatDue(netMinor: number, nisabMinor: number | null): number {
  if (nisabMinor === null || netMinor < nisabMinor || netMinor <= 0) return 0;
  return Math.round(netMinor * ZAKAT_RATE);
}
