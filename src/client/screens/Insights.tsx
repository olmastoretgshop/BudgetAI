'use client';

import { useEffect, useState } from 'react';
import { get } from '../api';
import { dateText, monthTitle } from '../format';
import { Icon } from '../icons';
import { useApp } from '../store';
import { EarlyBadge, useFeature } from './Features';
import { Done, Empty, Progress, Section, Spinner, useMoney } from '../ui';
import type { Currency } from '@/lib/money';
import { WD_FULL } from './GroupStats';
import { CategoryIcon } from './parts';

/*
 * More insights: the analytics money apps are known for, from your own records.
 * Health score, cash flow, net worth, runway, a calendar of this month, weekdays,
 * categories rising and falling, subscriptions, unusual expenses, top places, currency mix.
 */

type Factor = { key: 'savings' | 'cushion' | 'budgets' | 'debt'; score: number; value: number | null };
export type Insights = {
  currency: Currency;
  total: number;
  health: { score: number; factors: Factor[]; weakest: Factor['key'] } | null;
  flow: { month: string; current: boolean; income: number; expense: number; net: number; savingsRate: number | null }[];
  netWorth: { month: string; total: number }[];
  runwayDays: number | null;
  cushionMonths: number | null;
  avgDaily: number;
  heat: { firstWeekday: number; days: { day: number; expense: number; future: boolean }[] };
  weekday: { weekday: number; avg: number }[];
  trends: { categoryId: number | null; name: string | null; icon: string; color: string; last: number; avg: number; change: number | null }[];
  subscriptions: { name: string; amount: number; months: number; categoryId: number | null }[];
  unusual: { id: number; note: string | null; amount: number; times: number; categoryId: number | null; at: string }[];
  places: { name: string; amount: number; count: number }[];
  currencies: { currency: string; amount: number; pct: number }[];
};

const WD = { en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'], ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], uz: ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'] };
const healthWord = (s: number) => (s >= 75 ? 'ins_great' : s >= 50 ? 'ins_ok' : 'ins_work');

function monthShort(key: string, lang: string) {
  const [y, m] = key.split('-').map(Number);
  return monthTitle(y, m, lang as 'uz' | 'ru' | 'en', false).slice(0, 3);
}

/** The Analytics tab's entry card: the health score at a glance. */
export function InsightsCard() {
  const { t, push, version } = useApp();
  const feat = useFeature();
  const hidden = feat('insights') === 'off';
  const [score, setScore] = useState<number | null | undefined>(undefined);
  useEffect(() => {
    if (hidden) return;
    get<{ insights: Insights }>('/analytics/insights')
      .then((r) => setScore(r.insights.health?.score ?? null))
      .catch(() => setScore(null));
  }, [version, hidden]);
  if (hidden) return null;
  return (
    <button type="button" className="card card-btn together-card" onClick={() => push('insights')}>
      <span className={`health-dot ${score == null ? '' : score >= 75 ? 'is-good' : score >= 50 ? 'is-ok' : 'is-bad'}`}>{score == null ? <Icon name="sparkle" size={18} /> : score}</span>
      <span className="row-main">
        <span className="row-title">
          {t('ins_title')} <EarlyBadge k="insights" />
        </span>
        <span className="row-sub">{score == null ? t('ins_card_sub') : t('ins_card_score', { word: t(healthWord(score)) })}</span>
      </span>
      <span className="row-right">›</span>
    </button>
  );
}

