/**
 * Money helpers. Amounts are integers in minor units (tiyin / cents): 25 000 so'm = 2 500 000.
 * UZS is shown without decimals; USD / EUR / RUB with 2 decimals when not whole.
 */
export const CURRENCIES = ['UZS', 'USD', 'EUR', 'RUB'] as const;
export type Currency = (typeof CURRENCIES)[number];

export const isCurrency = (c: unknown): c is Currency => typeof c === 'string' && (CURRENCIES as readonly string[]).includes(c);

export const MAX_MINOR = 100_000_000_000_000; // 1e12 major units

const SYMBOL: Record<Currency, Record<'uz' | 'ru' | 'en', string>> = {
  UZS: { uz: 'soʻm', ru: 'сум', en: 'UZS' },
  USD: { uz: '$', ru: '$', en: '$' },
  EUR: { uz: '€', ru: '€', en: '€' },
  RUB: { uz: '₽', ru: '₽', en: '₽' },
};

/** "1 250 000" — groups of three with a thin non-breaking space. */
export function groupDigits(n: number): string {
  return Math.abs(Math.trunc(n))
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

/** Formats minor units without the currency: 2500000 → "25 000"; 1250 (USD) → "12.50". */
export function formatMinor(minor: number, currency: Currency, opts: { sign?: boolean } = {}): string {
  const negative = minor < 0;
  const abs = Math.abs(minor);
  const major = Math.trunc(abs / 100);
  const cents = abs % 100;
  let s = groupDigits(major);
  if (currency !== 'UZS' && cents !== 0) s += '.' + String(cents).padStart(2, '0');
  if (currency === 'UZS' && cents >= 50 && major === 0) s = '1'; // never show "0" for a tiny positive amount
  const sign = negative ? '−' : opts.sign && minor > 0 ? '+' : '';
  return sign + s;
}

/** Formats with the currency: "25 000 soʻm", "$12.50", "15 €". */
export function formatMoney(minor: number, currency: Currency, lang: 'uz' | 'ru' | 'en', opts: { sign?: boolean } = {}): string {
  const num = formatMinor(minor, currency, opts);
  const sym = SYMBOL[currency][lang];
  if (currency === 'USD') {
    const sign = num.startsWith('−') || num.startsWith('+') ? num[0] : '';
    return sign + sym + num.slice(sign.length);
  }
  return `${num} ${sym}`;
}

export function currencyLabel(currency: Currency, lang: 'uz' | 'ru' | 'en'): string {
  return currency === 'UZS' ? SYMBOL.UZS[lang] : currency;
}

/** Parses what the person typed on the keypad / a form ("25000", "12.5", "1 250 000,50") into minor units. */
export function parseAmountInput(input: string): number | null {
  const s = input.replace(/[\s  ']/g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  const minor = Math.round(Number(s) * 100);
  if (!Number.isFinite(minor) || minor <= 0 || minor > MAX_MINOR) return null;
  return minor;
}

/** minor → the string shown in an input box ("25000", "12.5"). */
export function minorToInput(minor: number): string {
  const major = Math.trunc(minor / 100);
  const cents = minor % 100;
  return cents ? `${major}.${String(cents).padStart(2, '0').replace(/0$/, '')}` : String(major);
}

/** Validates an amount coming from the page: positive integer, not absurdly large. */
export function validMinor(v: unknown): v is number {
  return typeof v === 'number' && Number.isSafeInteger(v) && v > 0 && v <= MAX_MINOR;
}
