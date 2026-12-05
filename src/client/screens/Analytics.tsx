'use client';

import { useEffect, useState } from 'react';
import { get } from '../api';
import { compareText, dateText, rangeTitle } from '../format';
import { Icon } from '../icons';
import { useApp, useLookups } from '../store';
import type { Analytics } from '../types';
import { DisplayNote, Empty, Money, Section, Segmented, Spinner, useMoney } from '../ui';
import { InsightsCard } from './Insights';
import { CategoryIcon } from './parts';
import type { TKey } from '../i18n';
import { monthTitle } from '../format';
import { tashkentParts } from '@/lib/dates';
import { Guide, HelpButton } from './Learn';

type Period = 'day' | 'week' | 'month' | 'year';

/**
 * Analytics: the period compared with the SAME length of the previous one.
 * Charts are single-series bars (one colour); tapping a bar shows its exact value below
 * (there is no hover on a phone), and every chart can be shown as a table.
 */
/** 0.4% shows as "<1%", not "0%" (a real expense is never nothing). */
const pctText = (p: number) => (p > 0 && p < 1 ? '<1%' : `${Math.round(p)}%`);

export function AnalyticsScreen() {
  const { t, lang, version, fail, me } = useApp();
  const { category } = useLookups();
  const money = useMoney();
  const [period, setPeriod] = useState<Period>('month');
  const [offset, setOffset] = useState(0);
  const [a, setA] = useState<Analytics | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);

  useEffect(() => {
    setA(null);
    setPicked(null);
    get<{ analytics: Analytics }>(`/analytics?period=${period}&offset=${offset}`)
      .then((r) => setA(r.analytics))
      .catch(fail);
  }, [period, offset, version, fail]);

  const changeText = (c: Analytics['expenseChange'], prev: number) => {
    if (c.kind === 'new') return t('an_change_new');
    if (c.kind === 'none') return '';
    if (c.value === 0) return t('an_change_same');
    const prevTxt = money(prev, a!.currency);
    return t(c.value > 0 ? 'an_change_up' : 'an_change_down', { pct: Math.abs(Math.round(c.value)), prev: prevTxt });
  };

  const cur = a?.currency ?? me?.mainCurrency ?? 'UZS';
  const series = a?.series ?? [];
  const max = Math.max(1, ...series.map((p) => p.expense));
  const pickedPoint = picked !== null ? series[picked] : null;
  const labelOf = (i: number) => {
    const p = series[i];
    const d = new Date(p.start);
    if (period === 'year') {
      const x = tashkentParts(d);
      return monthTitle(x.year, x.month, lang, false);
    }
    return dateText(d, lang, { withYear: false });
  };
  const periodKeys: Record<Period, TKey> = { day: 'an_day', week: 'an_week', month: 'an_month', year: 'an_year' };

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{t('tab_analytics')}</h1>
        <HelpButton screen="analytics" />
      </header>
      <DisplayNote />
      <Guide screen="analytics" />
      <InsightsCard />
      <Segmented
        label={t('tab_analytics')}
        value={period}
        onChange={(p) => {
          setPeriod(p);
          setOffset(0);
        }}
        options={(['day', 'week', 'month', 'year'] as Period[]).map((p) => ({ value: p, label: t(periodKeys[p]) }))}
      />
      <div className="period-nav">
        <button type="button" className="icon-btn" aria-label={t('an_prev')} onClick={() => setOffset((o) => o + 1)}>
          <Icon name="chevron-left" />
        </button>
        <span className="period-title">{a ? rangeTitle(period, a.range.start, a.range.fullEnd, lang) : '…'}</span>
        <button type="button" className="icon-btn" aria-label={t('an_next')} disabled={offset === 0} onClick={() => setOffset((o) => Math.max(0, o - 1))}>
          <Icon name="chevron-right" />
        </button>
      </div>

      {!a ? (
        <Spinner />
      ) : a.count === 0 ? (
        <Empty icon="chart" text={t('an_empty')} />
      ) : (
        <>
          <section className="card hero" aria-label={t('an_spent')}>
            <h2 className="hero-label">{t('an_spent')}</h2>
            <p className="hero-amount">
              <Money minor={a.expense} currency={cur} />
            </p>
            {a.expenseChange.kind !== 'none' && <p className="hero-sub">{changeText(a.expenseChange, a.prevExpense)}</p>}
            {a.expenseChange.kind !== 'none' && <p className="hero-note">{t('an_compared', { range: compareText(a.compare.start, a.compare.end, lang) })}</p>}
            <div className="tiles">
              <div className="tile">
                <span className="tile-label">{t('an_received')}</span>
                <span className="tile-value is-income">
                  <Money minor={a.income} currency={cur} sign />
                </span>
                {a.incomeChange.kind !== 'none' && <span className="tile-sub">{changeText(a.incomeChange, a.prevIncome)}</span>}
              </div>
            </div>
            {a.forecastMinor !== null && <p className="hero-note">{t('an_forecast', { amount: money(a.forecastMinor, cur) })}</p>}
          </section>

          {series.length > 0 && (
            <Section
              title={t(period === 'year' ? 'an_by_month' : 'an_by_day')}
              action={
                <button type="button" className="link link-icon" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable}>
                  <Icon name={asTable ? 'chart' : 'list'} size={16} />
                  {asTable ? t('an_chart') : t('an_table')}
                </button>
              }
            >
              {asTable ? (
                <table className="table">
                  <tbody>
                    {series.map((p, i) =>
                      p.expense > 0 ? (
                        <tr key={p.start}>
                          <td>{labelOf(i)}</td>
                          <td className="num">{money(p.expense, cur)}</td>
                        </tr>
                      ) : null,
                    )}
                  </tbody>
                </table>
              ) : (
                <>
                  <div className="bars" role="group" aria-label={t(period === 'year' ? 'an_by_month' : 'an_by_day')}>
                    {series.map((p, i) => (
                      <button
                        key={p.start}
                        type="button"
                        className={`bar${picked === i ? ' is-picked' : ''}${p.future ? ' is-future' : ''}`}
                        aria-label={t('an_bar_value', { label: labelOf(i), amount: money(p.expense, cur) })}
                        onClick={() => setPicked(picked === i ? null : i)}
                      >
                        <span style={{ height: `${p.expense > 0 ? Math.max(3, (p.expense / max) * 100) : 0}%` }} />
                      </button>
                    ))}
                  </div>
                  <div className="bars-axis" aria-hidden="true">
                    <span>{series[0]?.label}</span>
                    <span>{series[Math.floor(series.length / 2)]?.label}</span>
                    <span>{series[series.length - 1]?.label}</span>
                  </div>
                  <p className="bars-value" aria-live="polite">
                    {pickedPoint ? t('an_bar_value', { label: labelOf(picked!), amount: money(pickedPoint.expense, cur) }) : ' '}
                  </p>
                </>
              )}
            </Section>
          )}

          {a.insights.length > 0 && (
            <Section title={t('an_insights')}>
              {a.insights.map((ins, i) => {
                const c = category(ins.categoryId);
                return (
                  <div key={i} className="insight">
                    <Icon name="sparkle" size={18} />
                    <span>{ins.kind === 'category_up' ? t('insight_up', { cat: c?.name ?? t('no_category'), pct: ins.pct ?? 0 }) : t('insight_new', { cat: c?.name ?? t('no_category') })}</span>
                  </div>
                );
              })}
            </Section>
          )}

          {a.expenseCategories.length > 0 && (
            <Section title={t('an_categories')}>
              <CategoryBars items={a.expenseCategories} currency={cur} />
            </Section>
          )}

          {a.topExpenses.length > 0 && (
            <Section title={t('an_top')}>
              <ol className="top-list">
                {a.topExpenses.map((x) => {
                  const c = category(x.categoryId);
                  return (
                    <li key={x.id}>
                      <span>{x.note || c?.name || t('no_category')}</span>
                      <span className="num">{money(x.amount, cur)}</span>
                    </li>
                  );
                })}
              </ol>
            </Section>
          )}

          {a.incomeCategories.length > 0 && (
            <Section title={t('an_income_categories')}>
              <CategoryBars items={a.incomeCategories} currency={cur} />
            </Section>
          )}

          {a.missingRates && <p className="muted small">{t('rates_missing')}</p>}
        </>
      )}
    </div>
  );
}

function CategoryBars({ items, currency }: { items: Analytics['expenseCategories']; currency: Analytics['currency'] }) {
  const { t } = useApp();
  const { category } = useLookups();
  const money = useMoney();
  const top = items[0]?.amount || 1;
  return (
    <ul className="cat-bars">
      {items.map((c) => {
        const cat = category(c.categoryId);
        return (
          <li key={String(c.categoryId)}>
            <div className="cat-bars-row">
              <CategoryIcon icon={cat?.icon ?? 'dots'} color={cat?.color ?? 'var(--muted)'} size={16} />
              <span className="cat-bars-name">{cat?.name ?? t('no_category')}</span>
              <span className="num">
                {money(c.amount, currency)} <span className="muted">· {pctText(c.share)}</span>
              </span>
            </div>
            <div className="cat-bars-track" aria-hidden="true">
              <span style={{ width: `${(c.amount / top) * 100}%` }} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
