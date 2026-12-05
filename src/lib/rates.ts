import type { Currency } from './money';

/** UZS per one unit of each currency (UZS itself = 1). */
export type RateTable = Partial<Record<Currency, number>>;

/**
 * Converts minor units between currencies using Central Bank rates.
 * Returns null when a rate is missing, so callers can say so instead of guessing.
 */
export function makeConverter(rates: RateTable) {
  const r = (c: Currency) => (c === 'UZS' ? 1 : rates[c]);
  return (minor: number, from: Currency, to: Currency): number | null => {
    if (from === to) return minor;
    const a = r(from);
    const b = r(to);
    if (!a || !b) return null;
    const product = minor * a;
    if (Math.abs(product) < Number.MAX_SAFE_INTEGER) return Math.round(product / b);
    // Very large amounts: exact integer arithmetic (rates kept to 6 decimals).
    const num = BigInt(Math.round(minor)) * BigInt(Math.round(a * 1e6));
    const den = BigInt(Math.round(b * 1e6));
    return Number((num + den / 2n) / den);
  };
}

export type Converter = ReturnType<typeof makeConverter>;
