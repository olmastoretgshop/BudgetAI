'use client';

import { useEffect, useState } from 'react';
import { get } from '../api';
import { monthTitle } from '../format';
import { useApp } from '../store';
import { Done, Empty, Progress, Section, Spinner, useMoney } from '../ui';
import { DEFAULT_CATEGORIES, defaultCategoryName } from '@/lib/categories';
import { ISLAMIC_CATEGORIES } from '@/lib/islamic';
import type { Currency } from '@/lib/money';
import { CategoryIcon } from './parts';
import type { Member } from './Together';

/* Group analytics: friends and family each get their own numbers. */

type FriendsStats = {
  kind: 'friends';
  currency: Currency;
  total: number;
  bills: number;
  avgBill: number;
  biggest: { note: string; amount: number; paidBy: number } | null;
  settledTotal: number;
  monthly: { month: string; total: number }[];
  people: { memberId: number; paid: number; used: number; bills: number; diff: number }[];
  fairness: number | null;
  weekdays: number[];
  trips: { eventId: number; name: string; total: number; people: number; days: number; perPersonDay: number }[];
  gapPunctuality: { memberId: number; due: number; ontime: number; pct: number }[];
};
type FamilyStats = {
  kind: 'family';
  currency: Currency;
  monthly: { month: string; spent: number; income: number }[];
  perPerson: number;
  people: number;
  trends: { key: string; now: number; avg: number; change: number | null }[];
  recorders: { memberId: number; n: number }[];
  familyMoney: number;
  runwayDays: number | null;
  goals: { goalId: number; name: string; pct: number; perMonth: number; monthsLeft: number | null }[];
  pocket: { memberId: number; given: number; spent: number; balance: number }[];
  toyona: { year: number; given: number; received: number; items: number }[];
  household: { family: number; shared: number; sharers: number };
};

const WD = { en: ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'], ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], uz: ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'] };
/** For "Most money goes out on …" (Russian needs the accusative: «в среду»). */
export const WD_FULL = {
  en: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
  ru: ['понедельник', 'вторник', 'среду', 'четверг', 'пятницу', 'субботу', 'воскресенье'],
  uz: ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba'],
};
const short = (key: string, lang: string) => {
  const [y, m] = key.split('-').map(Number);
  return monthTitle(y, m, lang as 'uz' | 'ru' | 'en', false).slice(0, 3);
};

function MonthBars({ items, value, lang }: { items: { month: string }[]; value: (i: number) => number; lang: string }) {
  const max = Math.max(1, ...items.map((_, i) => value(i)));
  return (
    <>
      <div className="bars">
        {items.map((it, i) => (
          <div key={it.month} className="bar">
            <span style={{ height: `${Math.max(2, (value(i) / max) * 100)}%` }} />
          </div>
        ))}
      </div>
      <div className="bars-axis">
        {items.map((it) => (
          <span key={it.month}>{short(it.month, lang)}</span>
        ))}
      </div>
    </>
  );
}

export function GroupStatsTab({ circleId, members }: { circleId: number; members: Member[] }) {
  const { t, fail, version } = useApp();
  const [s, setS] = useState<FriendsStats | FamilyStats | null>(null);
  useEffect(() => {
    get<{ stats: FriendsStats | FamilyStats }>(`/circles/${circleId}/stats`)
      .then((r) => setS(r.stats))
      .catch(fail);
  }, [circleId, fail, version]);
  if (!s) return <Spinner />;
  const nameOf = (id: number) => members.find((m) => m.id === id)?.name ?? '—';
  return s.kind === 'friends' ? <FriendsView s={s} nameOf={nameOf} /> : <FamilyView s={s} nameOf={nameOf} t={t} />;
}

