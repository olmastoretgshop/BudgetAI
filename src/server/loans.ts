import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import { getDb, rowsOf } from '@/db';
import * as S from '@/db/schema';
import { dayKey, dayKeyToDate } from '@/lib/dates';
import * as LN from '@/lib/loans';
import { formatMoney, type Currency } from '@/lib/money';
import { toNewUz } from '@/lib/uz';
import { claim } from './store';
import { selfAuth, type Auth, type UserRow } from './auth';
import { asLang, msg } from './messages';
import { createOperation, deleteOperation, ownAccount } from './money';
import { converter } from './rates';
import { bad, notFound } from './router';
import { esc, sendSafe } from './telegram';
import * as v from './validate';

/**
 * Stage K: loans and nasiya with the truth check. The person types the loan once (what was advertised, what they
 * really received, the fees, the contract's numbers or the bank's schedule) and records what they really pay.
 * Puldon finds the true yearly rate from the money, names the trick the numbers match, checks every payment
 * against an honest loan at the advertised rate, and writes a request to the bank. It never accuses — it shows
 * what doesn't add up and what to ask.
 */

type LoanRow = typeof S.loans.$inferSelect;

export function inputOf(l: LoanRow): LN.LoanInput {
  return {
    kind: l.kind as LN.LoanKind,
    receivedMinor: l.receivedMinor,
    downMinor: l.downMinor,
    cashPriceMinor: l.cashPriceMinor,
    advertisedBp: l.advertisedBp,
    advertisedBasis: l.advertisedBasis === 'month' ? 'month' : 'year',
    termMonths: l.termMonths,
    paymentType: l.paymentType as LN.PaymentType,
    upfrontFeesMinor: l.upfrontFeesMinor,
    monthlyFeesMinor: l.monthlyFeesMinor,
    insuranceYearlyMinor: l.insuranceYearlyMinor,
    contractMonthlyMinor: l.contractMonthlyMinor,
    contractTotalMinor: l.contractTotalMinor,
    schedule: (l.schedule as LN.LoanInput['schedule']) ?? null,
  };
}

async function ownLoan(userId: number, id: number) {
  const { db } = await getDb();
  const [l] = await db.select().from(S.loans).where(and(eq(S.loans.id, id), eq(S.loans.userId, userId))).limit(1);
  if (!l) throw notFound();
  return l;
}

function checkSchedule(raw: unknown): LN.LoanInput['schedule'] {
  if (raw === null || raw === undefined) return null;
  if (!Array.isArray(raw) || raw.length > 480) throw bad('invalid', { field: 'schedule' });
  const opt = (x: unknown, f: string) => (x === null || x === undefined || x === '' ? null : v.int(x, f, { min: 0, max: 1e15 }));
  return raw.map((r, k) => {
    const o = (r ?? {}) as Record<string, unknown>;
    return { n: k + 1, amountMinor: v.reqAmount(o.amountMinor, 'schedule'), principalMinor: opt(o.principalMinor, 'schedule'), interestMinor: opt(o.interestMinor, 'schedule'), feesMinor: opt(o.feesMinor, 'schedule') };
  });
}

