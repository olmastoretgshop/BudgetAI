/**
 * Stage K: the loan and nasiya truth check. Pure functions on whole minor units.
 *
 * Puldon doesn't trust the advertised rate. It works from the money: what the person really received and
 * everything they really pay (the contract's numbers, the bank's schedule, or what they record themselves),
 * and finds the TRUE yearly rate from those cash flows (the internal rate of return). Then it compares that
 * with an honest loan at the advertised rate and names the trick the numbers match, e.g. "the rate is charged
 * every month on the full amount" — the reason a "21%" loan of 10 mln can end up costing 25 mln.
 */

export type LoanKind = 'bank' | 'micro' | 'nasiya' | 'other';
export type PaymentType = 'equal' | 'decreasing' | 'flat' | 'unknown';

export interface LoanInput {
  kind: LoanKind;
  receivedMinor: number; // what was actually received (or the goods' cash value minus the down payment)
  downMinor: number;
  cashPriceMinor: number | null;
  advertisedBp: number | null;
  advertisedBasis: 'year' | 'month';
  termMonths: number;
  paymentType: PaymentType;
  upfrontFeesMinor: number;
  monthlyFeesMinor: number;
  insuranceYearlyMinor: number;
  contractMonthlyMinor: number | null; // the monthly payment written in the contract
  contractTotalMinor: number | null; // the total of the monthly payments in the contract
  schedule: { n: number; amountMinor: number; principalMinor?: number | null; interestMinor?: number | null; feesMinor?: number | null }[] | null;
}

export interface Row {
  n: number;
  amountMinor: number;
  principalMinor: number;
  interestMinor: number;
  balanceMinor: number; // left after this payment
}

/** The advertised monthly rate (a "% a month" advert is taken as monthly). */
export const monthlyRate = (i: Pick<LoanInput, 'advertisedBp' | 'advertisedBasis'>) =>
  i.advertisedBp === null ? null : i.advertisedBasis === 'month' ? i.advertisedBp / 10000 : i.advertisedBp / 10000 / 12;

/** Equal monthly payments (annuity) at a monthly rate. */
export function annuity(principal: number, r: number, n: number): Row[] {
  const pay = r === 0 ? principal / n : (principal * r) / (1 - Math.pow(1 + r, -n));
  const rows: Row[] = [];
  let bal = principal;
  for (let k = 1; k <= n; k++) {
    const interest = Math.round(bal * r);
    let amount = Math.round(pay);
    let princ = amount - interest;
    if (k === n) {
      princ = bal;
      amount = princ + interest;
    }
    bal -= princ;
    rows.push({ n: k, amountMinor: amount, principalMinor: princ, interestMinor: interest, balanceMinor: bal });
  }
  return rows;
}

/** Decreasing payments: the same part of the loan each month + interest on what is left. */
export function decreasing(principal: number, r: number, n: number): Row[] {
  const rows: Row[] = [];
  let bal = principal;
  const part = Math.floor(principal / n);
  for (let k = 1; k <= n; k++) {
    const princ = k === n ? bal : part;
    const interest = Math.round(bal * r);
    bal -= princ;
    rows.push({ n: k, amountMinor: princ + interest, principalMinor: princ, interestMinor: interest, balanceMinor: bal });
  }
  return rows;
}

/** The honest schedule at the advertised rate (what the advert really means). */
export function fairSchedule(i: LoanInput): Row[] | null {
  const r = monthlyRate(i);
  if (r === null) return null;
  return i.paymentType === 'decreasing' ? decreasing(i.receivedMinor, r, i.termMonths) : annuity(i.receivedMinor, r, i.termMonths);
}

/** "Flat": interest on the FULL original amount every period, never shrinking as the loan is repaid. */
function flatPayment(principal: number, rPerMonth: number, n: number) {
  return principal / n + principal * rPerMonth;
}

/**
 * The monthly payments the person will really make (without yearly insurance), from the best source:
 * the bank's schedule → the contract's monthly payment → the contract's total → the bank's own claimed method.
 */
export function actualPayments(i: LoanInput): { amounts: number[]; source: 'schedule' | 'contract_monthly' | 'contract_total' | 'claimed' } {
  const n = i.termMonths;
  if (i.schedule && i.schedule.length) return { amounts: i.schedule.map((s) => s.amountMinor + i.monthlyFeesMinor), source: 'schedule' };
  if (i.contractMonthlyMinor) return { amounts: Array.from({ length: n }, () => i.contractMonthlyMinor! + i.monthlyFeesMinor), source: 'contract_monthly' };
  if (i.contractTotalMinor) {
    const base = Math.floor(i.contractTotalMinor / n);
    const rest = i.contractTotalMinor - base * n;
    return { amounts: Array.from({ length: n }, (_, k) => base + (k === n - 1 ? rest : 0) + i.monthlyFeesMinor), source: 'contract_total' };
  }
  const r = monthlyRate(i) ?? 0;
  let rows: number[];
  if (i.paymentType === 'flat') rows = Array.from({ length: n }, () => Math.round(flatPayment(i.receivedMinor, r, n)));
  else rows = (i.paymentType === 'decreasing' ? decreasing(i.receivedMinor, r, n) : annuity(i.receivedMinor, r, n)).map((x) => x.amountMinor);
  return { amounts: rows.map((x) => x + i.monthlyFeesMinor), source: 'claimed' };
}

