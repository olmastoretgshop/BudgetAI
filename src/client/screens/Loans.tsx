'use client';

import { useEffect, useState } from 'react';
import { del, get, patch, post } from '../api';
import { dayKeyText } from '../format';
import { Icon } from '../icons';
import type { TKey } from '../i18n';
import { useApp } from '../store';
import type { LoanDetail, LoanKind, LoanListItem, LoanPayment } from '../toolTypes';
import { AmountField, Button, Done, Empty, Field, MainAction, Progress, Section, Segmented, Select, Spinner, TextInput, Toggle, useMoney } from '../ui';
import { IntInput, Line, PctInput, pct } from './Calculators';
import { useLoad, useRun } from './Tools';
import type { PaymentIssue, Trick } from '@/lib/loans';
import { CURRENCIES, minorToInput, parseAmountInput, type Currency } from '@/lib/money';
import { dayKey } from '@/lib/dates';

/**
 * Stage K: loans and nasiya. Puldon checks each loan by the money — what was received and what is really paid —
 * not by the advertised rate. It finds the real yearly rate, names the bank's trick when the numbers match one,
 * checks every payment the person records, and writes a request to the bank.
 */

const KINDS: LoanKind[] = ['bank', 'micro', 'nasiya', 'other'];
const pctText = (x: number | null) => (x === null ? '—' : `${String(x).replace('.', ',')}%`);
const loanTitle = (l: { lender: string; name: string | null }) => `${l.lender}${l.name ? ` · ${l.name}` : ''}`;

// ───────────────────────────── List ─────────────────────────────

export function LoansScreen() {
  const { t, push, lang } = useApp();
  const money = useMoney();
  const { data } = useLoad<{ loans: LoanListItem[] }>('/loans');
  if (!data) return <Spinner />;
  const open = data.loans.filter((l) => !l.closed && !l.done);
  const finished = data.loans.filter((l) => l.closed || l.done);
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{t('ln_title')}</h1>
        <button type="button" className="link" onClick={() => push('loan-edit')}>
          + {t('add')}
        </button>
      </header>
      <p className="muted small">{t('ln_intro')}</p>
      {open.length === 0 ? (
        <Empty icon="percent" text={t('ln_empty')} action={<Button small onClick={() => push('loan-edit')}>{t('ln_new')}</Button>} />
      ) : (
        <div className="stack-sm">
          {open.map((l) => {
            const flagged = l.truth.tricks.length > 0 || l.issues > 0;
            const worse = l.truth.realYearlyPct !== null && l.truth.advertisedYearlyPct !== null && l.truth.realYearlyPct > l.truth.advertisedYearlyPct + 1;
            return (
              <button key={l.id} type="button" className="card card-btn stack-xs" onClick={() => push('loan', { id: l.id })}>
                <div className="row-line">
                  <strong>{loanTitle(l)}</strong>
                  {flagged ? (
                    <span className="badge badge-over">
                      <Icon name="alert" size={14} /> {t('ln_flagged')}
                    </span>
                  ) : (
                    <span className="badge badge-ok">
                      <Icon name="check" size={14} /> {t('ln_clean')}
                    </span>
                  )}
                </div>
                <div className="row-line">
                  <span className="small">{t('ln_real_vs', { real: pctText(l.truth.realYearlyPct), adv: pctText(l.truth.advertisedYearlyPct) })}</span>
                  <span className={`small${worse ? ' is-warn-text' : ' muted'}`}>×{String(l.truth.ratio).replace('.', ',')}</span>
                </div>
                {l.next && (
                  <span className={`small${l.next.overdue ? ' is-warn-text' : ' muted'}`}>
                    {t(l.next.overdue ? 'ln_overdue' : 'ln_next', { date: dayKeyText(l.next.due, lang), amount: money(l.next.amountMinor, l.currency) })}
                  </span>
                )}
                <span className="muted tiny">{t('ln_left_contract', { amount: money(l.leftMinor, l.currency) })}</span>
              </button>
            );
          })}
        </div>
      )}
      {finished.length > 0 && (
        <Section title={t('ln_finished')}>
          <div className="list">
            {finished.map((l) => (
              <button key={l.id} type="button" className="row" onClick={() => push('loan', { id: l.id })}>
                <span className="row-main">
                  <span className="row-title">{loanTitle(l)}</span>
                  <span className="row-sub">{t('ln_real_vs', { real: pctText(l.truth.realYearlyPct), adv: pctText(l.truth.advertisedYearlyPct) })}</span>
                </span>
                <span className="row-right">›</span>
              </button>
            ))}
          </div>
        </Section>
      )}
      <p className="muted tiny">{t('ln_privacy')}</p>
    </div>
  );
}