function checkLoan(body: Record<string, unknown>, existing?: LoanRow): Partial<typeof S.loans.$inferInsert> {
  const out: Partial<typeof S.loans.$inferInsert> = {};
  const has = (k: string) => body[k] !== undefined;
  const optAmt = (k: string) => (body[k] === null || body[k] === '' ? null : v.amount(body[k], k, true));
  const zeroAmt = (k: string) => (body[k] === null || body[k] === '' || body[k] === 0 ? 0 : (v.amount(body[k], k) as number));
  if (has('kind') || !existing) out.kind = v.oneOf(body.kind ?? 'bank', ['bank', 'micro', 'nasiya', 'other'] as const, 'kind');
  if (has('lender') || !existing) out.lender = v.reqStr(body.lender, 'lender', 60);
  if (has('name')) out.name = v.str(body.name, 'name', { max: 60, optional: true });
  if (has('currency') || !existing) out.currency = v.currency(body.currency ?? 'UZS');
  if (has('cashPriceMinor')) out.cashPriceMinor = optAmt('cashPriceMinor');
  if (has('receivedMinor') || !existing) out.receivedMinor = v.reqAmount(body.receivedMinor, 'receivedMinor');
  if (has('downMinor')) out.downMinor = zeroAmt('downMinor');
  if (has('advertisedPct')) {
    if (body.advertisedPct === null || body.advertisedPct === '') out.advertisedBp = null;
    else {
      const n = typeof body.advertisedPct === 'number' ? body.advertisedPct : Number(String(body.advertisedPct).replace(',', '.'));
      if (!Number.isFinite(n) || n < 0 || n > 1000) throw bad('invalid', { field: 'advertisedPct' });
      out.advertisedBp = Math.round(n * 100);
    }
  }
  if (has('advertisedBasis')) out.advertisedBasis = v.oneOf(body.advertisedBasis, ['year', 'month'] as const, 'advertisedBasis');
  if (has('termMonths') || !existing) out.termMonths = v.reqInt(body.termMonths, 'termMonths', { min: 1, max: 480 });
  if (has('paymentType')) out.paymentType = v.oneOf(body.paymentType, ['equal', 'decreasing', 'flat', 'unknown'] as const, 'paymentType');
  if (has('firstDue') || !existing) out.firstDue = v.dayKeyValue(body.firstDue, 'firstDue') as string;
  if (has('upfrontFeesMinor')) out.upfrontFeesMinor = zeroAmt('upfrontFeesMinor');
  if (has('monthlyFeesMinor')) out.monthlyFeesMinor = zeroAmt('monthlyFeesMinor');
  if (has('insuranceYearlyMinor')) out.insuranceYearlyMinor = zeroAmt('insuranceYearlyMinor');
  if (has('contractMonthlyMinor')) out.contractMonthlyMinor = optAmt('contractMonthlyMinor');
  if (has('contractTotalMinor')) out.contractTotalMinor = optAmt('contractTotalMinor');
  if (has('schedule')) out.schedule = checkSchedule(body.schedule);
  return out;
}

export async function createLoan(auth: Auth, body: Record<string, unknown>) {
  const data = checkLoan(body);
  if (body.accountId !== undefined && body.accountId !== null) data.accountId = (await ownAccount(auth.userId, v.id(body.accountId, 'accountId'))).id;
  const { db } = await getDb();
  const open = await db.select({ id: S.loans.id }).from(S.loans).where(and(eq(S.loans.userId, auth.userId), isNull(S.loans.closedAt)));
  if (open.length >= 30) throw bad('too_many');
  const [l] = await db.insert(S.loans).values({ ...(data as typeof S.loans.$inferInsert), userId: auth.userId }).returning();
  return l;
}

export async function updateLoan(auth: Auth, id: number, body: Record<string, unknown>) {
  const l = await ownLoan(auth.userId, id);
  const data = checkLoan(body, l);
  if (body.accountId !== undefined) data.accountId = body.accountId === null ? null : (await ownAccount(auth.userId, v.id(body.accountId, 'accountId'))).id;
  if (body.closed !== undefined) data.closedAt = v.bool(body.closed, 'closed') ? new Date() : null;
  const { db } = await getDb();
  const [r] = await db.update(S.loans).set(data).where(eq(S.loans.id, l.id)).returning();
  return r;
}

export async function deleteLoan(auth: Auth, id: number) {
  const l = await ownLoan(auth.userId, id);
  const { db } = await getDb();
  await db.delete(S.loanPayments).where(eq(S.loanPayments.loanId, l.id));
  await db.delete(S.loans).where(eq(S.loans.id, l.id));
  return { deleted: true };
}

async function paymentsOf(loanId: number) {
  const { db } = await getDb();
  return db.select().from(S.loanPayments).where(eq(S.loanPayments.loanId, loanId)).orderBy(asc(S.loanPayments.paidOn), asc(S.loanPayments.id));
}