function FriendsView({ s, nameOf }: { s: FriendsStats; nameOf: (id: number) => string }) {
  const { t, lang } = useApp();
  const money = useMoney();
  const cur = s.currency;
  if (!s.bills) return <Empty icon="chart" text={t('gs_empty_friends')} />;
  const wd = WD[lang as 'en' | 'ru' | 'uz'] ?? WD.en;
  const maxWd = Math.max(1, ...s.weekdays);
  const topWd = s.weekdays.indexOf(Math.max(...s.weekdays));
  return (
    <div className="stack">
      <div className="tiles">
        <div className="tile">
          <span className="tile-label">{t('gs_total')}</span>
          <span className="tile-value">{money(s.total, cur)}</span>
          <span className="tile-sub">{s.bills === 1 ? t('gs_bills_one') : t('gs_bills_n', { n: s.bills })}</span>
        </div>
        <div className="tile">
          <span className="tile-label">{t('gs_avg_bill')}</span>
          <span className="tile-value">{money(s.avgBill, cur)}</span>
          <span className="tile-sub">{t('gs_settled', { amount: money(s.settledTotal, cur) })}</span>
        </div>
      </div>
      <Section title={t('gs_by_month')}>
        <div className="card stack-sm">
          <MonthBars items={s.monthly} value={(i) => s.monthly[i].total} lang={lang} />
        </div>
      </Section>
      <Section title={t('gs_who_pays')}>
        <div className="card stack-sm">
          {s.fairness !== null && (
            <>
              <div className="row-between">
                <span className="small">{t('gs_fairness')}</span>
                {s.fairness >= 90 ? <Done>{`${s.fairness}%`}</Done> : <span className="num">{s.fairness}%</span>}
              </div>
              <Progress pct={s.fairness} warn={s.fairness < 70} label={t('gs_fairness')} />
              <span className="muted tiny">{t('gs_fairness_hint')}</span>
            </>
          )}
          <ul className="mini-ops">
            {s.people.map((p) => (
              <li key={p.memberId}>
                <span>
                  {nameOf(p.memberId)} <span className="muted">· {t('gs_paid_used', { paid: money(p.paid, cur), used: money(p.used, cur) })}</span>
                </span>
                <span className={`num${p.diff > 0 ? ' is-income' : p.diff < 0 ? ' is-warn-text' : ''}`}>{(p.diff >= 0 ? '+' : '−') + money(Math.abs(p.diff), cur)}</span>
              </li>
            ))}
          </ul>
          {s.people[0] && <span className="small">{t('gs_top_payer', { name: nameOf(s.people[0].memberId), n: s.people[0].bills })}</span>}
          {s.biggest && <span className="muted small">{t('gs_biggest', { note: s.biggest.note, amount: money(s.biggest.amount, cur), name: nameOf(s.biggest.paidBy) })}</span>}
        </div>
      </Section>
      <Section title={t('gs_weekdays')}>
        <div className="card stack-sm">
          <div className="bars">
            {s.weekdays.map((v, i) => (
              <div key={i} className="bar">
                <span style={{ height: `${Math.max(2, (v / maxWd) * 100)}%` }} />
              </div>
            ))}
          </div>
          <div className="bars-axis">
            {wd.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          {s.weekdays[topWd] > 0 && <span className="small">{t('gs_wd_top', { day: (WD_FULL[lang as 'en' | 'ru' | 'uz'] ?? WD_FULL.en)[topWd] })}</span>}
        </div>
      </Section>
      {s.trips.length > 0 && (
        <Section title={t('gs_trips')}>
          <ul className="mini-ops">
            {s.trips.map((tr) => (
              <li key={tr.eventId}>
                <span>
                  {tr.name} <span className="muted">· {t('gs_trip_line', { n: tr.people, d: tr.days })}</span>
                </span>
                <span className="num">{t('gs_per_day', { amount: money(tr.perPersonDay, cur) })}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {s.gapPunctuality.length > 0 && (
        <Section title={t('gs_gap_ontime')}>
          <ul className="mini-ops">
            {s.gapPunctuality.map((g) => (
              <li key={g.memberId}>
                <span>{nameOf(g.memberId)}</span>
                <span className={`num${g.pct >= 90 ? ' is-income' : g.pct < 60 ? ' is-warn-text' : ''}`}>{t('gs_ontime', { pct: g.pct, n: g.ontime, of: g.due })}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
    </div>
  );
}

function FamilyView({ s, nameOf, t }: { s: FamilyStats; nameOf: (id: number) => string; t: ReturnType<typeof useApp>['t'] }) {
  const { lang } = useApp();
  const money = useMoney();
  const cur = s.currency;
  const cat = (k: string) => [...DEFAULT_CATEGORIES, ...ISLAMIC_CATEGORIES].find((c) => c.key === k);
  return (
    <div className="stack">
      <div className="tiles">
        <div className="tile">
          <span className="tile-label">{t('gs_per_person')}</span>
          <span className="tile-value">{money(s.perPerson, cur)}</span>
          <span className="tile-sub">{t('gs_people_n', { n: s.people })}</span>
        </div>
        <div className="tile">
          <span className="tile-label">{t('gs_fam_runway')}</span>
          <span className="tile-value">{s.runwayDays === null ? '—' : t('ins_days', { n: s.runwayDays })}</span>
          <span className="tile-sub">{money(s.familyMoney, cur)}</span>
        </div>
      </div>
      <Section title={t('gs_fam_months')}>
        <div className="card stack-sm">
          <MonthBars items={s.monthly} value={(i) => s.monthly[i].spent} lang={lang} />
          <ul className="mini-ops">
            {s.monthly
              .slice()
              .reverse()
              .slice(0, 3)
              .map((m) => (
                <li key={m.month}>
                  <span>{short(m.month, lang)}</span>
                  <span className="num">
                    −{money(m.spent, cur)} · <span className="is-income">+{money(m.income, cur)}</span>
                  </span>
                </li>
              ))}
          </ul>
        </div>
      </Section>
      {s.trends.length > 0 && (
        <Section title={t('gs_fam_trends')}>
          <div className="list">
            {s.trends.map((c) => {
              const d = cat(c.key);
              return (
                <div key={c.key} className="row">
                  <CategoryIcon icon={d?.icon ?? 'dots'} color={d?.color ?? 'var(--muted)'} />
                  <span className="row-main">
                    <span className="row-title">{d ? defaultCategoryName(d, lang) : c.key}</span>
                    <span className="row-sub">{t('gs_fam_trend_line', { now: money(c.now, cur), avg: money(c.avg, cur) })}</span>
                  </span>
                  <span className={`row-right num${c.change !== null && c.change > 0 ? ' is-warn-text' : ' is-income'}`}>{c.change === null ? '—' : `${c.change > 0 ? '+' : ''}${c.change}%`}</span>
                </div>
              );
            })}
          </div>
          <p className="muted tiny">{t('gs_fam_trends_hint')}</p>
        </Section>
      )}
      {(s.household.sharers > 0 || s.familyMoney !== 0) && (
        <Section title={t('gs_household')}>
          <div className="card stack-sm">
            <span className="tile-value">{money(s.household.family + s.household.shared, cur)}</span>
            <span className="small">{s.household.sharers > 0 ? t('gs_household_line', { family: money(s.household.family, cur), shared: money(s.household.shared, cur), n: s.household.sharers }) : t('gs_household_solo')}</span>
          </div>
        </Section>
      )}
      {s.recorders.length > 0 && (
        <Section title={t('gs_recorders')}>
          <ul className="mini-ops">
            {s.recorders.map((r) => (
              <li key={r.memberId}>
                <span>{nameOf(r.memberId)}</span>
                <span className="num">{t('gs_records_n', { n: r.n })}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {s.goals.length > 0 && (
        <Section title={t('gs_goal_pace')}>
          <div className="stack-sm">
            {s.goals.map((g) => (
              <div key={g.goalId} className="card stack-sm">
                <div className="row-between">
                  <strong>{g.name}</strong>
                  <span className="num">{Math.round(g.pct)}%</span>
                </div>
                <Progress pct={g.pct} label={g.name} />
                <span className="small">
                  {g.monthsLeft === 0 ? t('goal_reached') : g.monthsLeft === null ? t('gs_goal_stalled') : t('gs_goal_eta', { amount: money(g.perMonth, cur), n: g.monthsLeft })}
                </span>
              </div>
            ))}
          </div>
        </Section>
      )}
      {s.pocket.length > 0 && (
        <Section title={t('gs_pocket')}>
          <ul className="mini-ops">
            {s.pocket.map((p) => (
              <li key={p.memberId}>
                <span>
                  {nameOf(p.memberId)} <span className="muted">· {t('gs_pocket_line', { given: money(p.given, cur), spent: money(p.spent, cur) })}</span>
                </span>
                <span className="num">{money(p.balance, cur)}</span>
              </li>
            ))}
          </ul>
        </Section>
      )}
      {s.toyona.length > 0 && (
        <Section title={t('gs_toyona')}>
          <ul className="mini-ops">
            {s.toyona.map((y) => (
              <li key={y.year}>
                <span>{y.year}</span>
                <span className="num">
                  ↑ {money(y.given, cur)} · ↓ {money(y.received, cur)}
                  {y.items ? ` · 🎁 ${y.items}` : ''}
                </span>
              </li>
            ))}
          </ul>
          <p className="muted tiny">{t('gs_toyona_hint')}</p>
        </Section>
      )}
    </div>
  );
}
