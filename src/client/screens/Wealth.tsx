'use client';

import { useEffect, useState } from 'react';
import { api, del, get, patch, post } from '../api';
import { dayKeyText } from '../format';
import { Icon } from '../icons';
import type { TKey } from '../i18n';
import { useApp } from '../store';
import { useFeature } from './Features';
import type { Deposit, Gold, GoldItem, Inflation, NetWorth, Valuable } from '../toolTypes';
import { AmountField, Button, Done, Empty, Field, MainAction, Progress, Row, Section, Segmented, Select, Spinner, TextInput, Toggle, useMoney } from '../ui';
import { IntInput, Line, PctInput, pct } from './Calculators';
import { useLoad, useRun } from './Tools';
import { monthText } from './Widgets';
import { CURRENCIES, minorToInput, parseAmountInput, type Currency } from '@/lib/money';
import { dayKey } from '@/lib/dates';

/** Stage K: everything you own and owe — accounts, deposits, gold, property — and what inflation does to it. */

const FINENESS = [999, 958, 916, 875, 750, 585, 583, 500, 375] as const;
const pctText = (x: number | null) => (x === null ? '—' : `${x > 0 ? '+' : ''}${String(x).replace('.', ',')}%`);

// ───────────────────────────── Net worth ─────────────────────────────

export function WealthScreen() {
  const { t, me, push, lang } = useApp();
  const feat = useFeature();
  const money = useMoney();
  const { data } = useLoad<{ now: NetWorth; months: { month: string; netMinor: number }[] }>('/networth');
  const vals = useLoad<{ valuables: Valuable[] }>('/valuables');
  if (!data || !me) return <Spinner />;
  const cur = me.mainCurrency;
  const n = data.now;
  const p = n.parts;
  const max = Math.max(1, ...data.months.map((x) => Math.abs(x.netMinor)), Math.abs(n.netMinor));
  return (
    <div className="page">
      <h1 className="page-title">{t('nw_title')}</h1>
      <section className="card stack-sm" aria-labelledby="nw-now">
        <h2 id="nw-now" className="k-title">{t('nw_now')}</h2>
        <p className={`safe-amount${n.netMinor < 0 ? ' is-warn-text' : ''}`}>{money(n.netMinor, cur)}</p>
        <div className="tiles">
          <div className="tile">
            <span className="tile-label">{t('nw_have')}</span>
            <span className="tile-value is-income">{money(n.assetsMinor, cur)}</span>
          </div>
          <div className="tile">
            <span className="tile-label">{t('nw_owe')}</span>
            <span className="tile-value">{money(n.debtsMinor, cur)}</span>
          </div>
        </div>
        <span className="muted tiny">{t('nw_hint')}</span>
      </section>

      <Section title={t('nw_have')}>
        <div className="list">
          <Row icon="wallet" title={t('nw_accounts')} right={money(p.accounts, cur)} />
          <Row icon="bank" title={t('dep_title')} right={<>{money(p.deposits, cur)} ›</>} onClick={() => push('deposits')} />
          <Row icon="coins" title={t('gold_title')} right={<>{money(p.gold, cur)} ›</>} onClick={() => push('gold')} />
          <Row icon="home" title={t('val_title')} right={money(p.valuables, cur)} />
          {p.owedToMe > 0 && <Row icon="handshake" title={t('nw_owed_to_me')} right={money(p.owedToMe, cur)} />}
        </div>
      </Section>

      <Section title={t('val_title')} action={<button type="button" className="link" onClick={() => push('valuable')}>+ {t('add')}</button>}>
        {!vals.data ? (
          <Spinner />
        ) : vals.data.valuables.length === 0 ? (
          <p className="muted small">{t('val_empty')}</p>
        ) : (
          <div className="list">
            {vals.data.valuables.map((v) => (
              <Row key={v.id} icon={v.kind === 'car' ? 'car' : v.kind === 'property' ? 'home' : 'tag'} title={v.name} sub={t('val_updated', { date: dayKeyText(dayKey(new Date(v.updatedAt)), lang) })} right={<>{money(v.valueMinor, v.currency)} ›</>} onClick={() => push('valuable', { id: v.id })} />
            ))}
          </div>
        )}
      </Section>

      <Section title={t('nw_owe')}>
        <div className="list">
          {feat('loans') !== 'off' && <Row icon="percent" title={t('ln_title')} right={<>{money(p.loans, cur)} ›</>} onClick={() => push('loans')} />}
          <Row icon="handshake" title={t('nw_i_owe')} right={money(p.iOwe, cur)} />
          {p.overdrawn > 0 && <Row icon="card" title={t('nw_overdrawn')} right={money(p.overdrawn, cur)} />}
        </div>
      </Section>

      {data.months.length > 0 && (
        <Section title={t('nw_history')}>
          <div className="card stack-xs">
            {[...data.months, { month: t('nw_today'), netMinor: n.netMinor }].map((x) => (
              <div key={x.month} className="nw-bar">
                <span className="tiny muted">{/^\d{4}-\d{2}$/.test(x.month) ? monthText(x.month, lang) : x.month}</span>
                <span className="nw-track">
                  <span className={`nw-fill${x.netMinor < 0 ? ' is-neg' : ''}`} style={{ width: `${(Math.abs(x.netMinor) / max) * 100}%` }} />
                </span>
                <span className="tiny num">{money(x.netMinor, cur)}</span>
              </div>
            ))}
          </div>
        </Section>
      )}

      <Button kind="secondary" icon="trend" full onClick={() => push('inflation')}>
        {t('inf_title')}
      </Button>
    </div>
  );
}