/** Monthly internal rate of return: the r with which the payments pay back what was received. */
export function irr(received: number, payments: number[]): number | null {
  if (received <= 0 || !payments.length) return null;
  const pv = (r: number) => payments.reduce((s, p, k) => s + p / Math.pow(1 + r, k + 1), 0);
  const total = payments.reduce((s, p) => s + p, 0);
  if (total <= received) return 0;
  let lo = 0;
  let hi = 2; // 200% a month: beyond any real case
  for (let it = 0; it < 200; it++) {
    const mid = (lo + hi) / 2;
    if (pv(mid) > received) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export type Trick =
  | 'monthly_on_full' // the rate is charged every month on the full original amount
  | 'flat_on_full' // the yearly rate is charged on the full amount for the whole term (never shrinks)
  | 'rate_is_monthly' // advertised "per year" but charged per month
  | 'interest_on_price' // interest on the price including the down payment, not on what was borrowed
  | 'upfront_fees' // fees at the start: you receive less but pay interest on the full amount
  | 'monthly_fees' // extra charges every month
  | 'insurance' // insurance on top
  | 'zero_not_zero' // "0%" but you pay more than the cash price
  | 'schedule_interest' // the bank's schedule charges more interest than the rate allows
  | 'schedule_principal' // the schedule's loan parts don't add up to what was borrowed
  | 'unexplained'; // the real rate is higher than advertised for a reason Puldon can't name

export interface TruthCheck {
  source: ReturnType<typeof actualPayments>['source'];
  monthlyPayments: number[];
  totalPaidMinor: number; // everything paid: monthly payments + insurance + upfront fees
  overpaidMinor: number; // totalPaid − received
  ratio: number; // totalPaid ÷ received (2.5 = you pay back two and a half times)
  realMonthlyPct: number | null;
  realYearlyPct: number | null; // monthly × 12 (how banks usually state it)
  effectivePct: number | null; // with monthly compounding
  advertisedYearlyPct: number | null;
  fairTotalMinor: number | null; // an honest loan at the advertised rate
  extraMinor: number | null; // totalPaid − fairTotal
  breakdown: { feesMinor: number; insuranceMinor: number; interestBeyondMinor: number } | null;
  tricks: Trick[];
  matched: { trick: Trick; monthlyMinor: number } | null; // the model the monthly payment matches
}

const close = (a: number, b: number) => Math.abs(a - b) <= Math.max(1, Math.abs(b) * 0.015);

export function truthCheck(i: LoanInput): TruthCheck {
  const n = i.termMonths;
  const { amounts, source } = actualPayments(i);
  // Yearly insurance is paid at the start of each loan year.
  const flows = amounts.map((a, k) => a + (k % 12 === 0 ? i.insuranceYearlyMinor : 0));
  const insurance = flows.reduce((s, x) => s + x, 0) - amounts.reduce((s, x) => s + x, 0);
  const total = flows.reduce((s, x) => s + x, 0) + i.upfrontFeesMinor;
  const net = i.receivedMinor - i.upfrontFeesMinor;
  const r = irr(net, flows);
  const rm = monthlyRate(i);
  const fair = fairSchedule(i);
  const fairTotal = fair ? fair.reduce((s, x) => s + x.amountMinor, 0) : null;
  const fees = i.upfrontFeesMinor + i.monthlyFeesMinor * n;
  const tricks: Trick[] = [];
  let matched: TruthCheck['matched'] = null;

  // Which model does the monthly payment (without extra fees) match?
  const base = amounts.map((a) => a - i.monthlyFeesMinor);
  const typical = base.slice(0, Math.min(base.length, 6)).reduce((s, x) => s + x, 0) / Math.min(base.length, 6);
  if (rm !== null && rm > 0 && source !== 'claimed') {
    const a = i.advertisedBp! / 10000; // as advertised: yearly, or monthly for "% a month" adverts
    const fairFirst = fair![0].amountMinor;
    const models: { trick: Trick; m: number }[] =
      i.advertisedBasis === 'year'
        ? [
            { trick: 'flat_on_full', m: flatPayment(i.receivedMinor, a / 12, n) }, // the yearly rate on the full amount, all term long
            { trick: 'monthly_on_full', m: flatPayment(i.receivedMinor, a, n) }, // the whole rate again every month
            { trick: 'rate_is_monthly', m: annuity(i.receivedMinor, a, n)[0].amountMinor }, // "per year" charged per month
            { trick: 'interest_on_price', m: annuity(i.receivedMinor + i.downMinor, rm, n)[0].amountMinor },
          ]
        : [
            { trick: 'flat_on_full', m: flatPayment(i.receivedMinor, rm, n) },
            { trick: 'interest_on_price', m: annuity(i.receivedMinor + i.downMinor, rm, n)[0].amountMinor },
          ];
    if (!close(typical, fairFirst) || i.paymentType === 'decreasing') {
      const best = models.filter((x) => close(typical, x.m)).sort((x, y) => Math.abs(typical - x.m) - Math.abs(typical - y.m))[0];
      if (best && !(i.paymentType === 'decreasing' && close(base[0], fairFirst))) {
        matched = { trick: best.trick, monthlyMinor: Math.round(best.m) };
        tricks.push(best.trick);
      }
    }
  }
  if (i.upfrontFeesMinor > 0) tricks.push('upfront_fees');
  if (i.monthlyFeesMinor > 0) tricks.push('monthly_fees');
  if (i.insuranceYearlyMinor > 0) tricks.push('insurance');
  if ((i.advertisedBp ?? -1) === 0 && total > i.receivedMinor) tricks.push('zero_not_zero');

  // The bank's own schedule: interest above what the rate allows on what's left; loan parts that don't add up.
  if (i.schedule?.length && rm !== null) {
    let bal = i.receivedMinor;
    let over = false;
    let princSum = 0;
    let hasPrinc = true;
    for (const s of i.schedule) {
      if (s.interestMinor !== null && s.interestMinor !== undefined && s.interestMinor > Math.round(bal * rm) * 1.01 + 100) over = true;
      if (s.principalMinor === null || s.principalMinor === undefined) hasPrinc = false;
      else {
        princSum += s.principalMinor;
        bal -= s.principalMinor;
      }
    }
    if (over) tricks.push('schedule_interest');
    if (hasPrinc && Math.abs(princSum - i.receivedMinor) > Math.max(100, i.receivedMinor * 0.005)) tricks.push('schedule_principal');
  }

  const realM = r === null ? null : r;
  const adv = i.advertisedBp === null ? null : i.advertisedBasis === 'month' ? (i.advertisedBp / 100) * 12 : i.advertisedBp / 100;
  const realY = realM === null ? null : Math.round(realM * 12 * 1000) / 10;
  if (!matched && adv !== null && realY !== null && realY > adv + 1 && !tricks.some((t) => t !== 'insurance' && t !== 'monthly_fees' && t !== 'upfront_fees')) {
    // Fees alone may explain it; if not, say so.
    const withoutFees = irr(i.receivedMinor, base);
    if (withoutFees !== null && withoutFees * 12 * 100 > adv + 1) tricks.push('unexplained');
  }
  return {
    source,
    monthlyPayments: amounts,
    totalPaidMinor: total,
    overpaidMinor: total - i.receivedMinor,
    ratio: i.receivedMinor > 0 ? Math.round((total / i.receivedMinor) * 100) / 100 : 0,
    realMonthlyPct: realM === null ? null : Math.round(realM * 10000) / 100,
    realYearlyPct: realY,
    effectivePct: realM === null ? null : Math.round((Math.pow(1 + realM, 12) - 1) * 1000) / 10,
    advertisedYearlyPct: adv,
    fairTotalMinor: fairTotal,
    extraMinor: fairTotal === null ? null : total - fairTotal,
    breakdown: fairTotal === null ? null : { feesMinor: fees, insuranceMinor: insurance, interestBeyondMinor: Math.max(0, total - fairTotal - fees - insurance) },
    tricks: [...new Set(tricks)],
    matched,
  };
}

// ───────────────────────────── What the person records ─────────────────────────────

export interface Recorded {
  paidOn: string; // YYYY-MM-DD
  amountMinor: number;
  principalMinor?: number | null;
  interestMinor?: number | null;
  feesMinor?: number | null;
  penaltyMinor?: number | null;
  early?: boolean;
}

export type PaymentIssue =
  | { kind: 'interest_over'; index: number; overMinor: number; allowedMinor: number } // interest above what the rate allows on what was left
  | { kind: 'penalty_on_time'; index: number; penaltyMinor: number } // a penalty although paid on time
  | { kind: 'hidden_fee'; index: number; feesMinor: number } // a fee the contract didn't mention
  | { kind: 'paid_more'; index: number; overMinor: number } // more than the schedule asks (not marked early)
  | { kind: 'balance_not_falling'; index: number }; // the loan didn't get smaller after a payment

/** The n-th due date (1-based): the first due date's day of month, n − 1 months later (31 → the last day). */
export function dueDate(firstDue: string, n: number): string {
  const [y, m, d] = firstDue.split('-').map(Number);
  const mm = m - 1 + (n - 1);
  const yy = y + Math.floor(mm / 12);
  const mon = (mm % 12) + 1;
  const last = new Date(Date.UTC(yy, mon, 0)).getUTCDate();
  return `${yy}-${String(mon).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

/**
 * Checks what was really paid against an honest loan at the advertised rate and the contract.
 * Interest allowed for a period = what's left of the loan × the advertised monthly rate.
 */
export function checkPayments(i: LoanInput, firstDue: string, recorded: Recorded[]) {
  const rm = monthlyRate(i);
  const { amounts } = actualPayments(i);
  const issues: PaymentIssue[] = [];
  let bal = i.receivedMinor;
  let paid = 0;
  let interest = 0;
  let fees = 0;
  let penalties = 0;
  let regular = 0; // how many regular (not early) payments so far
  const list = [...recorded].sort((a, b) => a.paidOn.localeCompare(b.paidOn));
  list.forEach((p, idx) => {
    paid += p.amountMinor;
    fees += p.feesMinor ?? 0;
    penalties += p.penaltyMinor ?? 0;
    const allowed = rm === null || p.early ? 0 : Math.round(bal * rm);
    if (!p.early) regular++;
    if (p.interestMinor !== null && p.interestMinor !== undefined) {
      interest += p.interestMinor;
      if (rm !== null && !p.early && p.interestMinor > allowed * 1.02 + 100) issues.push({ kind: 'interest_over', index: idx, overMinor: p.interestMinor - allowed, allowedMinor: allowed });
    } else interest += Math.min(allowed, Math.max(0, p.amountMinor - (p.feesMinor ?? 0) - (p.penaltyMinor ?? 0)));
    if ((p.penaltyMinor ?? 0) > 0 && !p.early && p.paidOn <= dueDate(firstDue, regular)) issues.push({ kind: 'penalty_on_time', index: idx, penaltyMinor: p.penaltyMinor! });
    // A fee in a payment when the contract has no monthly fee (fees at the start are a different thing).
    if ((p.feesMinor ?? 0) > 0 && i.monthlyFeesMinor === 0) issues.push({ kind: 'hidden_fee', index: idx, feesMinor: p.feesMinor! });
    // More than the schedule, beyond the fees and penalties already named above.
    const expected = amounts[regular - 1];
    const base = p.amountMinor - (p.feesMinor ?? 0) - (p.penaltyMinor ?? 0);
    if (!p.early && expected && base > expected * 1.01 + 100) issues.push({ kind: 'paid_more', index: idx, overMinor: base - expected });
    const princ = p.principalMinor ?? (p.amountMinor - (p.feesMinor ?? 0) - (p.penaltyMinor ?? 0) - (p.interestMinor ?? allowed));
    if (p.principalMinor !== null && p.principalMinor !== undefined && p.principalMinor <= 0 && p.amountMinor > 0) issues.push({ kind: 'balance_not_falling', index: idx });
    bal = Math.max(0, bal - Math.max(0, princ));
  });
  return { paidMinor: paid, interestMinor: interest, feesMinor: fees, penaltyMinor: penalties, leftMinor: bal, regularPaid: regular, issues };
}

/** Paying X early: keep the payment (finish sooner) or keep the term (pay less each month). Interest saved for each. */
export function earlyOptions(leftMinor: number, rm: number, monthsLeft: number, payment: number, extraMinor: number) {
  const remainingInterest = (bal: number, pay: number) => {
    let b = bal;
    let total = 0;
    let months = 0;
    while (b > 0 && months < 1200) {
      const i = Math.round(b * rm);
      if (pay <= i) return { interest: Infinity, months: Infinity };
      total += i;
      b = b + i - pay;
      months++;
    }
    return { interest: total, months };
  };
  const now = annuity(leftMinor, rm, monthsLeft);
  const nowInterest = now.reduce((s, x) => s + x.interestMinor, 0);
  const after = Math.max(0, leftMinor - extraMinor);
  const shorter = remainingInterest(after, payment);
  const smaller = after > 0 ? annuity(after, rm, monthsLeft) : [];
  return {
    shorter: { months: shorter.months, savedMinor: Number.isFinite(shorter.interest) ? nowInterest - shorter.interest : 0 },
    smaller: { paymentMinor: smaller[0]?.amountMinor ?? 0, savedMinor: nowInterest - smaller.reduce((s, x) => s + x.interestMinor, 0) },
  };
}
