'use client';

import { useEffect, useRef, useState } from 'react';
import { ApiError, get, patch, post } from '../api';
import { dayHeading, dayKeyText, monthTitle } from '../format';
import { Icon } from '../icons';
import type { TKey } from '../i18n';
import { useApp } from '../store';
import type { CalItem, Meter, MonthReview, Subscription, YearReview } from '../toolTypes';
import type { Me } from '../types';
import { AmountField, Button, Empty, Field, MainAction, Row, Section, Segmented, Select, Spinner, TextInput, useMoney } from '../ui';
import { IntInput, Line } from './Calculators';
import { useLoad, useRun } from './Tools';
import { monthText } from './Widgets';
import { BIG_KINDS } from '@/lib/budgeting';
import { dayKey } from '@/lib/dates';
import { minorToInput, parseAmountInput } from '@/lib/money';
import type { PayCfg } from '@/lib/paydays';

/** Stage K: utility meters, the money calendar, subscriptions, month and year in review, pay days. */

const monthKeyOf = (d: Date) => dayKey(d).slice(0, 7);
const shiftMonth = (key: string, n: number) => {
  const [y, m] = key.split('-').map(Number);
  const k = y * 12 + (m - 1) + n;
  return `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, '0')}`;
};
const METER_KINDS = ['electricity', 'gas', 'water', 'heating', 'other'] as const;
const METER_UNIT: Record<(typeof METER_KINDS)[number], string> = { electricity: 'kWh', gas: 'm³', water: 'm³', heating: 'Gcal', other: '' };
const METER_ICON: Record<(typeof METER_KINDS)[number], string> = { electricity: 'bolt', gas: 'fuel', water: 'refresh', heating: 'home', other: 'dots' };

// ───────────────────────────── Utilities ─────────────────────────────