/** One loan with everything: the truth check, the recorded payments checked, what's next. */
export async function loanDetail(user: UserRow, id: number, today = dayKey(new Date())) {
  const l = await ownLoan(user.id, id);
  const input = inputOf(l);
  const truth = LN.truthCheck(input);
  const pays = await paymentsOf(l.id);
  const firstDue = String(l.firstDue);
  const check = LN.checkPayments(
    input,
    firstDue,
    pays.map((p) => ({ paidOn: String(p.paidOn), amountMinor: p.amountMinor, principalMinor: p.principalMinor, interestMinor: p.interestMinor, feesMinor: p.feesMinor, penaltyMinor: p.penaltyMinor, early: p.early })),
  );
  const nextN = Math.min(l.termMonths, check.regularPaid + 1);
  // Done = every contract payment made, or paid off early. When the HONEST balance reaches zero before that, the
  // bank still asks for its payments: "fairPaidOff" tells the person everything from now on is the bank's extra.
  const done = check.regularPaid >= l.termMonths || (check.leftMinor <= 0 && pays.some((p) => p.early));
  const fairPaidOff = !done && check.leftMinor <= 0 && check.regularPaid > 0;
  const remaining = done ? [] : truth.monthlyPayments.slice(check.regularPaid);
  const contractLeftMinor = remaining.reduce((s, x) => s + x, 0);
  // What's really owed today at the loan's real rate (today's value of the payments still to make).
  const rr = truth.realMonthlyPct !== null ? truth.realMonthlyPct / 100 : null;
  const realBalanceMinor = rr === null ? check.leftMinor : Math.round(remaining.reduce((s, x, k) => s + x / Math.pow(1 + rr, k + 1), 0));
  // Paying 20% of what's owed early: finish sooner, or pay less each month — at the loan's REAL rate, on what's
  // really owed (an estimate: the bank's own figure may differ; the letter asks for it).
  const early =
    rr && !done && realBalanceMinor > 0 && remaining.length
      ? LN.earlyOptions(realBalanceMinor, rr, remaining.length, remaining[0], Math.round(realBalanceMinor * 0.2))
      : null;
  const nextDue = done ? null : LN.dueDate(firstDue, nextN);
  const nextAmount = done ? 0 : (truth.monthlyPayments[nextN - 1] ?? 0) + ((nextN - 1) % 12 === 0 ? l.insuranceYearlyMinor : 0);
  const fair = LN.fairSchedule(input);
  return {
    loan: { ...l, firstDue },
    truth,
    fair: fair ? fair.slice(0, l.termMonths) : null,
    payments: pays.map((p) => ({ ...p, paidOn: String(p.paidOn) })),
    check,
    next: nextDue ? { n: nextN, due: nextDue, amountMinor: nextAmount, overdue: nextDue < today } : null,
    done,
    fairPaidOff,
    contractLeftMinor,
    realBalanceMinor,
    early,
  };
}

export async function listLoans(user: UserRow, today = dayKey(new Date())) {
  const { db } = await getDb();
  const rows = await db.select().from(S.loans).where(eq(S.loans.userId, user.id)).orderBy(asc(S.loans.closedAt), desc(S.loans.id));
  const out = [];
  for (const l of rows) {
    const d = await loanDetail(user, l.id, today);
    out.push({ id: l.id, kind: l.kind, lender: l.lender, name: l.name, currency: l.currency, closed: Boolean(l.closedAt), receivedMinor: l.receivedMinor, leftMinor: d.contractLeftMinor, fairPaidOff: d.fairPaidOff, next: d.next, truth: { realYearlyPct: d.truth.realYearlyPct, advertisedYearlyPct: d.truth.advertisedYearlyPct, ratio: d.truth.ratio, tricks: d.truth.tricks }, issues: d.check.issues.length, done: d.done });
  }
  return out;
}