export function InsightsScreen() {
  const { t, lang, fail, version, data } = useApp();
  const money = useMoney();
  const [x, setX] = useState<Insights | null>(null);
  useEffect(() => {
    get<{ insights: Insights }>('/analytics/insights')
      .then((r) => setX(r.insights))
      .catch(fail);
  }, [fail, version]);
  if (!x) return <Spinner />;
  const cur = x.currency;
  const maxFlow = Math.max(1, ...x.flow.map((f) => Math.max(f.income, f.expense)));
  const maxNw = Math.max(1, ...x.netWorth.map((n) => Math.abs(n.total)));
  const maxHeat = Math.max(1, ...x.heat.days.map((d) => d.expense));
  const maxWd = Math.max(1, ...x.weekday.map((w) => w.avg));
  const wd = WD[lang as 'en' | 'ru' | 'uz'] ?? WD.en;
  const topWd = [...x.weekday].sort((a, b) => b.avg - a.avg)[0];
  const cat = (id: number | null) => data?.categories.find((c) => c.id === id);
  const nothing = x.flow.every((f) => !f.income && !f.expense);

  return (
    <div className="page page-form">
      <h1 className="page-title">{t('ins_title')}</h1>
      {nothing && <Empty icon="chart" text={t('ins_empty')} />}

      {/* Health score */}
      {x.health && (
        <div className="card stack-sm">
          <div className="row-between">
            <strong>{t('ins_health')}</strong>
            <span className={`health-dot big ${x.health.score >= 75 ? 'is-good' : x.health.score >= 50 ? 'is-ok' : 'is-bad'}`}>{x.health.score}</span>
          </div>
          <span className="small">{t('ins_health_line', { word: t(healthWord(x.health.score)) })}</span>
          {x.health.factors.map((f) => (
            <div key={f.key} className="stack-sm">
              <div className="row-between small">
                <span>{t(`ins_f_${f.key}` as never)}</span>
                <span className="muted">{t(`ins_v_${f.key}` as never, { v: f.value ?? 0 })}</span>
              </div>
              <Progress pct={f.score} warn={f.score < 50} label={t(`ins_f_${f.key}` as never)} />
            </div>
          ))}
          <p className="notice small">{t(`ins_tip_${x.health.weakest}` as never)}</p>
        </div>
      )}

      {/* Runway and cushion */}
      <div className="tiles">
        <div className="tile">
          <span className="tile-label">{t('ins_runway')}</span>
          <span className="tile-value">{x.runwayDays === null ? '—' : t('ins_days', { n: x.runwayDays })}</span>
          <span className="tile-sub">{t('ins_avg_daily', { amount: money(x.avgDaily, cur) })}</span>
        </div>
        <div className="tile">
          <span className="tile-label">{t('ins_cushion')}</span>
          <span className="tile-value">{x.cushionMonths === null ? '—' : t('ins_months', { n: x.cushionMonths })}</span>
          <span className="tile-sub">{t('ins_cushion_goal')}</span>
        </div>
      </div>

      {/* Cash flow */}
      <Section title={t('ins_flow')}>
        <div className="card stack-sm">
          <div className="flow-bars" role="img" aria-label={t('ins_flow')}>
            {x.flow.map((f) => (
              <div key={f.month} className="flow-col">
                <div className="flow-pair">
                  <span className="flow-in" style={{ height: `${(f.income / maxFlow) * 100}%` }} />
                  <span className="flow-out" style={{ height: `${(f.expense / maxFlow) * 100}%` }} />
                </div>
                <span className="flow-label">{monthShort(f.month, lang)}</span>
              </div>
            ))}
          </div>
          <div className="legend small">
            <span>
              <i className="dot-in" /> {t('income')}
            </span>
            <span>
              <i className="dot-out" /> {t('expense')}
            </span>
          </div>
          <ul className="mini-ops">
            {x.flow
              .slice()
              .reverse()
              .map((f) => (
                <li key={f.month}>
                  <span>
                    {monthShort(f.month, lang)} {f.current ? `(${t('ins_so_far')})` : ''}
                  </span>
                  <span className={`num${f.net >= 0 ? ' is-income' : ' is-warn-text'}`}>
                    {(f.net >= 0 ? '+' : '−') + money(Math.abs(f.net), cur)}
                    {f.savingsRate !== null ? ` · ${f.savingsRate}%` : ''}
                  </span>
                </li>
              ))}
          </ul>
          <span className="muted tiny">{t('ins_flow_hint')}</span>
        </div>
      </Section>

      {/* Net worth */}
      <Section title={t('ins_networth')}>
        <div className="card stack-sm">
          <div className="bars nw-bars" role="img" aria-label={t('ins_networth')}>
            {x.netWorth.map((n) => (
              <div key={n.month} className="bar">
                <span className={n.total < 0 ? 'is-neg' : ''} style={{ height: `${Math.max(2, (Math.abs(n.total) / maxNw) * 100)}%` }} />
              </div>
            ))}
          </div>
          <div className="bars-axis">
            {x.netWorth.map((n) => (
              <span key={n.month}>{monthShort(n.month, lang)}</span>
            ))}
          </div>
          {x.netWorth.length >= 2 && (
            <span className="small">
              {t('ins_nw_change', {
                amount: (x.netWorth[5].total - x.netWorth[0].total >= 0 ? '+' : '−') + money(Math.abs(x.netWorth[5].total - x.netWorth[0].total), cur),
              })}
            </span>
          )}
        </div>
      </Section>

      {/* This month calendar */}
      <Section title={t('ins_calendar')}>
        <div className="card stack-sm">
          <div className="heat">
            {wd.map((d) => (
              <span key={d} className="heat-head">
                {d}
              </span>
            ))}
            {Array.from({ length: x.heat.firstWeekday }, (_, i) => (
              <span key={`e${i}`} />
            ))}
            {x.heat.days.map((d) => (
              <span
                key={d.day}
                className={`heat-day${d.future ? ' is-future' : ''}${!d.future && d.expense === 0 ? ' is-zero' : ''}`}
                style={!d.future && d.expense > 0 ? { background: `color-mix(in srgb, var(--warn) ${Math.round(15 + (d.expense / maxHeat) * 75)}%, var(--surface-2))` } : undefined}
                title={money(d.expense, cur)}
              >
                {d.day}
              </span>
            ))}
          </div>
          <span className="muted tiny">{t('ins_calendar_hint', { n: x.heat.days.filter((d) => !d.future && d.expense === 0).length })}</span>
        </div>
      </Section>

      {/* Weekdays */}
      <Section title={t('ins_weekdays')}>
        <div className="card stack-sm">
          <div className="bars wd-bars">
            {x.weekday.map((w) => (
              <div key={w.weekday} className="bar">
                <span style={{ height: `${Math.max(2, (w.avg / maxWd) * 100)}%` }} />
              </div>
            ))}
          </div>
          <div className="bars-axis">
            {wd.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          {topWd && topWd.avg > 0 && <span className="small">{t('ins_wd_top', { day: (WD_FULL[lang as 'en' | 'ru' | 'uz'] ?? WD_FULL.en)[topWd.weekday], amount: money(topWd.avg, cur) })}</span>}
        </div>
      </Section>

      {/* Categories rising / falling */}
      {x.trends.length > 0 && (
        <Section title={t('ins_trends')}>
          <div className="list">
            {x.trends.map((c, i) => (
              <div key={i} className="row">
                <CategoryIcon icon={c.icon} color={c.color} />
                <span className="row-main">
                  <span className="row-title">{c.name ?? t('no_category')}</span>
                  <span className="row-sub">{t('ins_trend_line', { last: money(c.last, cur), avg: money(c.avg, cur) })}</span>
                </span>
                <span className={`row-right num${c.change !== null && c.change > 0 ? ' is-warn-text' : ' is-income'}`}>{c.change === null ? t('ins_new') : `${c.change > 0 ? '+' : ''}${c.change}%`}</span>
              </div>
            ))}
          </div>
          <p className="muted tiny">{t('ins_trends_hint')}</p>
        </Section>
      )}

      {/* Subscriptions */}
      <Section title={t('ins_subs')}>
        {x.subscriptions.length === 0 ? (
          <p className="muted small">{t('ins_subs_none')}</p>
        ) : (
          <>
            <div className="list">
              {x.subscriptions.map((s) => {
                const c = cat(s.categoryId);
                return (
                  <div key={s.name} className="row">
                    <CategoryIcon icon={c?.icon ?? 'repeat'} color={c?.color ?? 'var(--muted)'} />
                    <span className="row-main">
                      <span className="row-title">{s.name}</span>
                      <span className="row-sub">{t('ins_subs_line', { n: s.months })}</span>
                    </span>
                    <span className="row-right num">{money(s.amount, cur)}</span>
                  </div>
                );
              })}
            </div>
            <p className="small">{t('ins_subs_total', { amount: money(x.subscriptions.reduce((a, b) => a + b.amount, 0), cur), year: money(x.subscriptions.reduce((a, b) => a + b.amount, 0) * 12, cur) })}</p>
          </>
        )}
      </Section>

      {/* Unusual */}
      <Section title={t('ins_unusual')}>
        {x.unusual.length === 0 ? (
          <Done>{t('ins_unusual_none')}</Done>
        ) : (
          <div className="list">
            {x.unusual.map((u) => (
              <div key={u.id} className="row">
                <Icon name="alert" size={18} />
                <span className="row-main">
                  <span className="row-title">{u.note || cat(u.categoryId)?.name || '—'}</span>
                  <span className="row-sub">
                    {dateText(new Date(u.at), lang)} · {t('ins_times', { n: u.times })}
                  </span>
                </span>
                <span className="row-right num">{money(u.amount, cur)}</span>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* Top places */}
      {x.places.length > 0 && (
        <Section title={t('ins_places')}>
          <ul className="mini-ops">
            {x.places.map((pl) => (
              <li key={pl.name}>
                <span>
                  {pl.name} <span className="muted">× {pl.count}</span>
                </span>
                <span className="num">{money(pl.amount, cur)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      {/* Currency mix */}
      {x.currencies.length > 1 && (
        <Section title={t('ins_currencies')}>
          <div className="mix-bar" role="img" aria-label={t('ins_currencies')}>
            {x.currencies.map((c, i) => (
              <span key={c.currency} className={`mix-${i}`} style={{ width: `${Math.max(0, c.pct)}%` }} />
            ))}
          </div>
          <div className="legend small">
            {x.currencies.map((c, i) => (
              <span key={c.currency}>
                <i className={`mix-dot mix-${i}`} /> {c.currency} {c.pct}%
              </span>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}