// ───────────────────────────── Add / edit ─────────────────────────────

export function LoanEdit({ id }: { id?: number }) {
  const { t, me, data: app, pop, push, toast } = useApp();
  const [d, setD] = useState<LoanDetail | null>(null);
  const { busy, run } = useRun();
  const [kind, setKind] = useState<LoanKind>('bank');
  const [lender, setLender] = useState('');
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState<Currency>(me?.mainCurrency ?? 'UZS');
  const [cash, setCash] = useState('');
  const [down, setDown] = useState('');
  const [received, setReceived] = useState('');
  const [rate, setRate] = useState('');
  const [basis, setBasis] = useState<'year' | 'month'>('year');
  const [term, setTerm] = useState('');
  const [ptype, setPtype] = useState<'equal' | 'decreasing' | 'flat' | 'unknown'>('unknown');
  const [first, setFirst] = useState('');
  const [monthly, setMonthly] = useState('');
  const [total, setTotal] = useState('');
  const [upfront, setUpfront] = useState('');
  const [mfees, setMfees] = useState('');
  const [insurance, setInsurance] = useState('');
  const [accountId, setAccountId] = useState<number | 0>(0);
  useEffect(() => {
    if (!id) return;
    get<LoanDetail>(`/loans/${id}`).then((r) => {
      setD(r);
      const l = r.loan;
      const inp = (x: number | null) => (x ? minorToInput(x) : '');
      setKind(l.kind);
      setLender(l.lender);
      setName(l.name ?? '');
      setCurrency(l.currency);
      setCash(inp(l.cashPriceMinor));
      setDown(inp(l.downMinor));
      setReceived(inp(l.receivedMinor));
      setRate(l.advertisedBp === null ? '' : String(l.advertisedBp / 100).replace('.', ','));
      setBasis(l.advertisedBasis);
      setTerm(String(l.termMonths));
      setPtype(l.paymentType);
      setFirst(l.firstDue);
      setMonthly(inp(l.contractMonthlyMinor));
      setTotal(inp(l.contractTotalMinor));
      setUpfront(inp(l.upfrontFeesMinor));
      setMfees(inp(l.monthlyFeesMinor));
      setInsurance(inp(l.insuranceYearlyMinor));
      setAccountId(l.accountId ?? 0);
    });
  }, [id]);
  if (id && !d) return <Spinner />;
  const nasiya = kind === 'nasiya';
  // Nasiya: what you "borrowed" is the item's cash price minus the down payment.
  const cashM = parseAmountInput(cash);
  const downM = parseAmountInput(down) ?? 0;
  const receivedM = nasiya && cashM ? cashM - downM : parseAmountInput(received);
  const termN = Number(term);
  const ok = lender.trim() && receivedM && receivedM > 0 && termN >= 1 && termN <= 480 && first && (rate.trim() === '' || pct(rate) !== null);
  const accounts = (app?.accounts ?? []).filter((a) => !a.archived);
  const save = async () => {
    if (!ok) return toast(t('err_invalid'), { error: true });
    const amt = (s: string) => (s.trim() ? parseAmountInput(s) : null);
    const body = {
      kind,
      lender: lender.trim(),
      name: name.trim() || null,
      cashPriceMinor: nasiya ? cashM : null,
      downMinor: nasiya ? downM : 0,
      receivedMinor: receivedM,
      advertisedPct: rate.trim() ? pct(rate) : null,
      advertisedBasis: basis,
      termMonths: termN,
      paymentType: ptype,
      firstDue: first,
      contractMonthlyMinor: amt(monthly),
      contractTotalMinor: amt(total),
      upfrontFeesMinor: amt(upfront) ?? 0,
      monthlyFeesMinor: amt(mfees) ?? 0,
      insuranceYearlyMinor: amt(insurance) ?? 0,
      accountId: accountId || null,
    };
    let newId = id;
    if (
      await run(async () => {
        if (id) await patch(`/loans/${id}`, body);
        else newId = (await post<{ loan: { id: number } }>('/loans', { ...body, currency })).loan.id;
      })
    ) {
      pop();
      if (!id && newId) push('loan', { id: newId });
    }
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{id ? t('edit') : t('ln_new')}</h1>
      <p className="muted small">{t('ln_form_intro')}</p>
      <Field label={t('ln_kind')}>{() => <Segmented label={t('ln_kind')} value={kind} onChange={setKind} options={KINDS.map((k) => ({ value: k, label: t(`ln_k_${k}` as TKey) }))} />}</Field>
      <Field label={t(nasiya ? 'ln_shop' : 'ln_lender')}>{(fid) => <TextInput id={fid} value={lender} onChange={setLender} maxLength={60} />}</Field>
      <Field label={`${t('ln_what_for')} (${t('optional')})`}>{(fid) => <TextInput id={fid} value={name} onChange={setName} maxLength={60} placeholder={t('ln_what_for_ph')} />}</Field>
      {!id && <Field label={t('currency')}>{() => <Segmented label={t('currency')} value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />}</Field>}
      {nasiya ? (
        <>
          <Field label={t('ln_cash_price')} hint={t('ln_cash_price_h')}>{(fid) => <AmountField id={fid} value={cash} onChange={setCash} />}</Field>
          <Field label={t('ln_down')}>{(fid) => <AmountField id={fid} value={down} onChange={setDown} />}</Field>
        </>
      ) : (
        <Field label={t('ln_received')} hint={t('ln_received_h')}>{(fid) => <AmountField id={fid} value={received} onChange={setReceived} />}</Field>
      )}
      <Field label={t('ln_rate')} hint={t('ln_rate_h')}>
        {(fid) => (
          <div className="stack-xs">
            <PctInput id={fid} value={rate} onChange={setRate} />
            <Segmented label={t('ln_rate')} value={basis} onChange={setBasis} options={[{ value: 'year', label: t('ln_per_year') }, { value: 'month', label: t('ln_per_month') }]} />
          </div>
        )}
      </Field>
      <Field label={t('ln_term')}>{(fid) => <IntInput id={fid} value={term} onChange={setTerm} />}</Field>
      <Field label={t('ln_first_due')}>{(fid) => <input id={fid} type="date" className="input" value={first} onChange={(e) => setFirst(e.target.value)} />}</Field>
      <Field label={t('ln_ptype')} hint={t('ln_ptype_h')}>
        {(fid) => <Select id={fid} value={ptype} onChange={(v) => setPtype(v)} options={(['unknown', 'equal', 'decreasing', 'flat'] as const).map((p) => ({ value: p, label: t(`ln_pt_${p}` as TKey) }))} />}
      </Field>

      <Section title={t('ln_from_contract')}>
        <div className="card stack">
          <p className="muted small">{t('ln_from_contract_h')}</p>
          <Field label={t('ln_monthly')}>{(fid) => <AmountField id={fid} value={monthly} onChange={setMonthly} />}</Field>
          <Field label={t('ln_total')} hint={t('ln_total_h')}>{(fid) => <AmountField id={fid} value={total} onChange={setTotal} />}</Field>
          <Field label={t('ln_upfront')} hint={t('ln_upfront_h')}>{(fid) => <AmountField id={fid} value={upfront} onChange={setUpfront} />}</Field>
          <Field label={t('ln_mfees')}>{(fid) => <AmountField id={fid} value={mfees} onChange={setMfees} />}</Field>
          <Field label={t('ln_insurance')}>{(fid) => <AmountField id={fid} value={insurance} onChange={setInsurance} />}</Field>
        </div>
      </Section>

      <Field label={`${t('ln_pay_from')} (${t('optional')})`} hint={t('ln_pay_from_h')}>
        {(fid) => <Select id={fid} value={accountId} onChange={(v) => setAccountId(Number(v))} options={[{ value: 0, label: '—' }, ...accounts.map((a) => ({ value: a.id, label: `${a.name} · ${a.currency}` }))]} />}
      </Field>
      <MainAction text={t('save')} onClick={save} busy={busy} disabled={!ok} />
    </div>
  );
}