/** Category for loan payments ("Loans and nasiya"), made the first time it's needed. */
async function loansCategoryId(userId: number, lang: string) {
  const { db } = await getDb();
  const [c] = await db.select().from(S.categories).where(and(eq(S.categories.userId, userId), eq(S.categories.key, 'loans'))).limit(1);
  if (c) return c.id;
  const names = { uz: toNewUz('Kredit va nasiya'), ru: 'Кредиты и рассрочка', en: 'Loans and nasiya' };
  const [{ n }] = rowsOf<{ n: number }>(await db.execute(sql`select coalesce(max(sort), 0)::int + 1 as n from categories where user_id = ${userId}`));
  const [made] = await db
    .insert(S.categories)
    .values({ userId, kind: 'expense', key: 'loans', name: names[asLang(lang)], icon: 'percent', color: '#E0796B', sort: Number(n), needGroup: 'needs', kakeiboGroup: 'survival' })
    .returning();
  return made.id;
}

/**
 * Record a payment. "Paid" (no amounts) = the next scheduled payment; or the person types what they really paid,
 * with the bank's split if they have it. With an account, an expense is recorded too.
 */
export async function recordPayment(auth: Auth, id: number, body: Record<string, unknown>) {
  const l = await ownLoan(auth.userId, id);
  const d = await loanDetail(auth.user, l.id);
  const opt = (k: string) => (body[k] === null || body[k] === undefined || body[k] === '' ? null : v.int(body[k], k, { min: 0, max: 1e15 }));
  const amount = body.amountMinor === undefined || body.amountMinor === null ? d.next?.amountMinor : v.reqAmount(body.amountMinor);
  if (!amount) throw bad('loan_done');
  const paidOn = v.dayKeyValue(body.paidOn, 'paidOn', true) ?? dayKey(new Date());
  const early = body.early === true;
  let operationId: number | null = null;
  // The account it's paid from (the one typed now, or the loan's): an expense is recorded there, in its currency.
  // A deleted or archived account is skipped quietly — the payment is still recorded for the check.
  const acc =
    body.accountId !== undefined && body.accountId !== null
      ? await ownAccount(auth.userId, v.id(body.accountId, 'accountId'))
      : l.accountId
        ? await ownAccount(auth.userId, l.accountId).catch(() => null)
        : null;
  if (acc && !acc.archived && body.record !== false) {
    const { convert } = await converter(auth.user);
    const inAcc = acc.currency === l.currency ? amount : convert(amount, l.currency as Currency, acc.currency as Currency);
    if (inAcc) {
      const when = paidOn === dayKey(new Date()) ? new Date() : new Date(dayKeyToDate(paidOn).getTime() + 12 * 3600000);
      const op = await createOperation(
        auth.userId,
        { type: 'expense', amountMinor: inAcc, accountId: acc.id, categoryId: await loansCategoryId(auth.userId, auth.user.lang), note: `${l.lender}${l.name ? ` · ${l.name}` : ''}`, occurredAt: when.toISOString() },
        { auth },
      );
      operationId = op.id;
    }
  }
  const { db } = await getDb();
  await db.insert(S.loanPayments).values({
    loanId: l.id,
    userId: auth.userId,
    paidOn,
    amountMinor: amount,
    principalMinor: opt('principalMinor'),
    interestMinor: opt('interestMinor'),
    feesMinor: opt('feesMinor'),
    penaltyMinor: opt('penaltyMinor'),
    early,
    operationId,
    note: v.str(body.note, 'note', { max: 200, optional: true }),
  });
  return loanDetail(auth.user, l.id);
}

export async function deletePayment(auth: Auth, id: number, pid: number) {
  const l = await ownLoan(auth.userId, id);
  const { db } = await getDb();
  const r = await db.delete(S.loanPayments).where(and(eq(S.loanPayments.id, pid), eq(S.loanPayments.loanId, l.id))).returning();
  if (!r.length) throw notFound();
  // The expense it recorded goes too (if it's still there).
  if (r[0].operationId) await deleteOperation(auth, r[0].operationId).catch(() => null);
  return loanDetail(auth.user, l.id);
}

