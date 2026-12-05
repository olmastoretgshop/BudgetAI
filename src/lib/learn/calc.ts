/**
 * Stage I calculators. Pure functions on whole minor units (tiyin). Rates are yearly percentages.
 * These explain how money works; they are not offers from any bank.
 */

/** Monthly rate r with which the payments repay the amount financed: Σ pay/(1+r)^k = financed. */
function monthlyRate(financed: number, payment: number, months: number): number | null {
  if (financed <= 0 || payment <= 0 || months <= 0) return null;
  if (payment * months <= financed) return 0;
  const pv = (r: number) => (r === 0 ? payment * months : (payment * (1 - Math.pow(1 + r, -months))) / r);
  let lo = 0;
  let hi = 1; // 100% a month: far beyond any real case
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (pv(mid) > financed) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/**
 * The true cost of a loan or nasiya: price paid in cash vs everything paid over time.
 * yearlyRatePct = the simple yearly rate (monthly × 12); effectivePct = with compounding ((1+r)^12 − 1).
 */
export function loanCost(i: { priceMinor: number; downMinor: number; monthlyMinor: number; months: number; feesMinor?: number }) {
  const fees = i.feesMinor ?? 0;
  const total = i.downMinor + i.monthlyMinor * i.months + fees;
  const extra = total - i.priceMinor;
  // Fees paid at the start reduce what you really borrow.
  const financed = i.priceMinor - i.downMinor - fees;
  const r = monthlyRate(financed, i.monthlyMinor, i.months);
  return {
    totalMinor: total,
    extraMinor: extra,
    extraPct: i.priceMinor > 0 ? Math.round((extra / i.priceMinor) * 1000) / 10 : 0,
    yearlyRatePct: r === null ? null : Math.round(r * 12 * 1000) / 10,
    effectivePct: r === null ? null : Math.round((Math.pow(1 + r, 12) - 1) * 1000) / 10,
  };
}

/** A deposit with monthly compounding and an optional top-up each month. */
export function depositGrowth(i: { startMinor: number; ratePct: number; years: number; monthlyAddMinor?: number }) {
  const r = i.ratePct / 100 / 12;
  const months = Math.round(i.years * 12);
  let bal = i.startMinor;
  const add = i.monthlyAddMinor ?? 0;
  const byYear: number[] = [];
  for (let m = 1; m <= months; m++) {
    bal = bal * (1 + r) + add;
    if (m % 12 === 0) byYear.push(Math.round(bal));
  }
  const put = i.startMinor + add * months;
  const final = Math.round(bal);
  return { finalMinor: final, putInMinor: put, interestMinor: final - put, byYear };
}

/** What an amount is worth after `years` of inflation, in today's money. */
export function inflationValue(i: { amountMinor: number; ratePct: number; years: number }) {
  const factor = Math.pow(1 + i.ratePct / 100, i.years);
  const real = Math.round(i.amountMinor / factor);
  return { realMinor: real, lostMinor: i.amountMinor - real, lostPct: Math.round((1 - 1 / factor) * 1000) / 10, priceNeededMinor: Math.round(i.amountMinor * factor) };
}

/** How many months to reach a target with a monthly amount (and an optional yearly rate). null = never. */
export function monthsToSave(i: { targetMinor: number; haveMinor: number; monthlyMinor: number; ratePct?: number }): number | null {
  if (i.haveMinor >= i.targetMinor) return 0;
  const r = (i.ratePct ?? 0) / 100 / 12;
  if (i.monthlyMinor <= 0 && r === 0) return null;
  let bal = i.haveMinor;
  for (let m = 1; m <= 1200; m++) {
    bal = bal * (1 + r) + i.monthlyMinor;
    if (bal >= i.targetMinor) return m;
  }
  return null;
}
