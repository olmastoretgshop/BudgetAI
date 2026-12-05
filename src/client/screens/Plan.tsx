'use client';

import { useEffect, useState } from 'react';
import { get } from '../api';
import { dayKeyText } from '../format';
import { Icon } from '../icons';
import { useApp, useLookups } from '../store';
import { EarlyBadge, useFeature } from './Features';
import type { PlanData } from '../types';
import { Button, DisplayNote, Done, Empty, Progress, Row, Section, Spinner, useMoney } from '../ui';
import type { TKey } from '../i18n';
import { openMethod } from './Budgeting';
import { IslamicCard } from './Islamic';
import { CategoryIcon } from './parts';
import { Guide, HelpButton } from './Learn';

export function PlanScreen() {
  const { t, lang, version, fail, push, me } = useApp();
  const feat = useFeature();
  const { category } = useLookups();
  const money = useMoney();
  const [plan, setPlan] = useState<PlanData | null>(null);

  useEffect(() => {
    get<PlanData>('/plan').then(setPlan).catch(fail);
  }, [version, fail]);

  if (!plan || !me) return <Spinner />;
  const cur = me.mainCurrency;
  const addBtn = (label: string, screen: string) => (
    <button type="button" className="link" onClick={() => push(screen)}>
      + {label}
    </button>
  );

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{t('plan_title')}</h1>
        <div className="head-actions">
          <button type="button" className="icon-btn" aria-label={t('templates_manage')} onClick={() => push('templates')}>
            <Icon name="star" size={20} />
          </button>
          <HelpButton screen="plan" />
        </div>
      </header>
      <DisplayNote />
      <Guide screen="plan" />
      {feat('methods') !== 'off' && (
      <button type="button" className="card card-btn method-strip" onClick={() => push('method')}>
        <span className="row-line">
          <span className="row-line-main">
            <Icon name="target" size={18} />
            <span>
              <span className="muted tiny">{t('method_title')}</span>
              <br />
              <strong>{t(`m_${me.budgetMethod}` as TKey)}</strong>
            </span>
          </span>
          <span className="link small">{t('edit')} ›</span>
        </span>
      </button>
      )}
      {me.budgetMethod !== 'safe' && feat('methods') !== 'off' && (
        <Button small kind="secondary" icon="chart" onClick={() => openMethod(push, me.budgetMethod)}>
          {t('method_open')}: {t(`m_${me.budgetMethod}` as TKey)}
        </Button>
      )}
      {feat('islamic') !== 'off' && <IslamicCard />}

      <Section title={t('budgets')} action={addBtn(t('add'), 'budget')}>
        {plan.budgets.length === 0 ? (
          <Empty icon="target" text={t('plan_empty_budgets')} />
        ) : (
          <div className="stack-sm">
            {plan.budgets.map((b) => {
              const c = category(b.categoryId);
              const over = b.spentMinor > b.amountMinor;
              return (
                <button key={b.id} type="button" className="card card-btn" onClick={() => push('budget', { id: b.id })}>
                  <div className="row-line">
                    <span className="row-line-main">
                      <CategoryIcon icon={c?.icon ?? 'dots'} color={c?.color ?? 'var(--muted)'} size={18} />
                      {c?.name ?? '—'}
                    </span>
                    <span className="num">
                      {money(b.spentMinor, cur)} <span className="muted">/ {money(b.amountMinor, cur)}</span>
                    </span>
                  </div>
                  <Progress pct={b.pct} warn={over} label={c?.name ?? ''} />
                  <span className={`small${over ? ' is-warn-text' : ' muted'}`}>
                    {over ? (
                      <>
                        <Icon name="alert" size={14} /> {t('budget_over', { amount: money(b.spentMinor - b.amountMinor, cur) })}
                      </>
                    ) : (
                      t('budget_left', { amount: money(b.amountMinor - b.spentMinor, cur), pct: Math.round(b.pct) })
                    )}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </Section>

      <Section title={t('recurring')} action={addBtn(t('add'), 'recurring')}>
        {plan.recurring.length === 0 ? (
          <Empty icon="repeat" text={t('plan_empty_recurring')} />
        ) : (
          <div className="list">
            {plan.recurring.map((r) => (
              <button key={r.id} type="button" className="op-row" onClick={() => push('recurring', { id: r.id })}>
                <span className="date-badge">
                  <strong>{r.nextDate.slice(8)}</strong>
                  <span>{dayKeyText(r.nextDate, lang).replace(/^\d+[-\s]?/, '').slice(0, 3)}</span>
                </span>
                <span className="op-main">
                  <span className="op-title">{r.note}</span>
                  <span className="op-sub">
                    {r.active ? t('rec_day', { n: r.dayOfMonth }) : t('rec_paused')} · {t(r.mode === 'auto' ? 'rec_auto' : 'rec_confirm')}
                  </span>
                </span>
                <span className={`op-amount${r.type === 'income' ? ' is-income' : ''}`}>{(r.type === 'income' ? '+' : '−') + money(r.amountMinor, r.currency)}</span>
              </button>
            ))}
          </div>
        )}
      </Section>

      <Section title={t('goals')} action={addBtn(t('add'), 'goal')}>
        {plan.goals.filter((g) => !g.archived).length === 0 ? (
          <Empty icon="flag" text={t('plan_empty_goals')} />
        ) : (
          <div className="grid-2">
            {plan.goals
              .filter((g) => !g.archived)
              .map((g) => (
                <button key={g.id} type="button" className="card card-btn" onClick={() => push('goal', { id: g.id })}>
                  <span className="muted small">{g.name}</span>
                  <span className="tile-value">{Math.round(g.pct)}%</span>
                  <Progress pct={g.pct} label={g.name} />
                  <span className="muted tiny">{t('goal_saved', { saved: money(g.savedMinor, g.currency), target: money(g.targetMinor, g.currency) })}</span>
                  {g.pct >= 100 ? <Done>{t('goal_reached')}</Done> : <span className="muted tiny">{g.etaMonths ? t('goal_eta', { n: g.etaMonths }) : ' '}</span>}
                </button>
              ))}
          </div>
        )}
      </Section>

      <Section title={t('debts')} action={addBtn(t('add'), 'debt')}>
        {plan.debts.length === 0 ? (
          <Empty icon="handshake" text={t('plan_empty_debts')} />
        ) : (
          <>
            <div className="grid-2">
              {(['owed_to_me', 'i_owe'] as const).map((dir) => {
                const open = plan.debts.filter((d) => d.direction === dir && !d.settledAt);
                const byCur = new Map<string, number>();
                for (const d of open) byCur.set(d.currency, (byCur.get(d.currency) ?? 0) + d.remainingMinor);
                return (
                  <div key={dir} className="card">
                    <span className="muted small">{t(dir)}</span>
                    <span className="tile-value">{byCur.size ? [...byCur.entries()].map(([c, v]) => money(v, c as typeof cur)).join(' · ') : money(0, cur)}</span>
                    <span className="muted tiny">{open.length}</span>
                  </div>
                );
              })}
            </div>
            <div className="list">
              {plan.debts.map((d) => (
                <button key={d.id} type="button" className="op-row" onClick={() => push('debt', { id: d.id })}>
                  <span className="op-icon">
                    <Icon name={d.direction === 'owed_to_me' ? 'arrow-down' : 'arrow-up'} size={18} />
                  </span>
                  <span className="op-main">
                    <span className="op-title">{d.person}</span>
                    <span className="op-sub">
                      {t(d.direction)}
                      {d.dueDate ? ` · ${dayKeyText(d.dueDate, lang)}` : ''}
                    </span>
                  </span>
                  {d.settledAt && <Done>{t('debt_settled')}</Done>}
                  <span className={`op-amount${d.settledAt ? ' muted' : ''}`}>{money(d.settledAt ? d.amountMinor : d.remainingMinor, d.currency)}</span>
                </button>
              ))}
            </div>
          </>
        )}
      </Section>

      {feat('learn') !== 'off' && (
      <button type="button" className="card card-btn learn-strip" onClick={() => push('learn')}>
        <span className="row-line">
          <span className="row-line-main">
            <Icon name="book" size={18} />
            <span>
              <strong>{t('learn_title')}</strong>
              <br />
              <span className="muted tiny">{t('learn_strip')}</span>
            </span>
          </span>
          <span className="link small">›</span>
        </span>
      </button>
      )}

      <Section title={t('k_tools')}>
        <div className="list">
          {feat('loans') !== 'off' && <Row icon="percent" title={<>{t('ln_title')} <EarlyBadge k="loans" /></>} sub={t('ln_row_sub')} onClick={() => push('loans')} right="›" />}
          {feat('wealth') !== 'off' && <Row icon="chart" title={<>{t('nw_title')} <EarlyBadge k="wealth" /></>} sub={t('nw_row_sub')} onClick={() => push('wealth')} right="›" />}
          {feat('calendar') !== 'off' && <Row icon="calendar" title={<>{t('cal_title')} <EarlyBadge k="calendar" /></>} sub={t('cal_row_sub')} onClick={() => push('calendar')} right="›" />}
          {feat('utilities') !== 'off' && <Row icon="bolt" title={<>{t('ut_title')} <EarlyBadge k="utilities" /></>} sub={t('ut_row_sub')} onClick={() => push('utilities')} right="›" />}
          {feat('subscriptions') !== 'off' && <Row icon="repeat" title={<>{t('sub_title')} <EarlyBadge k="subscriptions" /></>} sub={t('sub_row_sub')} onClick={() => push('subscriptions')} right="›" />}
          {feat('reviews') !== 'off' && <Row icon="star" title={<>{t('rv_title')} <EarlyBadge k="reviews" /></>} sub={t('rv_row_sub')} onClick={() => push('review')} right="›" />}
        </div>
      </Section>

      <Section title={t('tools_title')}>
        <div className="list">
          {feat('tools') !== 'off' && <Row icon="calendar" title={<>{t('w_bigcosts')} <EarlyBadge k="tools" /></>} sub={t('big_intro')} onClick={() => push('bigcosts')} right="›" />}
          {feat('tools') !== 'off' && <Row icon="gift" title={<>{t('w_wishes')} <EarlyBadge k="tools" /></>} sub={t('wish_intro')} onClick={() => push('wishes')} right="›" />}
          {feat('tools') !== 'off' && <Row icon="star" title={<>{t('w_challenges')} <EarlyBadge k="tools" /></>} sub={t('ch_week52')} onClick={() => push('challenges')} right="›" />}
          {feat('tools') !== 'off' && <Row icon="trend" title={<>{t('w_debtplan')} <EarlyBadge k="tools" /></>} sub={t('dp_avalanche_d')} onClick={() => push('debtplan')} right="›" />}
          {feat('learn') !== 'off' && <Row icon="percent" title={t('calc_title')} sub={t('calc_loan')} onClick={() => push('calc', { kind: 'loan' })} right="›" />}
        </div>
      </Section>

      <Button kind="secondary" icon="star" full onClick={() => push('templates')}>
        {t('templates_manage')}
      </Button>
    </div>
  );
}
