'use client';

import { useCallback, useEffect, useState } from 'react';
import { del, get, patch, post } from '../api';
import { dayKeyText } from '../format';
import { Icon } from '../icons';
import type { TKey } from '../i18n';
import { useApp, useLookups } from '../store';
import type { BigCost, BigCosts, Challenge, DebtPlan, Wish, Wishes } from '../budgetTypes';
import { AmountField, Button, Done, Empty, Field, MainAction, Progress, Section, Segmented, Select, Spinner, TextInput, Toggle, useMoney } from '../ui';
import { ChallengeSummary, monthText } from './Widgets';
import { BIG_KINDS, WEEK52_DEFAULT_STEP, week52Total, type BigKind } from '@/lib/budgeting';
import { CURRENCIES, minorToInput, parseAmountInput, type Currency } from '@/lib/money';

/** Stage H money tools: big known costs, the 30-day wish list, savings challenges, the debt payoff plan. */

export function useLoad<T>(path: string) {
  const { fail, version } = useApp();
  const [data, setData] = useState<T | null>(null);
  const load = useCallback(() => get<T>(path).then(setData).catch(fail), [path, fail]);
  useEffect(() => {
    load();
  }, [load, version]);
  return { data, load };
}

export function useRun() {
  const { fail, bump, toast, t } = useApp();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    if (busy) return false;
    setBusy(true);
    try {
      await fn();
      bump();
      toast(ok ?? t('saved'));
      return true;
    } catch (err) {
      fail(err);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

const bigName = (t: (k: TKey) => string, b: Pick<BigCost, 'name' | 'kind'>) => b.name || t(`big_${b.kind}` as TKey);

// ───────────────────────────── Big known costs ─────────────────────────────

export function BigCostsScreen() {
  const { t, me, push, lang } = useApp();
  const money = useMoney();
  const { data, load } = useLoad<BigCosts>('/bigcosts');
  const { run } = useRun();
  if (!data || !me) return <Spinner />;
  const cur = me.mainCurrency;
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{t('w_bigcosts')}</h1>
        <button type="button" className="link" onClick={() => push('bigcost')}>
          + {t('add')}
        </button>
      </header>
      <p className="muted small">{t('big_intro')}</p>
      {data.items.length === 0 ? (
        <Empty icon="calendar" text={t('big_intro')} action={<Button small onClick={() => push('bigcost')}>{t('big_new')}</Button>} />
      ) : (
        <>
          <div className="card stack-sm">
            <span className="tile-value">{t('big_total', { amount: money(data.monthlyMinor, cur) })}</span>
            <Toggle label={t('big_in_safe')} hint={t('big_in_safe_hint')} checked={data.inSafe} onChange={(v) => run(async () => { await patch('/budget/cfg', { bigInSafe: v }); await load(); }, v ? t('turned_on') : t('turned_off'))} />
          </div>
          <div className="stack-sm">
            {data.items.map((b) => {
              const ready = b.savedMinor >= b.amountMinor;
              return (
                <button key={b.id} type="button" className="card card-btn stack-xs" onClick={() => push('bigcost', { id: b.id })}>
                  <div className="row-line">
                    <strong>{bigName(t, b)}</strong>
                    <span className="muted small">
                      {dayKeyText(b.dueDate, lang)} · {t('big_in_days', { n: b.daysLeft })}
                    </span>
                  </div>
                  <Progress pct={b.amountMinor ? (b.savedMinor / b.amountMinor) * 100 : 0} label={bigName(t, b)} />
                  <span className="small">{t('big_saved', { saved: money(b.savedMinor, b.currency), amount: money(b.amountMinor, b.currency) })}</span>
                  {ready ? <Done>{t('big_ready')}</Done> : <span className="muted small">{t('big_per_month', { amount: money(b.perMonthMinor, b.currency) })}</span>}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export function BigCostEdit({ id }: { id?: number }) {
  const { t, me, pop, confirm } = useApp();
  const money = useMoney(true);
  const { data } = useLoad<BigCosts>('/bigcosts');
  const item = data?.items.find((x) => x.id === id);
  const [kind, setKind] = useState<BigKind>('navruz');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>(me?.mainCurrency ?? 'UZS');
  const [due, setDue] = useState('');
  const [yearly, setYearly] = useState(true);
  const [aside, setAside] = useState('');
  const { busy, run } = useRun();
  useEffect(() => {
    if (!item) return;
    setKind(item.kind);
    setName(item.name);
    setAmount(minorToInput(item.amountMinor));
    setCurrency(item.currency);
    setDue(item.dueDate);
    setYearly(item.yearly);
    setAside(item.perMonthMinor > 0 ? minorToInput(Math.min(item.perMonthMinor, item.leftMinor)) : '');
  }, [item]);
  if (id && !item) return <Spinner />;
  const fixedDate = kind === 'navruz' || kind === 'school' || kind === 'heating' || kind === 'ramadan';
  const save = async () => {
    const m = parseAmountInput(amount);
    if (!m || (!fixedDate && !due)) return;
    const body = { name: name.trim() || null, amountMinor: m, dueDate: due || null, yearly };
    if (await run(() => (item ? patch(`/bigcosts/${item.id}`, body) : post('/bigcosts', { ...body, kind, currency })))) pop();
  };
  const putAside = async (sign: 1 | -1) => {
    const m = parseAmountInput(aside);
    if (!m || !item) return;
    await run(() => post(`/bigcosts/${item.id}/aside`, { amountMinor: sign * m }), sign > 0 ? t('big_aside') : t('big_take'));
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{item ? bigName(t, item) : t('big_new')}</h1>
      {item && (
        <div className="card stack-sm">
          <Progress pct={item.amountMinor ? (item.savedMinor / item.amountMinor) * 100 : 0} label={bigName(t, item)} />
          <span className="small">{t('big_saved', { saved: money(item.savedMinor, item.currency), amount: money(item.amountMinor, item.currency) })}</span>
          <span className="muted small">{t('big_per_month', { amount: money(item.perMonthMinor, item.currency) })}</span>
          <Field label={t('amount')}>{(fid) => <AmountField id={fid} value={aside} onChange={setAside} />}</Field>
          <div className="row-actions">
            <Button small onClick={() => putAside(1)} busy={busy}>
              {t('big_aside')}
            </Button>
            <Button small kind="ghost" onClick={() => putAside(-1)} busy={busy}>
              {t('big_take')}
            </Button>
          </div>
        </div>
      )}
      {!item && (
        <Field label={t('big_kind')}>
          {(fid) => <Select id={fid} value={kind} onChange={(v) => { setKind(v as BigKind); setYearly(v !== 'custom' && v !== 'toy' && v !== 'umrah'); }} options={BIG_KINDS.map((k) => ({ value: k, label: t(`big_${k}` as TKey) }))} />}
        </Field>
      )}
      <Field label={`${t('big_name')}${kind === 'custom' ? '' : ` (${t('optional')})`}`}>{(fid) => <TextInput id={fid} value={name} onChange={setName} maxLength={40} placeholder={t(`big_${kind}` as TKey)} />}</Field>
      <Field label={t('big_amount')}>{(fid) => <AmountField id={fid} value={amount} onChange={setAmount} />}</Field>
      {!item && <Field label={t('currency')}>{() => <Segmented label={t('currency')} value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />}</Field>}
      <Field label={t('big_due')} hint={fixedDate && !item ? t('big_due_auto') : undefined}>
        {(fid) => <input id={fid} type="date" className="input" value={due} onChange={(e) => setDue(e.target.value)} />}
      </Field>
      <Toggle label={t('big_yearly')} checked={yearly} onChange={setYearly} />
      {item && (
        <Button
          kind="danger"
          full
          icon="trash"
          onClick={async () => {
            if (!(await confirm({ text: `${t('delete')}?`, danger: true, confirm: t('delete') }))) return;
            if (await run(() => del(`/bigcosts/${item.id}`), t('deleted'))) pop();
          }}
        >
          {t('delete')}
        </Button>
      )}
      <MainAction text={t('save')} onClick={save} busy={busy} disabled={!parseAmountInput(amount) || (!fixedDate && !due)} />
    </div>
  );
}

// ───────────────────────────── 30-day wish list ─────────────────────────────

export function WishesScreen() {
  const { t, me, push, confirm } = useApp();
  const money = useMoney();
  const { data, load } = useLoad<Wishes>('/wishes');
  const { busy, run } = useRun();
  if (!data || !me) return <Spinner />;
  const cur = me.mainCurrency;
  const decide = (w: Wish, action: 'buy' | 'skip' | 'wait') =>
    run(async () => {
      await post(`/wishes/${w.id}/decide`, { action, days: 7 });
      await load();
    }, action === 'buy' ? t('wish_buy_done', { amount: money(w.priceMinor, w.currency) }) : action === 'skip' ? t('wish_skip_done', { amount: money(w.priceMinor, w.currency) }) : t('saved'));
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{t('w_wishes')}</h1>
        <button type="button" className="link" onClick={() => push('wish')}>
          + {t('add')}
        </button>
      </header>
      <p className="muted small">{t('wish_intro')}</p>
      <div className="tiles">
        <div className="tile">
          <span className="tile-label">{t('wish_skipped_year', { amount: '' }).replace(/[:\s]+$/, '')}</span>
          <span className="tile-value is-income">{money(data.skippedYearMinor, cur)}</span>
        </div>
        <div className="tile">
          <span className="tile-label">{t('wish_bought_year', { amount: '' }).replace(/[:\s]+$/, '')}</span>
          <span className="tile-value">{money(data.boughtYearMinor, cur)}</span>
        </div>
      </div>
      {data.waiting.length === 0 ? (
        <Empty icon="gift" text={t('wish_intro')} action={<Button small onClick={() => push('wish')}>{t('wish_new')}</Button>} />
      ) : (
        <div className="stack-sm">
          {data.waiting.map((w) => (
            <div key={w.id} className="card stack-sm">
              <div className="row-line">
                <strong>{w.name}</strong>
                <span className="num">{money(w.priceMinor, w.currency)}</span>
              </div>
              {w.ready ? (
                <>
                  <span className="small">
                    <Icon name="bell" size={14} /> {t('wish_ready')}
                  </span>
                  <div className="row-actions">
                    <Button small onClick={() => decide(w, 'skip')} busy={busy}>
                      {t('wish_skip')}
                    </Button>
                    <Button small kind="secondary" onClick={() => decide(w, 'buy')} busy={busy}>
                      {t('wish_buy')}
                    </Button>
                    <Button small kind="ghost" onClick={() => decide(w, 'wait')} busy={busy}>
                      {t('wish_more')}
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <Progress pct={((w.waitDays - (w.daysLeft ?? 0)) / w.waitDays) * 100} label={w.name} />
                  <div className="row-line">
                    <span className="muted small">{t('wish_left', { n: w.daysLeft ?? 0 })}</span>
                    <button
                      type="button"
                      className="link small"
                      onClick={async () => {
                        if (!(await confirm({ text: `${t('wish_skip')}?`, confirm: t('wish_skip') }))) return;
                        decide(w, 'skip');
                      }}
                    >
                      {t('wish_skip')}
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
      {data.decided.length > 0 && (
        <Section title={t('wish_decided')}>
          <div className="list">
            {data.decided.map((w) => (
              <div key={w.id} className="row">
                <span className="row-main">
                  <span className="row-title">{w.name}</span>
                  <span className="row-sub">{t(w.status === 'bought' ? 'wish_status_bought' : 'wish_status_skipped')}</span>
                </span>
                <span className={`num${w.status === 'skipped' ? ' is-income' : ''}`}>{money(w.priceMinor, w.currency)}</span>
                <button type="button" className="icon-btn" aria-label={t('delete')} onClick={() => run(async () => { await del(`/wishes/${w.id}`); await load(); }, t('deleted'))}>
                  <Icon name="trash" size={16} />
                </button>
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

export function WishEdit() {
  const { t, me, pop } = useApp();
  const [name, setName] = useState('');
  const [price, setPrice] = useState('');
  const [currency, setCurrency] = useState<Currency>(me?.mainCurrency ?? 'UZS');
  const [wait, setWait] = useState('30');
  const { busy, run } = useRun();
  const save = async () => {
    const m = parseAmountInput(price);
    if (!name.trim() || !m) return;
    if (await run(() => post('/wishes', { name: name.trim(), priceMinor: m, currency, waitDays: Number(wait) }))) pop();
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('wish_new')}</h1>
      <p className="muted small">{t('wish_intro')}</p>
      <Field label={t('wish_name')}>{(fid) => <TextInput id={fid} value={name} onChange={setName} maxLength={60} autoFocus />}</Field>
      <Field label={t('wish_price')}>{(fid) => <AmountField id={fid} value={price} onChange={setPrice} />}</Field>
      <Field label={t('currency')}>{() => <Segmented label={t('currency')} value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />}</Field>
      <Field label={t('wish_wait')}>{() => <Segmented label={t('wish_wait')} value={wait} onChange={setWait} options={['7', '14', '30', '60'].map((d) => ({ value: d, label: t('wish_days', { n: d }) }))} />}</Field>
      <MainAction text={t('save')} onClick={save} busy={busy} disabled={!name.trim() || !parseAmountInput(price)} />
    </div>
  );
}

// ───────────────────────────── Savings challenges ─────────────────────────────

export function ChallengesScreen() {
  const { t, push, confirm } = useApp();
  const { data, load } = useLoad<{ challenges: Challenge[] }>('/challenges');
  const { run } = useRun();
  if (!data) return <Spinner />;
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{t('w_challenges')}</h1>
        <button type="button" className="link" onClick={() => push('pchallenge-new')}>
          + {t('add')}
        </button>
      </header>
      {data.challenges.length === 0 ? (
        <Empty icon="star" text={t('ch_empty')} action={<Button small onClick={() => push('pchallenge-new')}>{t('ch_new')}</Button>} />
      ) : (
        <div className="stack">
          {data.challenges.map((c) => (
            <div key={c.id} className="stack-xs">
              <ChallengeSummary c={c} onMark={c.kind === 'week52' ? () => run(async () => { await post(`/challenges/${c.id}/mark`, { n: c.week }); await load(); }) : undefined} />
              {c.kind === 'week52' && <WeekGrid c={c} onToggle={(n, on) => run(async () => { await post(`/challenges/${c.id}/mark`, { n, undo: on }); await load(); })} />}
              <button
                type="button"
                className="link small danger-link"
                onClick={async () => {
                  if (!(await confirm({ text: `${t('delete')}?`, danger: true, confirm: t('delete') }))) return;
                  run(async () => {
                    await del(`/challenges/${c.id}`);
                    await load();
                  }, t('deleted'));
                }}
              >
                {t('delete')}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** The 52 weeks as small squares: tap a past week to mark it (or unmark it). */
function WeekGrid({ c, onToggle }: { c: Extract<Challenge, { kind: 'week52' }>; onToggle: (n: number, on: boolean) => void }) {
  return (
    <div className="week-grid" role="group">
      {Array.from({ length: 52 }, (_, i) => i + 1).map((n) => {
        const on = c.marked.includes(n);
        const future = n > c.week;
        return (
          <button key={n} type="button" className={`week-cell${on ? ' is-on' : ''}${n === c.week ? ' is-now' : ''}`} disabled={future} aria-pressed={on} aria-label={String(n)} onClick={() => onToggle(n, on)}>
            {n}
          </button>
        );
      })}
    </div>
  );
}

export function PersonalChallengeNew() {
  const { t, me, pop } = useApp();
  const { categories } = useLookups();
  const money = useMoney(true);
  const [kind, setKind] = useState<'week52' | 'nospend'>('week52');
  const [step, setStep] = useState(minorToInput(WEEK52_DEFAULT_STEP));
  const [reverse, setReverse] = useState(false);
  const [days, setDays] = useState('7');
  const [allowed, setAllowed] = useState<number[]>(() => categories.filter((c) => c.kind === 'expense' && (c.key === 'bills' || c.key === 'transport')).map((c) => c.id));
  const { busy, run } = useRun();
  if (!me) return <Spinner />;
  const stepMinor = parseAmountInput(step) ?? 0;
  const save = async () => {
    const body = kind === 'week52' ? { kind, stepMinor, reverse, currency: me.mainCurrency } : { kind, days: Number(days), allowed };
    if (kind === 'week52' && !stepMinor) return;
    if (await run(() => post('/challenges', body))) pop();
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('ch_new')}</h1>
      <Segmented label={t('ch_new')} value={kind} onChange={setKind} options={[{ value: 'week52', label: t('ch_week52') }, { value: 'nospend', label: t('ch_nospend') }]} />
      {kind === 'week52' ? (
        <>
          <p className="muted small">{t('ch_week52_d', { step: money(stepMinor, me.mainCurrency), total: money(week52Total(stepMinor), me.mainCurrency) })}</p>
          <Field label={`${t('ch_step')} (${me.mainCurrency})`}>{(fid) => <AmountField id={fid} value={step} onChange={setStep} />}</Field>
          <Toggle label={t('ch_reverse')} checked={reverse} onChange={setReverse} />
          <p className="small">{t('ch_total', { amount: money(week52Total(stepMinor), me.mainCurrency) })}</p>
        </>
      ) : (
        <>
          <p className="muted small">{t('ch_nospend_d')}</p>
          <Field label={t('ch_days')}>{() => <Segmented label={t('ch_days')} value={days} onChange={setDays} options={['7', '14', '30'].map((d) => ({ value: d, label: t('wish_days', { n: d }) }))} />}</Field>
          <Field label={t('ch_allowed')}>
            {() => (
              <div className="chips">
                {categories
                  .filter((c) => c.kind === 'expense' && !c.hidden)
                  .map((c) => {
                    const on = allowed.includes(c.id);
                    return (
                      <button key={c.id} type="button" className={`chip${on ? ' is-on' : ''}`} onClick={() => setAllowed(on ? allowed.filter((x) => x !== c.id) : [...allowed, c.id])}>
                        {c.name}
                      </button>
                    );
                  })}
              </div>
            )}
          </Field>
        </>
      )}
      <MainAction text={t('save')} onClick={save} busy={busy} />
    </div>
  );
}

// ───────────────────────────── Debt payoff plan ─────────────────────────────

export function DebtPlanScreen() {
  const { t, me, push, lang } = useApp();
  const money = useMoney();
  const { data, load } = useLoad<{ plan: DebtPlan }>('/debtplan');
  const [monthly, setMonthly] = useState<string | null>(null);
  const { busy, run } = useRun();
  if (!data || !me) return <Spinner />;
  const p = data.plan;
  const cur = me.mainCurrency;
  const value = monthly ?? (p.cfg.monthlyMinor ? minorToInput(p.cfg.monthlyMinor) : '');
  const save = (body: Record<string, unknown>) =>
    run(async () => {
      await patch('/budget/cfg', { debtPlan: body });
      await load();
    });
  const orders = (['avalanche', 'snowball'] as const).map((o) => ({ o, r: o === 'snowball' ? p.snowball : p.avalanche }));
  const freeDate = (months: number) => {
    const now = new Date();
    const d = new Date(now.getFullYear(), now.getMonth() + months - 1, 1);
    return monthText(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`, lang);
  };
  return (
    <div className="page">
      <h1 className="page-title">{t('w_debtplan')}</h1>
      <p className="muted small">{t('dp_intro')}</p>
      {p.debts.length === 0 ? (
        <Empty icon="handshake" text={t('dp_none')} />
      ) : (
        <>
          <div className="card stack-sm">
            <Field label={`${t('dp_monthly')} (${cur})`} hint={t('dp_min_total', { amount: money(p.minimumsMinor, cur) })}>
              {(fid) => (
                <div className="row-input">
                  <AmountField id={fid} value={value} onChange={setMonthly} />
                  <Button small onClick={() => save({ monthlyMinor: parseAmountInput(value) || null })} busy={busy}>
                    {t('save')}
                  </Button>
                </div>
              )}
            </Field>
            <Segmented label={t('dp_order')} value={p.cfg.order} onChange={(o) => save({ order: o })} options={[{ value: 'avalanche', label: t('dp_avalanche') }, { value: 'snowball', label: t('dp_snowball') }]} />
            <span className="muted tiny">{t(p.cfg.order === 'snowball' ? 'dp_snowball_d' : 'dp_avalanche_d')}</span>
          </div>
          {!p.cfg.monthlyMinor ? (
            <p className="muted small">{t('dp_set_monthly')}</p>
          ) : !p.chosen?.ok ? (
            <p className="notice small is-warn-text">{t('dp_too_low')}</p>
          ) : (
            <>
              <div className="grid-2">
                {orders.map(({ o, r }) => (
                  <button key={o} type="button" className={`card card-btn stack-xs method-card${p.cfg.order === o ? ' is-current' : ''}`} onClick={() => save({ order: o })}>
                    <strong className="small">{t(o === 'snowball' ? 'dp_snowball' : 'dp_avalanche')}</strong>
                    {r?.ok ? (
                      <>
                        <span className="tile-value">{t('dp_months', { n: r.months })}</span>
                        <span className="muted tiny">{freeDate(r.months)}</span>
                        <span className="tiny">{t('dp_interest_total', { amount: money(r.totalInterestMinor, cur) })}</span>
                      </>
                    ) : (
                      <span className="tiny is-warn-text">{t('dp_too_low')}</span>
                    )}
                  </button>
                ))}
              </div>
              {p.avalanche?.ok && p.snowball?.ok && p.snowball.totalInterestMinor > p.avalanche.totalInterestMinor && (
                <p className="muted small">
                  {t('dp_avalanche')}: {t('dp_cheaper', { amount: money(p.snowball.totalInterestMinor - p.avalanche.totalInterestMinor, cur) })}
                </p>
              )}
              {p.debtFreeMonth && <p className="tile-value">{t('dp_free', { date: monthText(p.debtFreeMonth, lang) })}</p>}
              <Section title={t('dp_this_month')}>
                <div className="list">
                  {p.chosen.thisMonth.map((x) => {
                    const d = p.debts.find((y) => y.id === x.id);
                    return (
                      <div key={x.id} className="row">
                        <span className="row-main">
                          <span className="row-title">{d?.name}</span>
                        </span>
                        <span className="num">{money(x.amountMinor, cur)}</span>
                      </div>
                    );
                  })}
                </div>
              </Section>
            </>
          )}
          <Section title={t('debts')}>
            <div className="list">
              {p.debts.map((d) => (
                <button key={d.id} type="button" className="op-row" onClick={() => push('debt', { id: d.id })}>
                  <span className="op-icon">
                    <Icon name="arrow-up" size={18} />
                  </span>
                  <span className="op-main">
                    <span className="op-title">{d.name}</span>
                    <span className="op-sub">
                      {d.interestBp ? t('dp_rate', { pct: d.interestBp / 100 }) : '0%'}
                      {d.minPaymentMinor ? ` · ${t('dp_min')}: ${money(d.minPaymentMinor, cur)}` : ''}
                    </span>
                  </span>
                  <span className="op-amount">{money(d.remainingMinor, d.currency)}</span>
                </button>
              ))}
            </div>
          </Section>
        </>
      )}
    </div>
  );
}