export function ValuableEdit({ id }: { id?: number }) {
  const { t, me, pop, confirm } = useApp();
  const { data } = useLoad<{ valuables: Valuable[] }>('/valuables');
  const item = data?.valuables.find((x) => x.id === id);
  const [kind, setKind] = useState<Valuable['kind']>('property');
  const [name, setName] = useState('');
  const [value, setValue] = useState('');
  const [currency, setCurrency] = useState<Currency>(me?.mainCurrency ?? 'UZS');
  const { busy, run } = useRun();
  useEffect(() => {
    if (!item) return;
    setKind(item.kind);
    setName(item.name);
    setValue(minorToInput(item.valueMinor));
    setCurrency(item.currency);
  }, [item]);
  if (id && !item) return <Spinner />;
  const v = parseAmountInput(value);
  const save = async () => {
    if (!v || !name.trim()) return;
    const body = { kind, name: name.trim(), valueMinor: v, currency };
    if (await run(() => (item ? patch(`/valuables/${item.id}`, body) : post('/valuables', body)))) pop();
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{item ? item.name : t('val_new')}</h1>
      <p className="muted small">{t('val_hint')}</p>
      <Field label={t('val_kind')}>{() => <Segmented label={t('val_kind')} value={kind} onChange={setKind} options={(['property', 'car', 'other'] as const).map((k) => ({ value: k, label: t(`val_${k}` as TKey) }))} />}</Field>
      <Field label={t('name')}>{(fid) => <TextInput id={fid} value={name} onChange={setName} maxLength={60} />}</Field>
      <Field label={t('val_value')} hint={t('val_value_h')}>{(fid) => <AmountField id={fid} value={value} onChange={setValue} />}</Field>
      <Field label={t('currency')}>{() => <Segmented label={t('currency')} value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />}</Field>
      {item && (
        <div className="stack-sm">
          <Button kind="ghost" full onClick={async () => { if (await run(() => patch(`/valuables/${item.id}`, { sold: true }), t('val_sold_done'))) pop(); }}>
            {t('val_sold')}
          </Button>
          <Button
            kind="danger"
            icon="trash"
            full
            onClick={async () => {
              if (!(await confirm({ text: `${t('delete')}?`, danger: true, confirm: t('delete') }))) return;
              if (await run(() => del(`/valuables/${item.id}`), t('deleted'))) pop();
            }}
          >
            {t('delete')}
          </Button>
        </div>
      )}
      <MainAction text={t('save')} onClick={save} busy={busy} disabled={!v || !name.trim()} />
    </div>
  );
}

// ───────────────────────────── Deposits ─────────────────────────────

