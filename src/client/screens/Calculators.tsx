'use client';

import { useState } from 'react';
import { post } from '../api';
import type { TKey } from '../i18n';
import { useApp } from '../store';
import { AmountField, Button, Field, Segmented, useMoney } from '../ui';
import { HelpButton } from './Learn';
import { monthText } from './Widgets';
import { depositGrowth, inflationValue, loanCost, monthsToSave } from '@/lib/learn/calc';
import { parseAmountInput } from '@/lib/money';
import { addDays, dayKey } from '@/lib/dates';

/** Stage I calculators: the true cost of a loan or nasiya, deposits, inflation, how long to save. */

export const pct = (s: string) => {
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) && n >= 0 && n <= 1000 ? n : null;
};
export const PctInput = ({ id, value, onChange }: { id: string; value: string; onChange: (v: string) => void }) => (
  <input id={id} className="input" inputMode="decimal" value={value} placeholder="0" onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, '').slice(0, 6))} />
);
export const IntInput = ({ id, value, onChange, max = 3 }: { id: string; value: string; onChange: (v: string) => void; max?: number }) => (
  <input id={id} className="input" inputMode="numeric" value={value} placeholder="0" onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, max))} />
);

export function Line({ label, value, strong, warn }: { label: string; value: string; strong?: boolean; warn?: boolean }) {
  return (
    <div className="row-line">
      <span className={strong ? '' : 'muted small'}>{label}</span>
      <span className={`${strong ? 'tile-value' : 'num'}${warn ? ' is-warn-text' : ''}`}>{value}</span>
    </div>
  );
}

export function CalcScreen({ kind }: { kind: 'loan' | 'deposit' | 'inflation' | 'save' }) {
  const { t } = useApp();
  return (
    <div className="page page-form">
      <header className="page-head">
        <h1 className="page-title">{t(`calc_${kind}` as TKey)}</h1>
        <HelpButton screen="calc" />
      </header>
      <p className="muted small">{t(`calc_${kind}_d` as TKey)}</p>
      {kind === 'loan' ? <LoanCalc /> : kind === 'deposit' ? <DepositCalc /> : kind === 'inflation' ? <InflationCalc /> : <SaveCalc />}
      <p className="muted tiny center-pad">{t('calc_disclaimer')}</p>
    </div>
  );
}

function LoanCalc() {
  const { t, me } = useApp();
  const money = useMoney(true);
  const cur = me?.mainCurrency ?? 'UZS';
  const [price, setPrice] = useState('');
  const [down, setDown] = useState('');
  const [monthly, setMonthly] = useState('');
  const [months, setMonths] = useState('12');
  const [fees, setFees] = useState('');
  const p = parseAmountInput(price) ?? 0;
  const m = parseAmountInput(monthly) ?? 0;
  const n = Number(months) || 0;
  const r = p > 0 && m > 0 && n > 0 ? loanCost({ priceMinor: p, downMinor: parseAmountInput(down) ?? 0, monthlyMinor: m, months: n, feesMinor: parseAmountInput(fees) ?? 0 }) : null;
  return (
    <>
      <Field label={`${t('calc_price')} (${cur})`} hint={t('calc_price_hint')}>{(id) => <AmountField id={id} value={price} onChange={setPrice} />}</Field>
      <Field label={`${t('calc_down')} (${t('optional')})`}>{(id) => <AmountField id={id} value={down} onChange={setDown} />}</Field>
      <div className="grid-2">
        <Field label={t('calc_monthly')}>{(id) => <AmountField id={id} value={monthly} onChange={setMonthly} />}</Field>
        <Field label={t('calc_months')}>{(id) => <IntInput id={id} value={months} onChange={setMonths} />}</Field>
      </div>
      <Field label={`${t('calc_fees')} (${t('optional')})`}>{(id) => <AmountField id={id} value={fees} onChange={setFees} />}</Field>
      {r && (
        <div className="card stack-sm">
          <Line label={t('calc_total')} value={money(r.totalMinor, cur)} strong />
          <Line label={t('calc_extra')} value={`${money(r.extraMinor, cur)} (${r.extraPct}%)`} warn={r.extraMinor > 0} />
          {r.yearlyRatePct !== null && <Line label={t('calc_yearly')} value={`${r.yearlyRatePct}%`} warn={r.yearlyRatePct > 0} />}
          {r.effectivePct !== null && <Line label={t('calc_effective')} value={`${r.effectivePct}%`} />}
          <span className="muted tiny">{r.extraMinor > 0 ? t('calc_loan_explain', { extra: money(r.extraMinor, cur), months: n }) : t('calc_loan_free')}</span>
        </div>
      )}
    </>
  );
}