/** A written request to the bank (uz / ru / en): the numbers, what doesn't add up, the law, the questions. */
export async function requestLetter(user: UserRow, id: number, lang: 'uz' | 'ru' | 'en') {
  const d = await loanDetail(user, id);
  const l = d.loan;
  const cur = l.currency as Currency;
  const m = (x: number) => formatMoney(x, cur, lang);
  const t = d.truth;
  const L = LETTER[lang];
  const num = (x: number) => (lang === 'en' ? String(x) : String(x).replace('.', ','));
  const date = (k: string) => k.split('-').reverse().join('.');
  const lines: string[] = [];
  lines.push(L.to.replace('{lender}', l.lender));
  lines.push('');
  lines.push(L.intro.replace('{date}', date(String(l.firstDue))).replace('{amount}', m(l.receivedMinor)).replace('{months}', String(l.termMonths)));
  if (t.advertisedYearlyPct !== null) lines.push(L.advertised.replace('{pct}', num(t.advertisedYearlyPct)));
  lines.push(L.total.replace('{total}', m(t.totalPaidMinor)).replace('{ratio}', num(t.ratio)));
  if (t.realYearlyPct !== null) lines.push(L.real.replace('{pct}', num(t.realYearlyPct)));
  if (t.fairTotalMinor !== null && t.extraMinor !== null && t.extraMinor > 0) lines.push(L.fair.replace('{fair}', m(t.fairTotalMinor)).replace('{extra}', m(t.extraMinor)));
  const issues = d.check.issues;
  if (issues.length) {
    lines.push('');
    lines.push(L.issues);
    for (const i of issues) {
      const n = i.index + 1;
      if (i.kind === 'interest_over') lines.push(L.i_interest.replace('{n}', String(n)).replace('{over}', m(i.overMinor)).replace('{allowed}', m(i.allowedMinor)));
      if (i.kind === 'penalty_on_time') lines.push(L.i_penalty.replace('{n}', String(n)).replace('{amount}', m(i.penaltyMinor)));
      if (i.kind === 'hidden_fee') lines.push(L.i_fee.replace('{n}', String(n)).replace('{amount}', m(i.feesMinor)));
      if (i.kind === 'paid_more') lines.push(L.i_more.replace('{n}', String(n)).replace('{amount}', m(i.overMinor)));
      if (i.kind === 'balance_not_falling') lines.push(L.i_balance.replace('{n}', String(n)));
    }
  }
  lines.push('');
  lines.push(L.ask);
  lines.push(L.law);
  lines.push('');
  lines.push(L.sign.replace('{name}', [user.firstName, user.lastName].filter(Boolean).join(' ')));
  const text = lines.join('\n');
  // Uzbek in the same alphabet as the rest of Puldon.
  return lang === 'uz' ? toNewUz(text) : text;
}