export function DepositsScreen() {
  const { t, push, lang } = useApp();
  const money = useMoney();
  const { data } = useLoad<{ deposits: Deposit[] }>('/deposits');
  if (!data) return <Spinner />;
  const open = data.deposits.filter((d) => !d.deposit.closedAt);
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{t('dep_title')}</h1>
        <button type="button" className="link" onClick={() => push('deposit-edit')}>
          + {t('add')}
        </button>
      </header>
      <p className="muted small">{t('dep_intro')}</p>
      {open.length === 0 ? (
        <Empty icon="bank" text={t('dep_empty')} action={<Button small onClick={() => push('deposit-edit')}>{t('dep_new')}</Button>} />
      ) : (
        <div className="stack-sm">
          {open.map((d) => {
            const x = d.deposit;
            return (
              <button key={x.id} type="button" className="card card-btn stack-xs" onClick={() => push('deposit', { id: x.id })}>
                <div className="row-line">
                  <strong>{x.bank}</strong>
                  <span className="num">{money(d.balanceMinor, x.currency)}</span>
                </div>
                <span className="small muted">
                  {String(x.rateBp / 100).replace('.', ',')}% · {t('dep_ends', { date: dayKeyText(d.expected.maturity, lang) })}
                </span>
                {d.shortMinor > 0 ? <span className="small is-warn-text">⚠ {t('dep_short', { amount: money(d.shortMinor, x.currency) })}</span> : <span className="small muted">{t('dep_credited', { amount: money(d.creditedMinor, x.currency), due: money(d.expected.dueByNowMinor, x.currency) })}</span>}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function DepositScreen({ id }: { id: number }) {
  const { t, lang, push, pop, confirm, me } = useApp();
  const money = useMoney();
  const { data } = useLoad<{ deposits: Deposit[] }>('/deposits');
  const { busy, run } = useRun();
  const [kind, setKind] = useState<'interest' | 'topup' | 'withdrawal'>('interest');
  const [amount, setAmount] = useState('');
  const [onDate, setOnDate] = useState(dayKey(new Date()));
  const d = data?.deposits.find((x) => x.deposit.id === id);
  if (!data) return <Spinner />;
  if (!d) return <Empty icon="bank" text={t('err_not_found')} />;
  const x = d.deposit;
  const m = (v: number) => money(v, x.currency);
  const view = false; // the owner edition has no "See as"
  const add = async () => {
    const a = parseAmountInput(amount);
    if (!a) return;
    if (await run(() => post(`/deposits/${id}/credits`, { kind, amountMinor: a, onDate }))) setAmount('');
  };
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{x.bank}</h1>
        {!view && (
          <button type="button" className="link" onClick={() => push('deposit-edit', { id })}>
            {t('edit')}
          </button>
        )}
      </header>
      <section className="card stack-sm">
        <Line label={t('dep_amount')} value={m(x.amountMinor)} />
        <Line label={t('dep_rate_l')} value={`${String(x.rateBp / 100).replace('.', ',')}%`} />
        <Line label={t('dep_cap')} value={t(`dep_cap_${x.capitalization}` as TKey)} />
        <Line label={t('dep_ends_on')} value={`${dayKeyText(d.expected.maturity, lang)} · ${t('dep_days_left', { n: Math.max(0, d.daysLeft) })}`} />
        <Progress pct={(d.expected.monthsDone / x.termMonths) * 100} label={t('dep_months', { n: d.expected.monthsDone, total: x.termMonths })} />
        <Line label={t('dep_due_now')} value={m(d.expected.dueByNowMinor)} />
        <Line label={t('dep_got')} value={m(d.creditedMinor)} />
        {d.shortMinor > 0 ? <div className="notice is-warn">{t('dep_short_long', { amount: m(d.shortMinor) })}</div> : d.expected.monthsDone > 0 ? <Done>{t('dep_ok')}</Done> : null}
        <Line label={t('dep_total_interest')} value={m(d.expected.totalInterestMinor)} strong />
        <Line label={t('dep_final')} value={m(d.expected.finalMinor)} />
      </section>

      {!view && !x.closedAt && (
        <Section title={t('dep_add_credit')}>
          <div className="card stack">
            <Segmented label={t('dep_add_credit')} value={kind} onChange={setKind} options={(['interest', 'topup', 'withdrawal'] as const).map((k) => ({ value: k, label: t(`dep_c_${k}` as TKey) }))} />
            <Field label={t('amount')}>{(fid) => <AmountField id={fid} value={amount} onChange={setAmount} />}</Field>
            <Field label={t('date')}>{(fid) => <input id={fid} type="date" className="input" value={onDate} max={dayKey(new Date())} onChange={(e) => setOnDate(e.target.value)} />}</Field>
            {kind === 'interest' && x.recordIncome && x.accountId && <span className="muted tiny">{t('dep_income_note')}</span>}
            <Button onClick={add} busy={busy} disabled={!parseAmountInput(amount)}>
              {t('add')}
            </Button>
          </div>
        </Section>
      )}

      <Section title={t('dep_history')}>
        {d.credits.length === 0 ? (
          <p className="muted small">{t('dep_no_credits')}</p>
        ) : (
          <div className="list">
            {d.credits.map((c) => (
              <Row key={c.id} title={t(`dep_c_${c.kind}` as TKey)} sub={dayKeyText(c.onDate, lang)} right={`${c.kind === 'withdrawal' ? '−' : '+'}${m(c.amountMinor)}`} />
            ))}
          </div>
        )}
      </Section>

      {!view && (
        <div className="stack-sm">
          <Button kind="ghost" full onClick={() => run(() => patch(`/deposits/${id}`, { closed: !x.closedAt }), t('saved'))}>
            {x.closedAt ? t('dep_reopen') : t('dep_close')}
          </Button>
          <Button
            kind="danger"
            icon="trash"
            full
            onClick={async () => {
              if (!(await confirm({ text: `${t('delete')}?`, danger: true, confirm: t('delete') }))) return;
              if (await run(() => del(`/deposits/${id}`), t('deleted'))) pop();
            }}
          >
            {t('delete')}
          </Button>
        </div>
      )}
    </div>
  );
}

export function DepositEdit({ id }: { id?: number }) {
  const { t, me, data: app, pop, toast } = useApp();
  const { data } = useLoad<{ deposits: Deposit[] }>('/deposits');
  const item = data?.deposits.find((x) => x.deposit.id === id)?.deposit;
  const [bank, setBank] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>(me?.mainCurrency ?? 'UZS');
  const [rate, setRate] = useState('');
  const [term, setTerm] = useState('12');
  const [start, setStart] = useState(dayKey(new Date()));
  const [cap, setCap] = useState<'monthly' | 'end' | 'paid_out'>('monthly');
  const [accountId, setAccountId] = useState(0);
  const [recordIncome, setRecordIncome] = useState(false);
  const { busy, run } = useRun();
  useEffect(() => {
    if (!item) return;
    setBank(item.bank);
    setAmount(minorToInput(item.amountMinor));
    setCurrency(item.currency);
    setRate(String(item.rateBp / 100).replace('.', ','));
    setTerm(String(item.termMonths));
    setStart(item.startDate);
    setCap(item.capitalization);
    setAccountId(item.accountId ?? 0);
    setRecordIncome(item.recordIncome);
  }, [item]);
  if (id && !item) return <Spinner />;
  const a = parseAmountInput(amount);
  const r = pct(rate);
  const ok = bank.trim() && a && r !== null && Number(term) >= 1;
  const accounts = (app?.accounts ?? []).filter((x) => !x.archived);
  const save = async () => {
    if (!ok) return toast(t('err_invalid'), { error: true });
    const body = { bank: bank.trim(), amountMinor: a, currency, ratePct: r, termMonths: Number(term), startDate: start, capitalization: cap, accountId: accountId || null, recordIncome: Boolean(accountId) && recordIncome };
    if (await run(() => (item ? patch(`/deposits/${item.id}`, body) : post('/deposits', body)))) pop();
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{item ? item.bank : t('dep_new')}</h1>
      <Field label={t('dep_bank')}>{(fid) => <TextInput id={fid} value={bank} onChange={setBank} maxLength={60} />}</Field>
      <Field label={t('dep_amount')}>{(fid) => <AmountField id={fid} value={amount} onChange={setAmount} />}</Field>
      <Field label={t('currency')}>{() => <Segmented label={t('currency')} value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />}</Field>
      <Field label={t('dep_rate')}>{(fid) => <PctInput id={fid} value={rate} onChange={setRate} />}</Field>
      <Field label={t('dep_term')}>{(fid) => <IntInput id={fid} value={term} onChange={setTerm} />}</Field>
      <Field label={t('dep_start')}>{(fid) => <input id={fid} type="date" className="input" value={start} onChange={(e) => setStart(e.target.value)} />}</Field>
      <Field label={t('dep_cap')} hint={t(`dep_cap_${cap}_h` as TKey)}>
        {(fid) => <Select id={fid} value={cap} onChange={(v) => setCap(v)} options={(['monthly', 'end', 'paid_out'] as const).map((k) => ({ value: k, label: t(`dep_cap_${k}` as TKey) }))} />}
      </Field>
      <Field label={`${t('dep_account')} (${t('optional')})`} hint={t('dep_account_h')}>
        {(fid) => <Select id={fid} value={accountId} onChange={(v) => setAccountId(Number(v))} options={[{ value: 0, label: '—' }, ...accounts.map((x) => ({ value: x.id, label: `${x.name} · ${x.currency}` }))]} />}
      </Field>
      {accountId > 0 && <Toggle label={t('dep_record_income')} hint={t('dep_record_income_h')} checked={recordIncome} onChange={setRecordIncome} />}
      <MainAction text={t('save')} onClick={save} busy={busy} disabled={!ok} />
    </div>
  );
}

// ───────────────────────────── Gold ─────────────────────────────

export function GoldScreen() {
  const { t, push, lang, me } = useApp();
  const money = useMoney();
  const { data } = useLoad<{ gold: Gold }>('/gold');
  if (!data || !me) return <Spinner />;
  const g = data.gold;
  const cur = me.mainCurrency;
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{t('gold_title')}</h1>
        <button type="button" className="link" onClick={() => push('gold-edit')}>
          + {t('add')}
        </button>
      </header>
      <section className="card stack-sm">
        <span className="tile-label">{t('gold_value')}</span>
        <p className="safe-amount">{money(g.totalMinor, cur)}</p>
        <span className="small muted">{t('gold_pure', { g: String(g.pureGrams).replace('.', ',') })}</span>
        <span className="muted tiny">{t('gold_value_h')}</span>
      </section>
      {g.items.length === 0 ? (
        <Empty icon="coins" text={t('gold_empty')} action={<Button small onClick={() => push('gold-edit')}>{t('gold_new')}</Button>} />
      ) : (
        <div className="list">
          {g.items.map((it: GoldItem) => (
            <Row
              key={it.id}
              icon="coins"
              title={it.name || t(`gold_k_${it.kind}` as TKey)}
              sub={`${String(it.grams).replace('.', ',')} g · ${it.fineness}${it.estimate ? ` · ${t('gold_estimate')}` : ''}${it.gainMinor !== null ? ` · ${t('gold_vs_paid')} ${it.gainMinor >= 0 ? '+' : '−'}${money(Math.abs(it.gainMinor), cur)}` : ''}`}
              right={<>{money(it.valueMinor, cur)} ›</>}
              onClick={() => push('gold-edit', { id: it.id })}
            />
          ))}
        </div>
      )}
      <Section title={t('gold_prices')}>
        {g.prices ? (
          <div className="card stack-xs">
            <span className="muted tiny">{t('gold_prices_day', { date: dayKeyText(g.prices.day, lang) })}</span>
            <table className="table mini-table">
              <thead>
                <tr>
                  <th>{t('gold_weight')}</th>
                  <th>{t('gold_sale')}</th>
                  <th>{t('gold_buyback')}</th>
                </tr>
              </thead>
              <tbody>
                {g.prices.bars.map((b) => (
                  <tr key={b.grams}>
                    <td>{b.grams} g</td>
                    <td className="num">{money(b.saleMinor, cur)}</td>
                    <td className="num">{money(b.buybackMinor, cur)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <span className="muted tiny">{t('gold_gap_h')}</span>
          </div>
        ) : (
          <p className="muted small">{t('gold_no_prices')}</p>
        )}
      </Section>
    </div>
  );
}

export function GoldEdit({ id }: { id?: number }) {
  const { t, pop, confirm } = useApp();
  const { data } = useLoad<{ gold: Gold }>('/gold');
  const item = data?.gold.items.find((x) => x.id === id);
  const [kind, setKind] = useState<GoldItem['kind']>('bar');
  const [name, setName] = useState('');
  const [grams, setGrams] = useState('');
  const [fineness, setFineness] = useState<number>(999);
  const [paid, setPaid] = useState('');
  const [bought, setBought] = useState('');
  const { busy, run } = useRun();
  useEffect(() => {
    if (!item) return;
    setKind(item.kind);
    setName(item.name ?? '');
    setGrams(String(Number(item.grams)).replace('.', ','));
    setFineness(item.fineness);
    setPaid(item.paidMinor ? minorToInput(item.paidMinor) : '');
    setBought(item.boughtOn ?? '');
  }, [item]);
  if (id && !item) return <Spinner />;
  const g = Number(grams.replace(',', '.'));
  const ok = Number.isFinite(g) && g > 0;
  const save = async () => {
    if (!ok) return;
    const body = { kind, name: name.trim() || null, grams: g, fineness: kind === 'bar' ? 999 : fineness, paidMinor: paid.trim() ? parseAmountInput(paid) : null, boughtOn: bought || null };
    if (await run(() => (item ? patch(`/gold/${item.id}`, body) : post('/gold', body)))) pop();
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{item ? item.name || t(`gold_k_${item.kind}` as TKey) : t('gold_new')}</h1>
      <Field label={t('gold_kind')}>{() => <Segmented label={t('gold_kind')} value={kind} onChange={setKind} options={(['bar', 'jewelry', 'coin'] as const).map((k) => ({ value: k, label: t(`gold_k_${k}` as TKey) }))} />}</Field>
      <Field label={`${t('name')} (${t('optional')})`}>{(fid) => <TextInput id={fid} value={name} onChange={setName} maxLength={60} />}</Field>
      <Field label={t('gold_grams')}>{(fid) => <input id={fid} className="input" inputMode="decimal" value={grams} placeholder="0" onChange={(e) => setGrams(e.target.value.replace(/[^\d.,]/g, '').slice(0, 9))} />}</Field>
      {kind !== 'bar' && (
        <Field label={t('gold_fineness')} hint={t('gold_fineness_h')}>
          {(fid) => <Select id={fid} value={fineness} onChange={(v) => setFineness(Number(v))} options={FINENESS.map((f) => ({ value: f, label: String(f) }))} />}
        </Field>
      )}
      <Field label={`${t('gold_paid')} (${t('optional')})`}>{(fid) => <AmountField id={fid} value={paid} onChange={setPaid} />}</Field>
      <Field label={`${t('gold_bought')} (${t('optional')})`}>{(fid) => <input id={fid} type="date" className="input" value={bought} max={dayKey(new Date())} onChange={(e) => setBought(e.target.value)} />}</Field>
      {item && (
        <div className="stack-sm">
          <Button kind="ghost" full onClick={async () => { if (await run(() => patch(`/gold/${item.id}`, { sold: true }), t('val_sold_done'))) pop(); }}>
            {t('val_sold')}
          </Button>
          <Button
            kind="danger"
            icon="trash"
            full
            onClick={async () => {
              if (!(await confirm({ text: `${t('delete')}?`, danger: true, confirm: t('delete') }))) return;
              if (await run(() => del(`/gold/${item.id}`), t('deleted'))) pop();
            }}
          >
            {t('delete')}
          </Button>
        </div>
      )}
      <MainAction text={t('save')} onClick={save} busy={busy} disabled={!ok} />
    </div>
  );
}

// ───────────────────────────── Inflation check ─────────────────────────────

export function InflationScreen() {
  const { t, me, lang } = useApp();
  const money = useMoney();
  const { data } = useLoad<{ inflation: Inflation }>('/inflation');
  if (!data || !me) return <Spinner />;
  const i = data.inflation;
  const cur = me.mainCurrency;
  return (
    <div className="page">
      <h1 className="page-title">{t('inf_title')}</h1>
      <p className="muted small">{t('inf_intro')}</p>
      {i.yearPct === null ? (
        <Empty icon="trend" text={t('inf_none')} />
      ) : (
        <section className="card stack-sm">
          <span className="tile-label">{t('inf_year', { month: i.lastMonth ? monthText(i.lastMonth, lang) : '' })}</span>
          <p className="safe-amount">{pctText(i.yearPct)}</p>
          {i.savingsMinor > 0 && i.lostMinor !== null && (
            <>
              <Line label={t('inf_savings')} value={money(i.savingsMinor, cur)} />
              <Line label={t('inf_real')} value={money(i.savingsRealMinor ?? 0, cur)} />
              <Line label={t('inf_lost')} value={`−${money(i.lostMinor, cur)}`} warn />
            </>
          )}
          {i.url && (
            <a className="link small" href={i.url} target="_blank" rel="noreferrer">
              {t('inf_source')} ›
            </a>
          )}
        </section>
      )}
      <Section title={t('inf_compare')}>
        <div className="card stack-xs">
          <Line label={t('inf_usd')} value={pctText(i.usdChangePct)} />
          {i.usdRealPct !== null && <Line label={t('inf_usd_real')} value={pctText(i.usdRealPct)} />}
          <Line label={t('inf_my_spending')} value={pctText(i.spendingGrowthPct)} warn={i.spendingGrowthPct !== null && i.yearPct !== null && i.spendingGrowthPct > i.yearPct} />
          <span className="muted tiny">{t('inf_compare_h')}</span>
        </div>
      </Section>
      <p className="muted tiny">
        <Icon name="info" size={12} /> {t('inf_tip')}
      </p>
    </div>
  );
}

// ───────────────────────────── System: official inflation, gold prices ─────────────────────────────

/** For the owner: enter the official monthly inflation (Statistics Agency / Central Bank) and refresh gold prices. */
export function MoneyFiguresCard() {
  const { t, lang, fail, toast } = useApp();
  const money = useMoney();
  const [official, setOfficial] = useState<{ months: { month: string; pct: number }[]; url: string | null } | null>(null);
  const [gold, setGold] = useState<Gold['prices'] | undefined>(undefined);
  const [month, setMonth] = useState(dayKey(new Date(Date.now() - 20 * 86400000)).slice(0, 7));
  const [value, setValue] = useState('');
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState<'' | 'inf' | 'gold'>('');
  const loadAll = () => {
    get<{ official: { months: { month: string; pct: number }[]; url: string | null } }>('/inflation')
      .then((r) => {
        setOfficial(r.official);
        setUrl(r.official.url ?? '');
      })
      .catch(fail);
    get<{ gold: Gold }>('/gold')
      .then((r) => setGold(r.gold.prices))
      .catch(() => setGold(null));
  };
  useEffect(loadAll, [fail]);
  const n = Number(value.replace(',', '.'));
  const saveInf = async () => {
    if (!value.trim() || !Number.isFinite(n)) return;
    setBusy('inf');
    try {
      const r = await api<{ official: { months: { month: string; pct: number }[]; url: string | null } }>('PUT', '/owner/inflation', { month, pct: n, url: url.trim() || null });
      setOfficial(r.official);
      setValue('');
      toast(t('saved'));
    } catch (err) {
      fail(err);
    } finally {
      setBusy('');
    }
  };
  const refreshGold = async () => {
    setBusy('gold');
    try {
      const r = await post<{ saved: number }>('/owner/gold/refresh');
      toast(t('sys_gold_done', { n: r.saved }));
      loadAll();
    } catch (err) {
      fail(err);
    } finally {
      setBusy('');
    }
  };
  const last = official?.months.slice(-6).reverse() ?? [];
  return (
    <div className="card stack">
      <strong className="small">{t('sys_inflation')}</strong>
      <span className="muted tiny">{t('sys_inflation_h')}</span>
      {last.length > 0 && (
        <div className="stack-xs">
          {last.map((x) => (
            <Line key={x.month} label={monthText(x.month, lang)} value={`${String(x.pct).replace('.', ',')}%`} />
          ))}
        </div>
      )}
      <Field label={t('ut_month')}>{(fid) => <input id={fid} type="month" className="input" value={month} onChange={(e) => setMonth(e.target.value)} />}</Field>
      <Field label={t('sys_inflation_pct')}>{(fid) => <input id={fid} className="input" inputMode="decimal" value={value} placeholder="0,6" onChange={(e) => setValue(e.target.value.replace(/[^\d.,-]/g, '').slice(0, 6))} />}</Field>
      <Field label={t('off_url')}>{(fid) => <TextInput id={fid} value={url} onChange={setUrl} maxLength={300} placeholder="https://stat.uz/" />}</Field>
      <Button onClick={saveInf} busy={busy === 'inf'} disabled={!value.trim() || !Number.isFinite(n)}>
        {t('save')}
      </Button>
      <hr className="k-sep" />
      <strong className="small">{t('sys_gold')}</strong>
      <span className="muted tiny">{gold ? t('gold_prices_day', { date: dayKeyText(gold.day, lang) }) + ` · 1 g: ${money(gold.buybackGramMinor, 'UZS')}` : t('gold_no_prices')}</span>
      <Button kind="secondary" icon="refresh" onClick={refreshGold} busy={busy === 'gold'}>
        {t('sys_gold_refresh')}
      </Button>
    </div>
  );
}