function DepositCalc() {
  const { t, me } = useApp();
  const money = useMoney(true);
  const cur = me?.mainCurrency ?? 'UZS';
  const [amount, setAmount] = useState('');
  const [rate, setRate] = useState('');
  const [years, setYears] = useState('3');
  const [add, setAdd] = useState('');
  const a = parseAmountInput(amount) ?? 0;
  const rr = pct(rate);
  const r = (a > 0 || (parseAmountInput(add) ?? 0) > 0) && rr !== null ? depositGrowth({ startMinor: a, ratePct: rr, years: Number(years), monthlyAddMinor: parseAmountInput(add) ?? 0 }) : null;
  return (
    <>
      <Field label={`${t('calc_amount')} (${cur})`}>{(id) => <AmountField id={id} value={amount} onChange={setAmount} />}</Field>
      <Field label={t('calc_rate')} hint={t('calc_rate_hint')}>{(id) => <PctInput id={id} value={rate} onChange={setRate} />}</Field>
      <Field label={t('calc_years')}>{() => <Segmented label={t('calc_years')} value={years} onChange={setYears} options={['1', '3', '5', '10'].map((y) => ({ value: y, label: y }))} />}</Field>
      <Field label={`${t('calc_add')} (${t('optional')})`}>{(id) => <AmountField id={id} value={add} onChange={setAdd} />}</Field>
      {r && (
        <div className="card stack-sm">
          <Line label={t('calc_final')} value={money(r.finalMinor, cur)} strong />
          <Line label={t('calc_put_in')} value={money(r.putInMinor, cur)} />
          <Line label={t('calc_interest')} value={`+${money(r.interestMinor, cur)}`} />
          {r.byYear.map((v, i) => (
            <Line key={i} label={t('calc_after_year', { n: i + 1 })} value={money(v, cur)} />
          ))}
          <span className="muted tiny">{t('calc_deposit_explain')}</span>
        </div>
      )}
    </>
  );
}

function InflationCalc() {
  const { t, me } = useApp();
  const money = useMoney(true);
  const cur = me?.mainCurrency ?? 'UZS';
  const [amount, setAmount] = useState('');
  const [rate, setRate] = useState('');
  const [years, setYears] = useState('1');
  const a = parseAmountInput(amount) ?? 0;
  const rr = pct(rate);
  const r = a > 0 && rr !== null ? inflationValue({ amountMinor: a, ratePct: rr, years: Number(years) }) : null;
  return (
    <>
      <Field label={`${t('calc_amount')} (${cur})`}>{(id) => <AmountField id={id} value={amount} onChange={setAmount} />}</Field>
      <Field label={t('calc_infl')} hint={t('calc_infl_hint')}>{(id) => <PctInput id={id} value={rate} onChange={setRate} />}</Field>
      <Field label={t('calc_years')}>{() => <Segmented label={t('calc_years')} value={years} onChange={setYears} options={['1', '3', '5', '10'].map((y) => ({ value: y, label: y }))} />}</Field>
      {r && (
        <div className="card stack-sm">
          <Line label={t('calc_real')} value={money(r.realMinor, cur)} strong />
          <Line label={t('calc_lost')} value={`${money(r.lostMinor, cur)} (${r.lostPct}%)`} warn />
          <Line label={t('calc_need')} value={money(r.priceNeededMinor, cur)} />
          <span className="muted tiny">{t('calc_infl_explain', { amount: money(a, cur), years })}</span>
        </div>
      )}
    </>
  );
}

function SaveCalc() {
  const { t, me, toast, fail, bump, lang } = useApp();
  const money = useMoney(true);
  const cur = me?.mainCurrency ?? 'UZS';
  const [target, setTarget] = useState('');
  const [have, setHave] = useState('');
  const [monthly, setMonthly] = useState('');
  const [rate, setRate] = useState('');
  const [busy, setBusy] = useState(false);
  const tg = parseAmountInput(target) ?? 0;
  const m = tg > 0 ? monthsToSave({ targetMinor: tg, haveMinor: parseAmountInput(have) ?? 0, monthlyMinor: parseAmountInput(monthly) ?? 0, ratePct: pct(rate) ?? 0 }) : undefined;
  const date = m ? dayKey(addDays(new Date(), Math.round(m * 30.44))) : null;
  const makeGoal = async () => {
    if (!tg || busy) return;
    setBusy(true);
    try {
      await post('/goals', { name: t('calc_goal_name'), targetMinor: tg, currency: cur, deadline: date });
      bump();
      toast(t('calc_goal_done'));
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Field label={`${t('calc_target')} (${cur})`}>{(id) => <AmountField id={id} value={target} onChange={setTarget} />}</Field>
      <Field label={`${t('calc_have')} (${t('optional')})`}>{(id) => <AmountField id={id} value={have} onChange={setHave} />}</Field>
      <Field label={t('calc_monthly_save')}>{(id) => <AmountField id={id} value={monthly} onChange={setMonthly} />}</Field>
      <Field label={`${t('calc_rate')} (${t('optional')})`}>{(id) => <PctInput id={id} value={rate} onChange={setRate} />}</Field>
      {m !== undefined && (
        <div className="card stack-sm">
          {m === null ? (
            <span className="small is-warn-text">{t('calc_never')}</span>
          ) : (
            <>
              <Line label={t('calc_months_needed')} value={t('dp_months', { n: m })} strong />
              {date && <Line label={t('calc_by')} value={monthText(date.slice(0, 7), lang)} />}
              <Button icon="flag" onClick={makeGoal} busy={busy}>
                {t('calc_make_goal')}
              </Button>
            </>
          )}
          <span className="muted tiny">{t('calc_save_explain', { amount: money(tg, cur) })}</span>
        </div>
      )}
    </>
  );
}