const LETTER = {
  uz: {
    to: '{lender} rahbariyatiga',
    intro: 'Men {date} dan boshlab {months} oyga {amount} miqdorida kredit (nasiya) oldim.',
    advertised: 'Eʼlon qilingan / shartnomadagi foiz stavkasi: yiliga {pct}%.',
    total: 'Toʻlov jadvaliga koʻra jami {total} toʻlayman — olgan summamdan {ratio} baravar koʻp.',
    real: 'Toʻlovlarimdan hisoblangan haqiqiy yillik stavka: taxminan {pct}%.',
    fair: 'Eʼlon qilingan stavka boʻyicha toʻlovlar jami {fair} boʻlishi kerak edi; farq — {extra}.',
    issues: 'Quyidagilar tushunarsiz:',
    i_interest: '• {n}-toʻlovda foiz {over} ga koʻp: qolgan qarzga stavka boʻyicha {allowed} boʻlishi kerak edi.',
    i_penalty: '• {n}-toʻlov oʻz vaqtida qilingan boʻlsa-da, {amount} jarima olingan.',
    i_fee: '• {n}-toʻlovda shartnomada koʻrsatilmagan {amount} komissiya olingan.',
    i_more: '• {n}-toʻlov jadvaldagidan {amount} koʻp.',
    i_balance: '• {n}-toʻlovdan keyin asosiy qarz kamaymagan.',
    ask: 'Iltimos, kreditning toʻliq qiymatini (barcha foizlar, komissiyalar va sugʻurta bilan yillik foizda), toʻlov jadvalini va har bir toʻlovning taqsimotini (asosiy qarz, foiz, komissiya, jarima) yozma ravishda taqdim eting va yuqoridagi farqlarni tushuntiring.',
    law: '«Banklar va bank faoliyati toʻgʻrisida»gi Qonunning 66-moddasiga koʻra kreditning toʻliq qiymati yillik samarali foiz stavkasida oshkor qilinishi, 68-moddasiga koʻra murojaatga belgilangan muddatda javob berilishi kerak.',
    sign: 'Hurmat bilan, {name}',
  },
  ru: {
    to: 'Руководству {lender}',
    intro: 'Я получил(а) кредит (рассрочку) на сумму {amount} на {months} мес., первый платёж — {date}.',
    advertised: 'Объявленная / указанная в договоре ставка: {pct}% годовых.',
    total: 'По графику я заплачу всего {total} — в {ratio} раза больше полученной суммы.',
    real: 'Реальная годовая ставка, рассчитанная по моим платежам: около {pct}%.',
    fair: 'При объявленной ставке платежи составили бы {fair}; разница — {extra}.',
    issues: 'Мне непонятно следующее:',
    i_interest: '• В платеже №{n} проценты больше на {over}: по ставке на остаток долга должно быть {allowed}.',
    i_penalty: '• С платежа №{n}, внесённого вовремя, удержан штраф {amount}.',
    i_fee: '• В платеже №{n} удержана комиссия {amount}, не указанная в договоре.',
    i_more: '• Платёж №{n} больше графика на {amount}.',
    i_balance: '• После платежа №{n} основной долг не уменьшился.',
    ask: 'Прошу предоставить в письменном виде полную стоимость кредита (в процентах годовых, со всеми процентами, комиссиями и страховкой), график платежей и разбивку каждого платежа (основной долг, проценты, комиссии, штрафы), а также объяснить указанные расхождения.',
    law: 'Согласно статье 66 Закона «О банках и банковской деятельности», полная стоимость кредита должна раскрываться в виде годовой эффективной процентной ставки; согласно статье 68, на обращение должен быть дан ответ в установленный срок.',
    sign: 'С уважением, {name}',
  },
  en: {
    to: 'To the management of {lender}',
    intro: 'I received a loan (instalment plan) of {amount} for {months} months; the first payment was due on {date}.',
    advertised: 'The advertised / contract rate: {pct}% a year.',
    total: 'According to the schedule I will pay {total} in total — {ratio} times the amount I received.',
    real: 'The real yearly rate, worked out from my payments: about {pct}%.',
    fair: 'At the advertised rate the payments would total {fair}; the difference is {extra}.',
    issues: 'The following is unclear to me:',
    i_interest: '• Payment {n}: the interest is {over} more than the rate allows on the remaining debt ({allowed}).',
    i_penalty: '• Payment {n} was made on time, but a {amount} penalty was charged.',
    i_fee: '• Payment {n} included a {amount} fee that is not in the contract.',
    i_more: '• Payment {n} was {amount} more than the schedule.',
    i_balance: '• After payment {n} the principal did not decrease.',
    ask: 'Please provide in writing the full cost of the loan (as a yearly rate including all interest, fees and insurance), the payment schedule and the split of each payment (principal, interest, fees, penalties), and explain the differences above.',
    law: 'Under Article 66 of the Law "On banks and banking activity", the full cost of a loan must be disclosed as a yearly effective interest rate; under Article 68, an appeal must be answered within the set time.',
    sign: 'Sincerely, {name}',
  },
};

// ───────────────────────────── For other parts of Puldon ─────────────────────────────

/** Open loans as debts for the debt payoff plan (left to pay, the advertised rate, the monthly payment). */
export async function loansForDebtPlan(user: UserRow) {
  const { db } = await getDb();
  const rows = await db.select().from(S.loans).where(and(eq(S.loans.userId, user.id), isNull(S.loans.closedAt)));
  const { convert } = await converter(user);
  const main = user.mainCurrency as Currency;
  const out = [];
  for (const l of rows) {
    const d = await loanDetail(user, l.id);
    if (d.done || d.realBalanceMinor <= 0) continue;
    const realBp = d.truth.realYearlyPct !== null ? Math.round(d.truth.realYearlyPct * 100) : l.advertisedBp;
    out.push({
      id: -l.id, // negative: a loan, not a plain debt
      name: `${l.lender}${l.name ? ` · ${l.name}` : ''}`,
      currency: l.currency,
      remainingMinor: d.realBalanceMinor,
      balanceMinor: convert(d.realBalanceMinor, l.currency as Currency, main) ?? 0,
      interestBp: realBp, // the REAL rate, so the plan pays the truly expensive one first
      minPaymentMinor: convert(d.truth.monthlyPayments[0] ?? 0, l.currency as Currency, main) ?? 0,
      dueDate: d.next?.due ?? null,
    });
  }
  return out;
}