export function UtilitiesScreen() {
  const { t, push, me } = useApp();
  const money = useMoney();
  const { data } = useLoad<{ meters: Meter[] }>('/meters');
  if (!data || !me) return <Spinner />;
  const cur = me.mainCurrency;
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{t('ut_title')}</h1>
        <button type="button" className="link" onClick={() => push('meter-edit')}>
          + {t('add')}
        </button>
      </header>
      <p className="muted small">{t('ut_intro')}</p>
      {data.meters.length === 0 ? (
        <Empty icon="bolt" text={t('ut_empty')} action={<Button small onClick={() => push('meter-edit')}>{t('ut_new')}</Button>} />
      ) : (
        <div className="stack-sm">
          {data.meters.map((m) => (
            <button key={m.id} type="button" className="card card-btn stack-xs" onClick={() => push('meter', { id: m.id })}>
              <div className="row-line">
                <span className="row-line-main">
                  <Icon name={METER_ICON[m.kind]} size={16} /> <strong>{m.name}</strong>
                </span>
                {m.readThisMonth ? <span className="badge badge-ok">{t('ut_read')}</span> : <span className="badge badge-tight">{t('ut_not_read')}</span>}
              </div>
              {m.last && (
                <span className="small">
                  {m.last.usage !== null ? t('ut_usage', { n: String(m.last.usage).replace('.', ','), unit: m.unit }) : t('ut_reading', { n: String(m.last.reading).replace('.', ','), unit: m.unit })}
                  {m.last.billMinor ? ` · ${money(m.last.billMinor, cur)}` : ''}
                </span>
              )}
              {m.last?.jump && <span className="small is-warn-text">⚠ {t('ut_jump', { pct: m.last.jumpPct ?? 0 })}</span>}
              {m.yearBillMinor > 0 && <span className="muted tiny">{t('ut_year_bill', { amount: money(m.yearBillMinor, cur) })}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function MeterEdit({ id }: { id?: number }) {
  const { t, pop } = useApp();
  const { data } = useLoad<{ meters: Meter[] }>('/meters');
  const item = data?.meters.find((x) => x.id === id);
  const [kind, setKind] = useState<Meter['kind']>('electricity');
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('kWh');
  const [day, setDay] = useState('');
  const { busy, run } = useRun();
  useEffect(() => {
    if (!item) return;
    setKind(item.kind);
    setName(item.name);
    setUnit(item.unit);
    setDay(item.remindDay ? String(item.remindDay) : '');
  }, [item]);
  if (id && !item) return <Spinner />;
  const d = day ? Number(day) : null;
  const ok = name.trim() && unit.trim() && (d === null || (d >= 1 && d <= 28));
  const save = async () => {
    if (!ok) return;
    const body = { kind, name: name.trim(), unit: unit.trim(), remindDay: d };
    if (await run(() => (item ? patch(`/meters/${item.id}`, body) : post('/meters', body)))) pop();
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{item ? item.name : t('ut_new')}</h1>
      <Field label={t('ut_kind')}>
        {(fid) => (
          <Select
            id={fid}
            value={kind}
            onChange={(v) => {
              setKind(v);
              if (!item) {
                setUnit(METER_UNIT[v] || unit);
                if (!name.trim() || METER_KINDS.some((k) => t(`ut_k_${k}` as TKey) === name)) setName(t(`ut_k_${v}` as TKey));
              }
            }}
            options={METER_KINDS.map((k) => ({ value: k, label: t(`ut_k_${k}` as TKey) }))}
          />
        )}
      </Field>
      <Field label={t('name')}>{(fid) => <TextInput id={fid} value={name} onChange={setName} maxLength={40} placeholder={t(`ut_k_${kind}` as TKey)} />}</Field>
      <Field label={t('ut_unit')}>{(fid) => <TextInput id={fid} value={unit} onChange={setUnit} maxLength={10} />}</Field>
      <Field label={`${t('ut_remind_day')} (${t('optional')})`} hint={t('ut_remind_day_h')}>{(fid) => <IntInput id={fid} value={day} onChange={setDay} max={2} />}</Field>
      {item && (
        <Button kind="ghost" full onClick={async () => { if (await run(() => patch(`/meters/${item.id}`, { archived: true }), t('saved'))) { pop(); pop(); } }}>
          {t('ut_archive')}
        </Button>
      )}
      <MainAction text={t('save')} onClick={save} busy={busy} disabled={!ok} />
    </div>
  );
}

export function MeterScreen({ id }: { id: number }) {
  const { t, push, lang, me, data: app, fail, toast, bump } = useApp();
  const money = useMoney();
  const { data, load } = useLoad<{ meters: Meter[] }>('/meters');
  const [month, setMonth] = useState(monthKeyOf(new Date()));
  const [reading, setReading] = useState('');
  const [bill, setBill] = useState('');
  const [accountId, setAccountId] = useState(0);
  const [busy, setBusy] = useState(false);
  const m = data?.meters.find((x) => x.id === id);
  if (!data || !me) return <Spinner />;
  if (!m) return <Empty icon="bolt" text={t('err_not_found')} />;
  const cur = me.mainCurrency;
  const view = false; // the owner edition has no "See as"
  const accounts = (app?.accounts ?? []).filter((a) => !a.archived);
  const n = Number(reading.replace(/\s/g, '').replace(',', '.'));
  const save = async () => {
    if (!reading.trim() || !Number.isFinite(n)) return;
    setBusy(true);
    try {
      await post(`/meters/${id}/readings`, { month, reading: n, billMinor: bill.trim() ? parseAmountInput(bill) : null, accountId: accountId || null });
      setReading('');
      setBill('');
      await load();
      bump();
      toast(t('saved'));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'reading_lower') toast(t('ut_lower'), { error: true });
      else fail(err);
    } finally {
      setBusy(false);
    }
  };
  const rows = [...m.months].reverse();
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{m.name}</h1>
        {!view && (
          <button type="button" className="link" onClick={() => push('meter-edit', { id })}>
            {t('edit')}
          </button>
        )}
      </header>
      {!view && (
        <section className="card stack">
          <Field label={t('ut_month')}>{(fid) => <input id={fid} type="month" className="input" value={month} max={monthKeyOf(new Date())} onChange={(e) => setMonth(e.target.value)} />}</Field>
          <Field label={t('ut_reading_l', { unit: m.unit })}>{(fid) => <input id={fid} className="input" inputMode="decimal" value={reading} placeholder={m.last ? String(m.last.reading) : '0'} onChange={(e) => setReading(e.target.value.replace(/[^\d.,\s]/g, '').slice(0, 14))} />}</Field>
          <Field label={`${t('ut_bill')} (${t('optional')})`}>{(fid) => <AmountField id={fid} value={bill} onChange={setBill} />}</Field>
          {bill.trim() && (
            <Field label={`${t('ut_paid_from')} (${t('optional')})`} hint={t('ut_paid_from_h')}>
              {(fid) => <Select id={fid} value={accountId} onChange={(v) => setAccountId(Number(v))} options={[{ value: 0, label: '—' }, ...accounts.map((a) => ({ value: a.id, label: `${a.name} · ${a.currency}` }))]} />}
            </Field>
          )}
          <Button onClick={save} busy={busy} disabled={!reading.trim() || !Number.isFinite(n)}>
            {t('save')}
          </Button>
        </section>
      )}
      <Section title={t('ut_history')}>
        {rows.length === 0 ? (
          <p className="muted small">{t('ut_no_readings')}</p>
        ) : (
          <div className="table-scroll">
          <table className="table mini-table">
            <thead>
              <tr>
                <th>{t('ut_month')}</th>
                <th>{t('ut_used')}</th>
                <th>{t('ut_bill')}</th>
                <th>{t('ut_unit_cost')}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.month} className={r.jump ? 'is-warn-row' : undefined}>
                  <td>{r.month.split('-').reverse().join('.')}</td>
                  <td className="num">{r.usage === null ? '—' : `${String(r.usage).replace('.', ',')}${r.jump ? ' ⚠' : ''}`}</td>
                  <td className="num">{r.billMinor ? money(r.billMinor, cur) : '—'}</td>
                  <td className="num">{r.unitCostMinor ? money(r.unitCostMinor, cur) : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
        <p className="muted tiny">{t('ut_jump_h')}</p>
      </Section>
    </div>
  );
}

// ───────────────────────────── Money calendar ─────────────────────────────

export function CalendarScreen() {
  const { t, lang, me } = useApp();
  const money = useMoney();
  const [month, setMonth] = useState(monthKeyOf(new Date()));
  const from = `${month}-01`;
  const to = `${shiftMonth(month, 1)}-01`;
  const { data } = useLoad<{ items: CalItem[] }>(`/calendar?from=${from}&to=${to}`);
  if (!me) return null;
  const cur = me.mainCurrency;
  const title = (x: CalItem) => {
    if (x.kind === 'pay_day') return t(x.title === 'advance' ? 'pay_advance' : 'pay_salary');
    if (x.kind === 'big_cost' && (BIG_KINDS as readonly string[]).includes(x.title)) return t(`big_${x.title}` as TKey);
    return x.title || t(`cal_${x.kind}` as TKey);
  };
  const today = dayKey(new Date());
  const days = data ? [...new Set(data.items.map((x) => x.date))] : [];
  const sum = (sign: 1 | -1) => (data?.items ?? []).filter((x) => x.sign === sign && x.amountMinor && (x.currency ?? cur) === cur && x.date >= today).reduce((s, x) => s + (x.amountMinor ?? 0), 0);
  const [y, mo] = month.split('-').map(Number);
  return (
    <div className="page">
      <h1 className="page-title">{t('cal_title')}</h1>
      <div className="row-line">
        <button type="button" className="link" aria-label={t('prev')} onClick={() => setMonth(shiftMonth(month, -1))}>
          ‹
        </button>
        <strong>{monthTitle(y, mo, lang)}</strong>
        <button type="button" className="link" aria-label={t('next')} onClick={() => setMonth(shiftMonth(month, 1))}>
          ›
        </button>
      </div>
      {!data ? (
        <Spinner />
      ) : data.items.length === 0 ? (
        <Empty icon="calendar" text={t('cal_empty')} />
      ) : (
        <>
          <div className="tiles">
            <div className="tile">
              <span className="tile-label">{t('cal_coming_in')}</span>
              <span className="tile-value is-income">{money(sum(1), cur)}</span>
            </div>
            <div className="tile">
              <span className="tile-label">{t('cal_going_out')}</span>
              <span className="tile-value">{money(sum(-1), cur)}</span>
            </div>
          </div>
          {days.map((d) => (
            <Section key={d} title={`${dayHeading(d, lang, t)}${d < today ? ` · ${t('cal_past')}` : ''}`}>
              <div className="list">
                {data.items
                  .filter((x) => x.date === d)
                  .map((x, i) => (
                    <Row
                      key={i}
                      icon={CAL_ICON[x.kind]}
                      title={title(x)}
                      sub={t(`cal_${x.kind}` as TKey)}
                      right={x.amountMinor ? <span className={x.sign > 0 ? 'is-income' : undefined}>{`${x.sign > 0 ? '+' : x.sign < 0 ? '−' : ''}${money(x.amountMinor, x.currency ?? cur)}`}</span> : undefined}
                    />
                  ))}
              </div>
            </Section>
          ))}
        </>
      )}
    </div>
  );
}
const CAL_ICON: Record<CalItem['kind'], string> = { pay_day: 'cash', recurring: 'repeat', loan: 'percent', deposit: 'bank', big_cost: 'calendar', debt: 'handshake', pocket: 'baby', gap: 'users', wish: 'gift', meter: 'bolt' };

// ───────────────────────────── Subscriptions ─────────────────────────────

export function SubscriptionsScreen() {
  const { t, me, lang } = useApp();
  const money = useMoney();
  const { data, load } = useLoad<{ items: Subscription[]; monthlyMinor: number; yearlyMinor: number }>('/subscriptions');
  const { busy, run } = useRun();
  if (!data || !me) return <Spinner />;
  const cur = me.mainCurrency;
  const view = false; // the owner edition has no "See as"
  const mark = (key: string, status: 'keep' | 'ignore' | 'cancel' | 'clear') =>
    run(async () => {
      await post('/subscriptions/mark', { key, status, remindOn: status === 'cancel' ? dayKey(new Date(Date.now() + 3 * 86400000)) : undefined });
      await load();
    }, status === 'cancel' ? t('sub_cancel_set') : t('saved'));
  return (
    <div className="page">
      <h1 className="page-title">{t('sub_title')}</h1>
      <p className="muted small">{t('sub_intro')}</p>
      {data.items.length === 0 ? (
        <Empty icon="repeat" text={t('sub_empty')} />
      ) : (
        <>
          <div className="tiles">
            <div className="tile">
              <span className="tile-label">{t('sub_month')}</span>
              <span className="tile-value">{money(data.monthlyMinor, cur)}</span>
            </div>
            <div className="tile">
              <span className="tile-label">{t('sub_year')}</span>
              <span className="tile-value">{money(data.yearlyMinor, cur)}</span>
            </div>
          </div>
          <div className="stack-sm">
            {data.items.map((s) => (
              <div key={s.key} className={`card stack-xs${s.status === 'ignore' ? ' is-dim' : ''}`}>
                <div className="row-line">
                  <strong>{s.name}</strong>
                  <span className="num">{money(s.amount, cur)}</span>
                </div>
                <span className="muted tiny">{t('sub_seen', { n: s.months, year: money(s.amount * 12, cur) })}</span>
                {s.status === 'cancel' && s.remindOn && <span className="small">🔔 {t('sub_remind_on', { date: dayKeyText(s.remindOn, lang) })}</span>}
                {s.status === 'keep' && <span className="small muted">✓ {t('sub_kept')}</span>}
                {!view && (
                  <div className="row-actions">
                    {s.status !== 'keep' && (
                      <Button small kind="secondary" busy={busy} onClick={() => mark(s.key, 'keep')}>
                        {t('sub_keep')}
                      </Button>
                    )}
                    {s.status !== 'cancel' && (
                      <Button small kind="secondary" busy={busy} onClick={() => mark(s.key, 'cancel')}>
                        {t('sub_cancel')}
                      </Button>
                    )}
                    {s.status !== 'ignore' ? (
                      <Button small kind="ghost" busy={busy} onClick={() => mark(s.key, 'ignore')}>
                        {t('sub_not')}
                      </Button>
                    ) : (
                      <Button small kind="ghost" busy={busy} onClick={() => mark(s.key, 'clear')}>
                        {t('undo')}
                      </Button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ───────────────────────────── Month and year in review ─────────────────────────────

export function ReviewScreen({ year: initialYear }: { year?: boolean }) {
  const { t } = useApp();
  const [tab, setTab] = useState<'month' | 'year'>(initialYear ? 'year' : 'month');
  return (
    <div className="page">
      <h1 className="page-title">{t('rv_title')}</h1>
      <Segmented label={t('rv_title')} value={tab} onChange={setTab} options={[{ value: 'month', label: t('rv_month') }, { value: 'year', label: t('rv_year') }]} />
      {tab === 'month' ? <MonthReviewView /> : <YearReviewView />}
    </div>
  );
}

function MonthReviewView() {
  const { t, lang, me } = useApp();
  const money = useMoney();
  const [month, setMonth] = useState(shiftMonth(monthKeyOf(new Date()), -1));
  const { data } = useLoad<{ review: MonthReview }>(`/review/month?month=${month}`);
  if (!me) return null;
  const cur = me.mainCurrency;
  const r = data?.review;
  const [y, mo] = month.split('-').map(Number);
  return (
    <div className="stack">
      <div className="row-line">
        <button type="button" className="link" aria-label={t('prev')} onClick={() => setMonth(shiftMonth(month, -1))}>
          ‹
        </button>
        <strong>{monthTitle(y, mo, lang)}</strong>
        <button type="button" className="link" aria-label={t('next')} disabled={month >= monthKeyOf(new Date())} onClick={() => setMonth(shiftMonth(month, 1))}>
          ›
        </button>
      </div>
      {!r ? (
        <Spinner />
      ) : r.records === 0 ? (
        <Empty icon="calendar" text={t('rv_empty')} />
      ) : (
        <>
          <section className="card stack-sm">
            <Line label={t('rv_in')} value={money(r.incomeMinor, cur)} />
            <Line label={t('rv_spent')} value={money(r.spentMinor, cur)} />
            <Line label={t('rv_left')} value={money(r.savedMinor, cur)} strong warn={r.savedMinor < 0} />
            {r.savingsRate !== null && <Line label={t('rv_rate')} value={`${r.savingsRate}%`} />}
            {r.spentChangePct !== null && <span className={`small${r.spentChangePct > 0 ? ' is-warn-text' : ''}`}>{t(r.spentChangePct > 0 ? 'rv_more' : 'rv_less', { pct: Math.abs(r.spentChangePct) })}</span>}
            {r.netWorthChangeMinor !== null && <Line label={t('rv_nw')} value={`${r.netWorthChangeMinor >= 0 ? '+' : '−'}${money(Math.abs(r.netWorthChangeMinor), cur)}`} />}
          </section>
          {r.top.length > 0 && (
            <Section title={t('rv_top')}>
              <div className="list">
                {r.top.map((x, i) => (
                  <Row key={i} title={`${i + 1}. ${x.name}`} right={money(x.amount, cur)} />
                ))}
              </div>
            </Section>
          )}
          {r.biggest && <p className="small muted">{t('rv_biggest', { amount: money(r.biggest.amountMinor, cur), note: r.biggest.note ?? '' })}</p>}
          {r.lessons > 0 && <p className="small">📚 {t('rv_lessons', { n: r.lessons })}</p>}
        </>
      )}
    </div>
  );
}

function YearReviewView() {
  const { t, lang, me, fail, toast } = useApp();
  const money = useMoney();
  const now = new Date();
  // Until mid-January, "the year" is the one that just ended.
  const [year, setYear] = useState(now.getMonth() === 0 && now.getDate() < 15 ? now.getFullYear() - 1 : now.getFullYear());
  const { data } = useLoad<{ review: YearReview }>(`/review/year?year=${year}`);
  const [sending, setSending] = useState(false);
  const canvas = useRef<HTMLCanvasElement | null>(null);
  if (!me) return null;
  const cur = me.mainCurrency;
  const r = data?.review;
  const max = r ? Math.max(1, ...r.monthly.map((x) => Math.max(x.spent, Math.abs(x.saved)))) : 1;
  // Months before the first one with anything recorded are left out.
  const firstUsed = r ? r.monthly.findIndex((x) => x.spent !== 0 || x.saved !== 0) : -1;
  const months = r && firstUsed >= 0 ? r.monthly.slice(firstUsed) : [];
  const share = async () => {
    if (!r) return;
    setSending(true);
    try {
      const image = drawYear(canvas.current ?? document.createElement('canvas'), r, me, t, (x) => money(x, cur), lang);
      await post('/review/image', { image });
      toast(t('rv_sent'));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'start_bot_first') toast(t('export_start_bot'), { error: true });
      else fail(err);
    } finally {
      setSending(false);
    }
  };
  return (
    <div className="stack">
      <div className="row-line">
        <button type="button" className="link" aria-label={t('prev')} onClick={() => setYear(year - 1)}>
          ‹
        </button>
        <strong>{year}</strong>
        <button type="button" className="link" aria-label={t('next')} disabled={year >= now.getFullYear()} onClick={() => setYear(year + 1)}>
          ›
        </button>
      </div>
      {!r ? (
        <Spinner />
      ) : r.records === 0 ? (
        <Empty icon="calendar" text={t('rv_empty')} />
      ) : (
        <>
          <section className="card stack-sm">
            <Line label={t('rv_in')} value={money(r.incomeMinor, cur)} />
            <Line label={t('rv_spent')} value={money(r.spentMinor, cur)} />
            <Line label={t('rv_saved_year')} value={money(r.savedMinor, cur)} strong warn={r.savedMinor < 0} />
            {r.savingsRate !== null && <Line label={t('rv_rate')} value={`${r.savingsRate}%`} />}
            {r.bestMonth && <Line label={t('rv_best')} value={monthText(r.bestMonth, lang)} />}
            {r.netWorthStartMinor !== null && <Line label={t('rv_nw_year')} value={`${money(r.netWorthStartMinor, cur)} → ${money(r.netWorthNowMinor, cur)}`} />}
            {r.lessons > 0 && <span className="small">📚 {t('rv_lessons', { n: r.lessons })}</span>}
          </section>
          <Section title={t('rv_by_month')}>
            <div className="card stack-xs">
              {months.map((x) => (
                <div key={x.month} className="nw-bar">
                  <span className="tiny muted">{monthText(x.month, lang).split(' ')[0]}</span>
                  <span className="nw-track">
                    <span className="nw-fill is-spent" style={{ width: `${(x.spent / max) * 100}%` }} />
                  </span>
                  <span className={`tiny num${x.saved < 0 ? ' is-warn-text' : ''}`}>{money(x.saved, cur)}</span>
                </div>
              ))}
              <span className="muted tiny">{t('rv_by_month_h')}</span>
            </div>
          </Section>
          {r.top.length > 0 && (
            <Section title={t('rv_top')}>
              <div className="list">
                {r.top.map((x, i) => (
                  <Row key={i} title={`${i + 1}. ${x.name}`} right={money(x.amount, cur)} />
                ))}
              </div>
            </Section>
          )}
          {(
            <Button icon="share" full busy={sending} onClick={share}>
              {t('rv_share')}
            </Button>
          )}
          <p className="muted tiny">{t('rv_share_h')}</p>
          <canvas ref={canvas} hidden width={1080} height={1350} />
        </>
      )}
    </div>
  );
}

/** The year's picture (1080×1350, JPEG): drawn here so no amounts ever leave except to the person's own chat. */
function drawYear(c: HTMLCanvasElement, r: YearReview, me: Me, t: (k: TKey, v?: Record<string, string | number>) => string, m: (x: number) => string, lang: string) {
  c.width = 1080;
  c.height = 1350;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 1080, 1350);
  bg.addColorStop(0, '#0f2a44');
  bg.addColorStop(1, '#1d5c8f');
  g.fillStyle = bg;
  g.fillRect(0, 0, 1080, 1350);
  g.fillStyle = '#ffffff';
  g.font = '600 44px system-ui, sans-serif';
  g.fillText('Puldon', 80, 120);
  g.font = '800 120px system-ui, sans-serif';
  g.fillText(String(r.year), 80, 280);
  g.font = '500 44px system-ui, sans-serif';
  g.fillStyle = '#cfe4f7';
  g.fillText(t('rv_pic_sub'), 80, 350);
  const line = (y: number, label: string, value: string, big = false) => {
    g.fillStyle = '#cfe4f7';
    g.font = '500 40px system-ui, sans-serif';
    g.fillText(label, 80, y);
    g.fillStyle = '#ffffff';
    g.font = `${big ? 800 : 700} ${big ? 76 : 56}px system-ui, sans-serif`;
    g.fillText(value, 80, y + (big ? 86 : 68));
  };
  line(470, t('rv_saved_year'), m(r.savedMinor), true);
  line(660, t('rv_spent'), m(r.spentMinor));
  if (r.savingsRate !== null) line(820, t('rv_rate'), `${r.savingsRate}%`);
  if (r.bestMonth) line(980, t('rv_best'), monthText(r.bestMonth, lang as 'uz' | 'ru' | 'en'));
  if (r.lessons > 0) {
    g.fillStyle = '#ffffff';
    g.font = '600 40px system-ui, sans-serif';
    g.fillText(`📚 ${t('rv_lessons', { n: r.lessons })}`, 80, 1160);
  }
  g.fillStyle = '#9cc3e6';
  g.font = '500 32px system-ui, sans-serif';
  g.fillText(me.firstName, 80, 1270);
  return c.toDataURL('image/jpeg', 0.85);
}

// ───────────────────────────── Pay days ─────────────────────────────

export function PayDaysScreen() {
  const { t, me, setMe, pop, fail, toast, bump } = useApp();
  const cfg = me?.payCfg;
  const [mode, setMode] = useState<PayCfg['mode']>(cfg?.mode ?? 'monthly');
  const [d1, setD1] = useState(cfg?.days[0] ? String(cfg.days[0]) : '');
  const [a1, setA1] = useState(cfg?.amounts[0] ? minorToInput(cfg.amounts[0]) : '');
  const [d2, setD2] = useState(cfg?.days[1] ? String(cfg.days[1]) : '');
  const [a2, setA2] = useState(cfg?.amounts[1] ? minorToInput(cfg.amounts[1]) : '');
  const [reserve, setReserve] = useState(String(cfg?.reservePct ?? 10));
  const [busy, setBusy] = useState(false);
  if (!me) return null;
  const day = (s: string) => (s ? Number(s) : 0);
  const okTwo = day(d1) >= 1 && day(d1) <= 28 && day(d2) >= 1 && day(d2) <= 28 && day(d1) !== day(d2) && parseAmountInput(a1) && parseAmountInput(a2);
  const okRes = Number(reserve) >= 0 && Number(reserve) <= 50;
  const ok = mode === 'monthly' || (mode === 'two' && okTwo) || (mode === 'irregular' && okRes);
  const save = async () => {
    if (!ok) return toast(t('err_invalid'), { error: true });
    setBusy(true);
    try {
      const payCfg = mode === 'two' ? { mode, days: [day(d1), day(d2)], amounts: [parseAmountInput(a1), parseAmountInput(a2)], reservePct: Number(reserve) } : { mode, reservePct: Number(reserve) };
      const r = await patch<{ me: Me }>('/me/settings', { payCfg });
      setMe(r.me);
      bump();
      toast(t('saved'));
      pop();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('pay_title')}</h1>
      <p className="muted small">{t('pay_intro')}</p>
      <Field label={t('pay_mode')}>
        {() => <Segmented label={t('pay_mode')} value={mode} onChange={setMode} options={(['monthly', 'two', 'irregular'] as const).map((k) => ({ value: k, label: t(`pay_m_${k}` as TKey) }))} />}
      </Field>
      <p className="muted small">{t(`pay_m_${mode}_h` as TKey)}</p>
      {mode === 'two' && (
        <>
          <div className="card stack">
            <strong className="small">{t('pay_advance')}</strong>
            <Field label={t('pay_day')}>{(fid) => <IntInput id={fid} value={d1} onChange={setD1} max={2} />}</Field>
            <Field label={`${t('amount')} (${me.mainCurrency})`}>{(fid) => <AmountField id={fid} value={a1} onChange={setA1} />}</Field>
          </div>
          <div className="card stack">
            <strong className="small">{t('pay_salary')}</strong>
            <Field label={t('pay_day')}>{(fid) => <IntInput id={fid} value={d2} onChange={setD2} max={2} />}</Field>
            <Field label={`${t('amount')} (${me.mainCurrency})`}>{(fid) => <AmountField id={fid} value={a2} onChange={setA2} />}</Field>
          </div>
          <p className="muted tiny">{t('pay_days_h')}</p>
        </>
      )}
      {mode === 'irregular' && (
        <Field label={t('pay_reserve')} hint={t('pay_reserve_h')}>
          {(fid) => <IntInput id={fid} value={reserve} onChange={setReserve} max={2} />}
        </Field>
      )}
      <MainAction text={t('save')} onClick={save} busy={busy} disabled={!ok} />
    </div>
  );
}
