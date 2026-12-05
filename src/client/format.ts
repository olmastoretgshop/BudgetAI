import { dayKey, pad2, tashkentParts } from '@/lib/dates';
import { toNewUz } from '@/lib/uz';
import type { Lang } from './types';

/** Month and weekday names (Uzbek in the new alphabet). Dates are always shown in Tashkent time. */
const MONTHS: Record<Lang, string[]> = {
  uz: ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'],
  ru: ['январь', 'февраль', 'март', 'апрель', 'май', 'июнь', 'июль', 'август', 'сентябрь', 'октябрь', 'ноябрь', 'декабрь'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
const MONTHS_OF_RU = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const WEEKDAYS: Record<Lang, string[]> = {
  uz: ['dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba', 'yakshanba'].map(toNewUz),
  ru: ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'],
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
};

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function monthTitle(year: number, month: number, lang: Lang, withYear = true): string {
  const m = cap(MONTHS[lang][month - 1]);
  return withYear ? `${m} ${year}` : m;
}

/** "15 November", "15 ноября", "15-noyabr" (+ year if not this year). */
export function dateText(d: Date, lang: Lang, opts: { withYear?: boolean } = {}): string {
  const p = tashkentParts(d);
  const showYear = opts.withYear ?? p.year !== tashkentParts(new Date()).year;
  const y = showYear ? ` ${p.year}` : '';
  if (lang === 'ru') return `${p.day} ${MONTHS_OF_RU[p.month - 1]}${y}`;
  if (lang === 'uz') return `${p.day}-${MONTHS.uz[p.month - 1]}${y}`;
  return `${p.day} ${MONTHS.en[p.month - 1]}${y}`;
}

export function shortDate(d: Date): string {
  const p = tashkentParts(d);
  return `${pad2(p.day)}.${pad2(p.month)}`;
}

export function dayKeyText(key: string, lang: Lang): string {
  const [y, m, d] = key.split('-').map(Number);
  return dateText(new Date(Date.UTC(y, m - 1, d, 7)), lang);
}

export function timeText(d: Date): string {
  const p = tashkentParts(d);
  return `${pad2(p.hour)}:${pad2(p.minute)}`;
}

/** "Today", "Yesterday", "Monday, 10 November". */
export function dayHeading(key: string, lang: Lang, t: (k: 'today' | 'yesterday') => string): string {
  const today = dayKey(new Date());
  const yesterday = dayKey(new Date(Date.now() - 86400000));
  if (key === today) return t('today');
  if (key === yesterday) return t('yesterday');
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d, 7));
  const wd = WEEKDAYS[lang][tashkentParts(date).weekday];
  return `${cap(wd)}, ${dateText(date, lang)}`;
}

/** "1–15 Nov", "Week of 10 Nov", "November 2026", "2026". */
export function rangeTitle(period: string, startIso: string, endIso: string, lang: Lang): string {
  const s = new Date(startIso);
  const e = new Date(new Date(endIso).getTime() - 1);
  const ps = tashkentParts(s);
  if (period === 'day') return dateText(s, lang);
  if (period === 'month') return monthTitle(ps.year, ps.month, lang);
  if (period === 'year') return String(ps.year);
  return `${dateText(s, lang, { withYear: false })} – ${dateText(e, lang, { withYear: false })}`;
}

/** "1–15 Oct" — the comparison window. */
export function compareText(startIso: string, endIso: string, lang: Lang): string {
  const s = new Date(startIso);
  const e = new Date(new Date(endIso).getTime() - 1);
  if (e <= s) return dateText(s, lang, { withYear: false });
  return `${dateText(s, lang, { withYear: false })} – ${dateText(e, lang, { withYear: false })}`;
}

/** Datetime-local input value in Tashkent time ↔ ISO. */
export function toLocalInput(iso: string): string {
  const p = tashkentParts(new Date(iso));
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}`;
}

export function fromLocalInput(v: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(v);
  if (!m) return null;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]) - 5 * 3600000).toISOString();
}