/** Loan payments due in [from, to) and not yet paid, in the main currency (for "safe to spend"). */
export async function loansDueBetween(user: UserRow, from: string, to: string) {
  const { db } = await getDb();
  const rows = await db.select().from(S.loans).where(and(eq(S.loans.userId, user.id), isNull(S.loans.closedAt)));
  const { convert } = await converter(user);
  let total = 0;
  const items: { loanId: number; due: string; amountMinor: number; currency: string; lender: string }[] = [];
  for (const l of rows) {
    const d = await loanDetail(user, l.id, from);
    if (!d.next) continue;
    // The next unpaid payment, and any later ones that fall in the window.
    for (let n = d.next.n; n <= l.termMonths; n++) {
      const due = LN.dueDate(String(l.firstDue), n);
      if (due >= to) break;
      const amount = (d.truth.monthlyPayments[n - 1] ?? 0) + ((n - 1) % 12 === 0 ? l.insuranceYearlyMinor : 0);
      if (due >= from || n === d.next.n) {
        items.push({ loanId: l.id, due, amountMinor: amount, currency: l.currency, lender: l.lender });
        total += convert(amount, l.currency as Currency, user.mainCurrency as Currency) ?? 0;
      }
    }
  }
  return { totalMinor: total, items };
}

/** Tick: 2 days before and on the due day, the bot reminds with a "Paid" button. */
export async function loanReminders(now = new Date()) {
  const has = await (await import('./features')).checker();
  const today = dayKey(now);
  const soon = dayKey(new Date(now.getTime() + 2 * 86400000));
  const { db } = await getDb();
  const rows = await db.select().from(S.loans).where(isNull(S.loans.closedAt)).limit(2000);
  let n = 0;
  for (const l of rows) {
    const [u] = await db.select().from(S.users).where(eq(S.users.id, l.userId)).limit(1);
    if (!u || u.status !== 'active' || !u.botStarted || !u.notifyDebts || !has(u, 'loans')) continue;
    const d = await loanDetail(u, l.id, today);
    if (!d.next || (d.next.due !== today && d.next.due !== soon)) continue;
    if (!(await claim(`loan:${l.id}:${d.next.n}:${d.next.due === today ? 0 : 2}`))) continue;
    const amount = esc(formatMoney(d.next.amountMinor, l.currency as Currency, asLang(u.lang)));
    await sendSafe(u.telegramId, msg(u.lang, d.next.due === today ? 'loan_due_today' : 'loan_due_soon', { lender: esc(l.lender), amount, date: d.next.due.split('-').reverse().join('.') }), {
      reply_markup: { inline_keyboard: [[{ text: msg(u.lang, 'loan_paid_btn'), callback_data: `lp:${l.id}:${d.next.n}` }]] },
    });
    n++;
  }
  return n;
}

/** The bot's "Paid" button: records the scheduled payment n (once). */
export async function answerLoanPaid(user: UserRow, loanId: number, n: number): Promise<string> {
  try {
    const d = await loanDetail(user, loanId);
    if (!d.next || d.next.n !== n || !(await claim(`loanpaid:${loanId}:${n}`))) return msg(user.lang, 'pf_already');
    const self: Auth = selfAuth(user);
    await recordPayment(self, loanId, {});
    return msg(user.lang, 'loan_paid_done', { amount: esc(formatMoney(d.next.amountMinor, d.loan.currency as Currency, asLang(user.lang))) });
  } catch {
    return msg(user.lang, 'pf_already');
  }
}