// ───────────────────────────── Detail: the truth check ─────────────────────────────

const issueText = (t: (k: TKey, v?: Record<string, string | number>) => string, i: PaymentIssue, m: (x: number) => string) => {
  const n = i.index + 1;
  switch (i.kind) {
    case 'interest_over':
      return t('ln_i_interest', { n, over: m(i.overMinor), allowed: m(i.allowedMinor) });
    case 'penalty_on_time':
      return t('ln_i_penalty', { n, amount: m(i.penaltyMinor) });
    case 'hidden_fee':
      return t('ln_i_fee', { n, amount: m(i.feesMinor) });
    case 'paid_more':
      return t('ln_i_more', { n, amount: m(i.overMinor) });
    case 'balance_not_falling':
      return t('ln_i_balance', { n });
  }
};

export function LoanScreen({ id }: { id: number }) {
  const { t, lang, push, pop, confirm, me } = useApp();
  const money = useMoney();
  const { data: d, load } = useLoad<LoanDetail>(`/loans/${id}`);
  const { busy, run } = useRun();
  if (!d) return <Spinner />;
  const l = d.loan;
  const cur = l.currency;
  const m = (x: number) => money(x, cur);
  const tr = d.truth;
  const worse = tr.realYearlyPct !== null && tr.advertisedYearlyPct !== null && tr.realYearlyPct > tr.advertisedYearlyPct + 1;
  const view = false; // the owner edition has no "See as"
  const paidRegular = d.check.regularPaid;
  const issuesFor = (idx: number) => d.check.issues.filter((x) => x.index === idx);
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{loanTitle(l)}</h1>
        {!view && (
          <button type="button" className="link" onClick={() => push('loan-edit', { id })}>
            {t('edit')}
          </button>
        )}
      </header>

      {/* The truth check */}
      <section className={`card stack-sm${worse ? ' loan-alarm' : ''}`} aria-labelledby="ln-truth">
        <h2 id="ln-truth" className="k-title">{t('ln_truth')}</h2>
        <div className="tiles">
          <div className="tile">
            <span className="tile-label">{t('ln_real')}</span>
            <span className={`tile-value${worse ? ' is-warn-text' : ''}`}>{pctText(tr.realYearlyPct)}</span>
          </div>
          <div className="tile">
            <span className="tile-label">{t('ln_advertised')}</span>
            <span className="tile-value">{pctText(tr.advertisedYearlyPct)}</span>
          </div>
        </div>
        <Line label={t('ln_got')} value={m(l.receivedMinor)} />
        <Line label={t('ln_pay_back')} value={m(tr.totalPaidMinor)} strong />
        <Line label={t('ln_times')} value={`×${String(tr.ratio).replace('.', ',')}`} warn={tr.ratio >= 1.5} />
        <Line label={t('ln_overpay')} value={m(tr.overpaidMinor)} />
        {tr.effectivePct !== null && <Line label={t('ln_effective')} value={pctText(tr.effectivePct)} />}
        {tr.fairTotalMinor !== null && tr.extraMinor !== null && (
          <p className={`small${tr.extraMinor > 0 ? ' is-warn-text' : ' muted'}`}>
            {tr.extraMinor > 0 ? t('ln_fair_extra', { pct: pctText(tr.advertisedYearlyPct), fair: m(tr.fairTotalMinor), extra: m(tr.extraMinor) }) : t('ln_fair_ok', { pct: pctText(tr.advertisedYearlyPct) })}
          </p>
        )}
        {tr.breakdown && tr.extraMinor !== null && tr.extraMinor > 0 && (
          <div className="stack-xs">
            <span className="muted tiny">{t('ln_where')}</span>
            {tr.breakdown.feesMinor > 0 && <Line label={t('ln_b_fees')} value={m(tr.breakdown.feesMinor)} />}
            {tr.breakdown.insuranceMinor > 0 && <Line label={t('ln_b_insurance')} value={m(tr.breakdown.insuranceMinor)} />}
            {tr.breakdown.interestBeyondMinor > 0 && <Line label={t('ln_b_interest')} value={m(tr.breakdown.interestBeyondMinor)} warn />}
          </div>
        )}
        <p className="muted tiny">{t(`ln_src_${tr.source}` as TKey)}</p>
        {tr.source === 'claimed' && !view && (
          <div className="notice">
            <span>{t('ln_need_contract')}</span>
            <Button small onClick={() => push('loan-edit', { id })}>
              {t('ln_enter')}
            </Button>
          </div>
        )}
      </section>

      {tr.tricks.length > 0 && (
        <Section title={t('ln_tricks')}>
          <div className="stack-sm">
            {tr.tricks.map((k: Trick) => (
              <div key={k} className="card stack-xs trick">
                <strong className="small">
                  <Icon name="alert" size={14} /> {t(`tr_${k}` as TKey)}
                </strong>
                <span className="small">{t(`tr_${k}_d` as TKey, { pct: pctText(tr.advertisedYearlyPct) })}</span>
                {tr.matched?.trick === k && <span className="muted tiny">{t('ln_matched', { amount: m(tr.matched.monthlyMinor) })}</span>}
              </div>
            ))}
          </div>
        </Section>
      )}

      {/* Where it stands */}
      <Section title={t('ln_status')}>
        <div className="card stack-sm">
          <Progress pct={(paidRegular / l.termMonths) * 100} label={t('ln_paid_n', { n: paidRegular, total: l.termMonths })} />
          <span className="small">{t('ln_paid_n', { n: paidRegular, total: l.termMonths })}</span>
          {d.done ? (
            <Done>{t('ln_done')}</Done>
          ) : (
            <>
              <Line label={t('ln_left_by_contract')} value={m(d.contractLeftMinor)} />
              <Line label={t('ln_real_owed')} value={m(d.realBalanceMinor)} />
              {d.next && (
                <p className={`small${d.next.overdue ? ' is-warn-text' : ''}`}>
                  {t(d.next.overdue ? 'ln_overdue' : 'ln_next', { date: dayKeyText(d.next.due, lang), amount: m(d.next.amountMinor) })} · №{d.next.n}
                </p>
              )}
              {d.fairPaidOff && <div className="notice">{t('ln_fair_paid_off')}</div>}
              {!view && d.next && (
                <div className="row-actions">
                  <Button small icon="check" busy={busy} onClick={() => run(async () => { await post(`/loans/${id}/payments`, {}); await load(); }, t('ln_paid_saved', { amount: m(d.next!.amountMinor) }))}>
                    {t('ln_paid_btn', { amount: m(d.next.amountMinor) })}
                  </Button>
                  <Button small kind="secondary" onClick={() => push('loan-pay', { id })}>
                    {t('ln_record_other')}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </Section>

      {d.check.issues.length > 0 && (
        <Section title={t('ln_issues')}>
          <div className="card stack-xs">
            {d.check.issues.map((i, k) => (
              <span key={k} className="small is-warn-text">
                • {issueText(t, i, m)}
              </span>
            ))}
            <span className="muted tiny">{t('ln_issues_h')}</span>
          </div>
        </Section>
      )}

      <Section title={t('ln_payments')}>
        {d.payments.length === 0 ? (
          <p className="muted small">{t('ln_no_payments')}</p>
        ) : (
          <div className="list">
            {d.payments.map((p: LoanPayment, idx) => (
              <div key={p.id} className="row">
                <span className="row-main">
                  <span className="row-title">
                    {dayKeyText(p.paidOn, lang)} {p.early ? `· ${t('ln_early')}` : ''}
                  </span>
                  <span className="row-sub">
                    {[p.principalMinor !== null && `${t('ln_principal')} ${m(p.principalMinor)}`, p.interestMinor !== null && `${t('ln_interest')} ${m(p.interestMinor)}`, p.feesMinor ? `${t('ln_fees')} ${m(p.feesMinor)}` : null, p.penaltyMinor ? `${t('ln_penalty')} ${m(p.penaltyMinor)}` : null].filter(Boolean).join(' · ')}
                  </span>
                  {issuesFor(idx).length > 0 && <span className="row-sub is-warn-text">⚠ {t('ln_row_issue')}</span>}
                </span>
                <span className="row-right loan-pay-right">
                  <span className="num">{m(p.amountMinor)}</span>
                  {!view && (
                    <button
                      type="button"
                      className="link small"
                      aria-label={t('delete')}
                      onClick={async () => {
                        if (!(await confirm({ text: t('ln_del_payment'), danger: true, confirm: t('delete') }))) return;
                        run(async () => { await del(`/loans/${id}/payments/${p.id}`); await load(); }, t('deleted'));
                      }}
                    >
                      <Icon name="trash" size={14} />
                    </button>
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
      </Section>

      {d.early && (
        <Section title={t('ln_early_title')}>
          <div className="card stack-xs">
            <span className="small">{t('ln_early_intro', { amount: m(Math.round(d.realBalanceMinor * 0.2)) })}</span>
            {Number.isFinite(d.early.shorter.months) && <Line label={t('ln_early_shorter', { n: d.early.shorter.months })} value={`−${m(d.early.shorter.savedMinor)}`} />}
            <Line label={t('ln_early_smaller', { amount: m(d.early.smaller.paymentMinor) })} value={`−${m(d.early.smaller.savedMinor)}`} />
            <span className="muted tiny">{t('ln_early_h')}</span>
          </div>
        </Section>
      )}

      {d.fair && (
        <details className="card">
          <summary className="small">{t('ln_fair_table', { pct: pctText(tr.advertisedYearlyPct) })}</summary>
          <div className="table-scroll">
          <table className="mini-table">
            <thead>
              <tr>
                <th>№</th>
                <th>{t('ln_payment')}</th>
                <th>{t('ln_interest')}</th>
                <th>{t('ln_left')}</th>
              </tr>
            </thead>
            <tbody>
              {d.fair.map((r) => (
                <tr key={r.n} className={tr.monthlyPayments[r.n - 1] > r.amountMinor * 1.015 ? 'is-warn-row' : undefined}>
                  <td>{r.n}</td>
                  <td className="num">{m(r.amountMinor)}</td>
                  <td className="num">{m(r.interestMinor)}</td>
                  <td className="num">{m(r.balanceMinor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
          <p className="muted tiny">{t('ln_fair_table_h')}</p>
        </details>
      )}

      <div className="stack-sm">
        <Button kind="secondary" icon="send" full onClick={() => push('loan-letter', { id })}>
          {t('ln_letter')}
        </Button>
        {!view && (
          <>
            <Button kind="ghost" icon="list" full onClick={() => push('loan-schedule', { id })}>
              {t('ln_schedule')}
            </Button>
            <Button kind="ghost" full onClick={() => run(async () => { await patch(`/loans/${id}`, { closed: !l.closedAt }); await load(); }, l.closedAt ? t('ln_reopened') : t('ln_closed'))}>
              {l.closedAt ? t('ln_reopen') : t('ln_close')}
            </Button>
            <Button
              kind="danger"
              icon="trash"
              full
              onClick={async () => {
                if (!(await confirm({ text: t('ln_delete_q'), danger: true, confirm: t('delete') }))) return;
                if (await run(() => del(`/loans/${id}`), t('deleted'))) pop();
              }}
            >
              {t('delete')}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}

// ───────────────────────────── Record a payment ─────────────────────────────

export function LoanPay({ id }: { id: number }) {
  const { t, data: app, pop } = useApp();
  const { data: d } = useLoad<LoanDetail>(`/loans/${id}`);
  const { busy, run } = useRun();
  const [paidOn, setPaidOn] = useState(dayKey(new Date()));
  const [amount, setAmount] = useState('');
  const [principal, setPrincipal] = useState('');
  const [interest, setInterest] = useState('');
  const [fees, setFees] = useState('');
  const [penalty, setPenalty] = useState('');
  const [early, setEarly] = useState(false);
  const [accountId, setAccountId] = useState<number>(0);
  const [record, setRecord] = useState(true);
  useEffect(() => {
    if (!d) return;
    if (d.next) setAmount(minorToInput(d.next.amountMinor));
    setAccountId(d.loan.accountId ?? 0);
  }, [d]);
  if (!d) return <Spinner />;
  const accounts = (app?.accounts ?? []).filter((a) => !a.archived);
  const amt = (s: string) => (s.trim() ? parseAmountInput(s) : null);
  const total = parseAmountInput(amount);
  const save = async () => {
    if (!total) return;
    const body = { paidOn, amountMinor: total, principalMinor: amt(principal), interestMinor: amt(interest), feesMinor: amt(fees), penaltyMinor: amt(penalty), early, accountId: accountId || null, record: Boolean(accountId) && record };
    if (await run(() => post(`/loans/${id}/payments`, body))) pop();
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('ln_record')}</h1>
      <p className="muted small">{t('ln_record_h')}</p>
      <Field label={t('date')}>{(fid) => <input id={fid} type="date" className="input" value={paidOn} max={dayKey(new Date())} onChange={(e) => setPaidOn(e.target.value)} />}</Field>
      <Field label={t('ln_paid_total')}>{(fid) => <AmountField id={fid} value={amount} onChange={setAmount} />}</Field>
      <Toggle label={t('ln_early_pay')} hint={t('ln_early_pay_h')} checked={early} onChange={setEarly} />
      <Section title={t('ln_split')}>
        <div className="card stack">
          <p className="muted small">{t('ln_split_h')}</p>
          <Field label={t('ln_principal')}>{(fid) => <AmountField id={fid} value={principal} onChange={setPrincipal} />}</Field>
          <Field label={t('ln_interest')}>{(fid) => <AmountField id={fid} value={interest} onChange={setInterest} />}</Field>
          <Field label={t('ln_fees')}>{(fid) => <AmountField id={fid} value={fees} onChange={setFees} />}</Field>
          <Field label={t('ln_penalty')}>{(fid) => <AmountField id={fid} value={penalty} onChange={setPenalty} />}</Field>
        </div>
      </Section>
      <Field label={`${t('ln_pay_from')} (${t('optional')})`}>
        {(fid) => <Select id={fid} value={accountId} onChange={(v) => setAccountId(Number(v))} options={[{ value: 0, label: '—' }, ...accounts.map((a) => ({ value: a.id, label: `${a.name} · ${a.currency}` }))]} />}
      </Field>
      {accountId > 0 && <Toggle label={t('ln_record_expense')} checked={record} onChange={setRecord} />}
      <MainAction text={t('save')} onClick={save} busy={busy} disabled={!total} />
    </div>
  );
}

// ───────────────────────────── The bank's schedule ─────────────────────────────

/**
 * Pasted from the bank's app or PDF: one line per payment. Columns split by tabs, ";" or 2+ spaces; within a column
 * spaces are thousands separators. Dates and row numbers are skipped. Columns: payment, [loan part], [interest].
 */
export function parseSchedule(text: string) {
  const rows: { amountMinor: number; principalMinor: number | null; interestMinor: number | null }[] = [];
  for (const line of text.split(/\r?\n/)) {
    const cols = line
      .split(/\t|;|\|| {2,}/)
      .map((c) => c.trim())
      .filter(Boolean)
      .filter((c) => !/^\d{1,2}[./-]\d{1,2}[./-]\d{2,4}$/.test(c) && !/^\d{4}-\d{2}-\d{2}$/.test(c));
    const nums = cols.map((c) => parseAmountInput(c.replace(/\s/g, ''))).filter((x): x is number => x !== null && x > 0);
    if (!nums.length) continue;
    // A first small whole number followed by money is the row number.
    if (nums.length >= 2 && nums[0] <= 48000 && nums[0] % 100 === 0 && nums[0] / 100 === rows.length + 1) nums.shift();
    rows.push({ amountMinor: nums[0], principalMinor: nums[1] ?? null, interestMinor: nums[2] ?? null });
  }
  return rows;
}

export function LoanSchedule({ id }: { id: number }) {
  const { t, pop, toast, confirm } = useApp();
  const money = useMoney();
  const { data: d } = useLoad<LoanDetail>(`/loans/${id}`);
  const { busy, run } = useRun();
  const [text, setText] = useState('');
  useEffect(() => {
    if (d?.loan.schedule?.length) setText(d.loan.schedule.map((r) => [r.amountMinor, r.principalMinor, r.interestMinor].filter((x) => x !== null && x !== undefined).map((x) => minorToInput(x as number)).join('\t')).join('\n'));
  }, [d]);
  if (!d) return <Spinner />;
  const rows = parseSchedule(text);
  const save = async (clear = false) => {
    if (!clear && rows.length === 0) return toast(t('err_invalid'), { error: true });
    if (!clear && rows.length !== d.loan.termMonths && !(await confirm({ text: t('ln_schedule_mismatch', { n: rows.length, term: d.loan.termMonths }), confirm: t('save') }))) return;
    if (await run(() => patch(`/loans/${id}`, { schedule: clear ? null : rows }))) pop();
  };
  const cur = d.loan.currency;
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('ln_schedule')}</h1>
      <p className="muted small">{t('ln_schedule_h')}</p>
      <Field label={t('ln_schedule_paste')}>
        {(fid) => <textarea id={fid} className="input textarea" rows={10} value={text} placeholder={'1\t2 750 000\t2 400 000\t350 000\n2\t2 750 000\t2 442 000\t308 000'} onChange={(e) => setText(e.target.value)} />}
      </Field>
      <p className={`small${rows.length && rows.length !== d.loan.termMonths ? ' is-warn-text' : ' muted'}`}>
        {t('ln_schedule_rows', { n: rows.length, term: d.loan.termMonths })}
        {rows[0] ? ` · №1: ${money(rows[0].amountMinor, cur)}` : ''}
      </p>
      {d.loan.schedule?.length ? (
        <Button kind="ghost" full onClick={() => save(true)}>
          {t('ln_schedule_clear')}
        </Button>
      ) : null}
      <MainAction text={t('save')} onClick={() => save(false)} busy={busy} disabled={!rows.length} />
    </div>
  );
}

// ───────────────────────────── A letter to the bank ─────────────────────────────

export function LoanLetter({ id }: { id: number }) {
  const { t, lang, fail, toast } = useApp();
  const [l, setL] = useState<'uz' | 'ru' | 'en'>(lang === 'en' ? 'uz' : lang);
  const [text, setText] = useState<string | null>(null);
  useEffect(() => {
    setText(null);
    get<{ text: string }>(`/loans/${id}/letter?lang=${l}`)
      .then((r) => setText(r.text))
      .catch(fail);
  }, [id, l, fail]);
  const copy = async () => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      toast(t('ln_copied'));
    } catch {
      toast(t('ln_copy_manual'));
    }
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('ln_letter')}</h1>
      <p className="muted small">{t('ln_letter_h')}</p>
      <Segmented label={t('language')} value={l} onChange={setL} options={[{ value: 'uz', label: "O'zbek" }, { value: 'ru', label: 'Русский' }, { value: 'en', label: 'English' }]} />
      {text === null ? <Spinner /> : <textarea className="input textarea letter" rows={18} readOnly value={text} aria-label={t('ln_letter')} />}
      <p className="muted tiny">{t('ln_letter_law')}</p>
      <MainAction text={t('ln_copy')} onClick={copy} disabled={!text} />
    </div>
  );
}
