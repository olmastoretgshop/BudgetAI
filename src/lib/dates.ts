/**
 * Dates in Tashkent time. Uzbekistan is UTC+5 all year (no daylight saving),
 * so a fixed offset is exact and simpler than time-zone libraries.
 * A "day key" is "YYYY-MM-DD" in Tashkent.
 */
export const TZ_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;

/** Tashkent wall-clock parts of a moment. */
export function tashkentParts(d: Date) {
  const t = new Date(d.getTime() + TZ_OFFSET_MS);
  return {
    year: t.getUTCFullYear(),
    month: t.getUTCMonth() + 1, // 1..12
    day: t.getUTCDate(),
    hour: t.getUTCHours(),
    minute: t.getUTCMinutes(),
    weekday: (t.getUTCDay() + 6) % 7, // 0 = Monday … 6 = Sunday
  };
}

export const pad2 = (n: number) => String(n).padStart(2, '0');

export function dayKey(d: Date): string {
  const p = tashkentParts(d);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

/** The UTC moment when a Tashkent day (Y, M, D) starts. Handles overflow (day 0, month 13…). */
export function tashkentMidnight(year: number, month: number, day: number): Date {
  return new Date(Date.UTC(year, month - 1, day) - TZ_OFFSET_MS);
}

export function startOfDay(d: Date): Date {
  const p = tashkentParts(d);
  return tashkentMidnight(p.year, p.month, p.day);
}

export function addDays(d: Date, n: number): Date {
  return new Date(d.getTime() + n * DAY);
}

export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function startOfMonth(d: Date): Date {
  const p = tashkentParts(d);
  return tashkentMidnight(p.year, p.month, 1);
}

export function startOfWeek(d: Date): Date {
  const p = tashkentParts(d);
  return tashkentMidnight(p.year, p.month, p.day - p.weekday);
}

export function startOfYear(d: Date): Date {
  return tashkentMidnight(tashkentParts(d).year, 1, 1);
}

/** "YYYY-MM-DD" → the moment that day starts in Tashkent. */
export function dayKeyToDate(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return tashkentMidnight(y, m, d);
}

/** Valid "YYYY-MM-DD"? */
export function isDayKey(s: unknown): s is string {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = dayKeyToDate(s);
  return dayKey(d) === s;
}

/** The date of "day N of month" — N larger than the month's length means its last day. */
export function monthDay(year: number, month: number, n: number): string {
  // normalise month overflow
  const y = year + Math.floor((month - 1) / 12);
  const m = ((((month - 1) % 12) + 12) % 12) + 1;
  const day = Math.min(n, daysInMonth(y, m));
  return `${y}-${pad2(m)}-${pad2(day)}`;
}

/** Next occurrence of "day N of each month" on or after the given day key. */
export function nextMonthlyOnOrAfter(fromKey: string, n: number): string {
  const [y, m] = fromKey.split('-').map(Number);
  const thisMonth = monthDay(y, m, n);
  return thisMonth >= fromKey ? thisMonth : monthDay(y, m + 1, n);
}

/** The occurrence after a given one. */
export function nextMonthlyAfter(currentKey: string, n: number): string {
  const [y, m] = currentKey.split('-').map(Number);
  return monthDay(y, m + 1, n);
}

/** ISO week key, e.g. "2026-W46" (Tashkent). */
export function weekKey(d: Date): string {
  const p = tashkentParts(d);
  const t = new Date(Date.UTC(p.year, p.month - 1, p.day));
  const dayNum = p.weekday + 1; // 1..7
  t.setUTCDate(t.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((t.getTime() - yearStart.getTime()) / DAY + 1) / 7);
  return `${t.getUTCFullYear()}-W${pad2(week)}`;
}

export function monthKey(d: Date): string {
  const p = tashkentParts(d);
  return `${p.year}-${pad2(p.month)}`;
}

/** "15.11.2026 14:32" in Tashkent time. */
export function formatDateTime(d: Date): string {
  const p = tashkentParts(d);
  return `${pad2(p.day)}.${pad2(p.month)}.${p.year} ${pad2(p.hour)}:${pad2(p.minute)}`;
}

export function formatDate(d: Date): string {
  const p = tashkentParts(d);
  return `${pad2(p.day)}.${pad2(p.month)}.${p.year}`;
}
