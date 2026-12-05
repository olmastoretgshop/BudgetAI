/**
 * Stage K: deposits. What the promised rate should have paid by now, to compare with what the bank credited.
 *  • monthly  — interest is added to the deposit every month (it earns interest too);
 *  • end      — all interest at the end (simple interest);
 *  • paid_out — interest is paid out every month (the deposit itself doesn't grow).
 */
export interface DepositInput {
  amountMinor: number;
  rateBp: number;
  termMonths: number;
  startDate: string;
  capitalization: 'monthly' | 'end' | 'paid_out';
  topups: { onDate: string; amountMinor: number }[]; // + top-ups, − withdrawals
}

const monthsFull = (from: string, to: string) => {
  const [y1, m1, d1] = from.split('-').map(Number);
  const [y2, m2, d2] = to.split('-').map(Number);
  let m = (y2 - y1) * 12 + (m2 - m1);
  if (d2 < d1) m--;
  return Math.max(0, m);
};

export function maturity(startDate: string, termMonths: number) {
  const [y, m, d] = startDate.split('-').map(Number);
  const mm = m - 1 + termMonths;
  const yy = y + Math.floor(mm / 12);
  const mon = (mm % 12) + 1;
  const last = new Date(Date.UTC(yy, mon, 0)).getUTCDate();
  return `${yy}-${String(mon).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

/** Interest the promised rate should have produced by `today`, and the full amount at the end. */
export function expectedInterest(i: DepositInput, today: string) {
  const r = i.rateBp / 10000 / 12;
  const end = maturity(i.startDate, i.termMonths);
  const done = Math.min(i.termMonths, monthsFull(i.startDate, today < end ? today : end));
  const tops = (k: number) => i.topups.filter((t) => monthsFull(i.startDate, t.onDate) < k).reduce((s, t) => s + t.amountMinor, 0);
  let bal = i.amountMinor;
  let earned = 0;
  let total = 0;
  for (let k = 1; k <= i.termMonths; k++) {
    const base = i.capitalization === 'monthly' ? bal + tops(k) : i.amountMinor + tops(k);
    const interest = Math.round(base * r);
    if (i.capitalization === 'monthly') bal += interest;
    total += interest;
    if (k <= done) earned += interest;
  }
  const dueByNow = i.capitalization === 'end' ? (done >= i.termMonths ? total : 0) : earned;
  return { monthsDone: done, dueByNowMinor: dueByNow, accruedMinor: earned, totalInterestMinor: total, maturity: end, finalMinor: i.amountMinor + tops(i.termMonths + 1) + total };
}

/** The bank credited less than the rate promises (beyond rounding)? */
export function depositShortfall(dueByNow: number, credited: number) {
  const short = dueByNow - credited;
  return short > Math.max(1000, dueByNow * 0.01) ? short : 0;
}
