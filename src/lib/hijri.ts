/**
 * Hijri (Islamic) calendar, Umm al-Qura, using the device's / server's own calendar data (Intl) —
 * no network. Dates are computed for Tashkent. Real moon sighting can shift a day; screens say "about".
 */

const TZ = 'Asia/Tashkent';
let fmt: Intl.DateTimeFormat | null = null;

function formatter() {
  if (!fmt) fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: TZ });
  return fmt;
}

export interface Hijri {
  year: number;
  month: number; // 1 = Muharram … 9 = Ramadan … 12 = Dhu al-Hijjah
  day: number;
}

export function toHijri(d: Date): Hijri {
  const parts = formatter().formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  return { year: get('year'), month: get('month'), day: get('day') };
}

/** The next date (Tashkent noon) on or after `from` whose Hijri month/day match. Scans at most ~13 months. */
export function nextHijriDate(month: number, day: number, from: Date = new Date()): Date | null {
  const start = new Date(from);
  start.setUTCHours(7, 0, 0, 0); // 12:00 Tashkent
  for (let i = 0; i < 400; i++) {
    const d = new Date(start.getTime() + i * 86400000);
    const h = toHijri(d);
    if (h.month === month && h.day === day) return d;
    // A month with 29 days: "day 30" falls on the 1st of the next month.
    if (day === 30 && h.month === (month % 12) + 1 && h.day === 1) return d;
  }
  return null;
}

/** Whole days from a to b (Tashkent days). */
export function daysBetween(a: Date, b: Date): number {
  const day = (x: Date) => Math.floor((x.getTime() + 5 * 3600000) / 86400000);
  return day(b) - day(a);
}

export const HIJRI_MONTHS: Record<'uz' | 'ru' | 'en', string[]> = {
  uz: ['Muharram', 'Safar', 'Rabiul avval', 'Rabiul oxir', 'Jumodul avval', 'Jumodul oxir', 'Rajab', 'Shaʼbon', 'Ramazon', 'Shavvol', 'Zulqaʼda', 'Zulhijja'],
  ru: ['Мухаррам', 'Сафар', 'Раби аль-авваль', 'Раби ас-сани', 'Джумада аль-уля', 'Джумада ас-сани', 'Раджаб', 'Шаабан', 'Рамадан', 'Шавваль', 'Зуль-када', 'Зуль-хиджа'],
  en: ['Muharram', 'Safar', 'Rabi al-Awwal', 'Rabi al-Thani', 'Jumada al-Ula', 'Jumada al-Thani', 'Rajab', 'Shaban', 'Ramadan', 'Shawwal', 'Dhu al-Qadah', 'Dhu al-Hijjah'],
};

/** Key days of the year. */
export const HIJRI_EVENTS = {
  ramadan: { month: 9, day: 1 },
  eidFitr: { month: 10, day: 1 },
  eidAdha: { month: 12, day: 10 },
} as const;
