'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { get, patch } from '../api';
import { dayKeyText, monthTitle } from '../format';
import { Icon } from '../icons';
import { useApp } from '../store';
import type { Home as HomeData, Me } from '../types';
import { Button, DisplayNote, Empty, IconButton, Money, Progress, Section, Spinner, useMoney } from '../ui';
import { CURRENCIES } from '@/lib/money';
import { ACCOUNT_ICON, OperationRow } from './parts';
import { TogetherSection } from './Together';
import { tashkentParts } from '@/lib/dates';
import type { TKey } from '../i18n';
import type { WidgetId } from '@/lib/budgeting';
import { ExtraWidget } from './Widgets';
import { Guide, TipCard } from './Learn';

export function Home() {
  const { t, me, setMe, push, setTab, version, fail, lang, toast } = useApp();
  const [home, setHome] = useState<HomeData | null>(null);
  const money = useMoney();

  const load = useCallback(async () => {
    try {
      const r = await get<{ home: HomeData }>('/home');
      setHome(r.home);
    } catch (err) {
      fail(err);
    }
  }, [fail]);
  useEffect(() => {
    load();
  }, [load, version]);

  // Tapping the currency button: as recorded → each other currency → back to as recorded.
  const cycleCurrency = async () => {
    if (!me) return;
    const order = [null, ...CURRENCIES.filter((c) => c !== me.mainCurrency)];
    const now = me.displayCurrency === me.mainCurrency ? null : me.displayCurrency;
    const next = order[(order.indexOf(now) + 1) % order.length];
    try {
      const r = await patch<{ me: Me }>('/me/settings', { displayCurrency: next });
      setMe(r.me);
      toast(next ? t('display_note', { c: next }) : t('as_recorded'));
    } catch (err) {
      fail(err);
    }
  };
  const toggleHide = async () => {
    if (!me) return;
    try {
      const r = await patch<{ me: Me }>('/me/settings', { hideAmounts: !me.hideAmounts });
      setMe(r.me);
    } catch (err) {
      fail(err);
    }
  };

  const raisePlan = async (extra: number) => {
    if (!me?.monthlyIncomeMinor) return;
    try {
      const r = await patch<{ me: Me }>('/me/settings', { monthlyIncomeMinor: me.monthlyIncomeMinor + extra });
      setMe(r.me);
      toast(t('plan_raised'));
      await load();
    } catch (err) {
      fail(err);
    }
  };

  if (!home || !me) return <Spinner />;
  const s = home.safe;
  const cur = me.mainCurrency;
  const now = tashkentParts(new Date());
  const stateKey: TKey = s.state === 'over' ? 'safe_over' : s.state === 'tight' ? 'safe_tight' : 'safe_ok';
  const sourceKey: TKey | null =
    home.payMode === 'irregular' && !me.planManualMinor && s.planSource === 'manual'
      ? 'plan_irregular'
      : s.planSource === 'income' ? 'plan_from_income' : s.planSource === 'last_month_income' ? 'plan_from_last_month' : s.planSource === 'avg_spending' ? 'plan_from_avg' : s.planSource === 'manual' ? 'plan_manual' : null;
  const multiCurrency = home.accounts.some((a) => a.currency !== cur);

  const blocks: Partial<Record<WidgetId, ReactNode>> = {
    balance: (
    <>
      {/* What a money app shows first: how much money you have (Click, Payme, Revolut…). */}
      <section className="hero card" aria-labelledby="total-title">
        <h2 id="total-title" className="hero-label">{t('total_balance')}</h2>
        <p className="hero-amount">
          <Money minor={home.totalMinor} currency={cur} />
        </p>
        <p className="hero-sub">
          {t('across_accounts', { n: home.accounts.length })}
          {multiCurrency && home.ratesDay ? ` · ${t('rates_of', { date: dayKeyText(home.ratesDay, lang) })}` : ''}
        </p>
        <div className="tiles">
          <div className="tile">
            <span className="tile-label">{t('month_income')}</span>
            <span className="tile-value is-income">
              <Money minor={home.monthIncomeMinor} currency={cur} sign />
            </span>
          </div>
          <div className="tile">
            <span className="tile-label">{t('month_expense')}</span>
            <span className="tile-value">{home.monthExpenseMinor ? `−${money(home.monthExpenseMinor, cur)}` : money(0, cur)}</span>
          </div>
        </div>
      </section>
    </>
  ),
    safe: (
    <>
      {/* The daily plan: a guide, second. */}
      <section className="card safe-card" aria-labelledby="safe-title">
        {s.state === 'none' ? (
          <>
            <h2 id="safe-title" className="safe-title">{t('safe_none_title')}</h2>
            <p className="muted small">{t('safe_none_text')}</p>
            <Button small kind="secondary" icon="target" onClick={() => push('settings')}>
              {t('set_plan')}
            </Button>
          </>
        ) : (
          <>
            <div className="hero-top">
              <h2 id="safe-title" className="safe-title">{t('safe_today')}</h2>
              <span className={`badge badge-${s.state}`}>
                <Icon name={s.state === 'over' ? 'alert' : s.state === 'tight' ? 'info' : 'check'} size={14} />
                {t(stateKey)}
              </span>
            </div>
            <p className="safe-amount">
              <Money minor={s.dailyMinor} currency={cur} />
            </p>
            <p className={`small${s.leftTodayMinor < 0 ? ' is-warn-text' : ' muted'}`}>{t('left_today', { amount: money(s.leftTodayMinor, cur) })}</p>
            <Progress pct={s.progressPct} warn={s.state === 'over'} label={t('month_plan', { amount: money(s.planMinor, cur) })} />
            <div className="hero-foot">
              <span>{t(s.nextPayDay ? 'spent_period' : 'spent_month', { amount: money(s.spentMonthMinor, cur) })}</span>
              <span>{t(s.nextPayDay ? 'period_plan' : 'month_plan', { amount: money(s.planMinor, cur) })}</span>
            </div>
            <p className="hero-note">
              {s.nextPayDay ? t('until_pay_day', { date: dayKeyText(s.nextPayDay, lang), n: s.daysLeft }) : t('days_left', { n: s.daysLeft })}
              {sourceKey ? ` · ${t(sourceKey, { pct: me.savingsPct })}` : ''}
            </p>
            {s.committedMinor > 0 && <p className="hero-note">{t('committed', { amount: money(s.committedMinor, cur) })}</p>}
            {s.suggestRaiseMinor && s.suggestRaiseMinor > 0 && (
              <div className="notice">
                <span>{t('raise_plan', { amount: money(s.suggestRaiseMinor, cur) })}</span>
                <Button small onClick={() => raisePlan(s.suggestRaiseMinor ?? 0)}>
                  {t('raise_yes')}
                </Button>
              </div>
            )}
          </>
        )}
      </section>
    </>
  ),
    accounts: (
    <>
      <Section
        title={t('accounts')}
        action={
          <button type="button" className="link" onClick={() => push('accounts')}>
            {t('edit')}
          </button>
        }
      >
        <div className="accounts-strip">
          {home.accounts.map((a) => (
            <button type="button" key={a.id} className="account-chip" onClick={() => push('account', { id: a.id })}>
              <span className="account-chip-top">
                <Icon name={ACCOUNT_ICON[a.kind] ?? 'wallet'} size={16} />
                <span>{a.name}</span>
              </span>
              <span className="account-chip-amount">
                <Money minor={a.balanceMinor} currency={a.currency} />
              </span>
            </button>
          ))}
          <button type="button" className="account-chip account-add" onClick={() => push('account')} aria-label={t('acc_new')}>
            <Icon name="plus" size={20} />
          </button>
        </div>
        {(home.missingRates || home.totalMissingRates) && <p className="muted small">{t('rates_missing')}</p>}
      </Section>
    </>
  ),
    groups: (
    <>
      <TogetherSection />
    </>
  ),
    recent: (
    <>
      <Section
        title={t('recent')}
        action={
          home.recent.length > 0 ? (
            <button type="button" className="link" onClick={() => setTab('history')}>
              {t('see_all')}
            </button>
          ) : undefined
        }
      >
        {home.recent.length === 0 ? (
          <Empty icon="list" title={t('no_ops_title')} text={t('no_ops_text')} />
        ) : (
          <div className="list">
            {home.recent.map((op) => (
              <OperationRow key={op.id} op={op} />
            ))}
          </div>
        )}
      </Section>
    </>
  ),
  };

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{monthTitle(now.year, now.month, lang)}</h1>
        <div className="head-actions">
          <button type="button" className={`cur-switch${me.displayCurrency ? ' is-on' : ''}`} aria-label={t('switch_currency_a')} onClick={cycleCurrency}>
            {me.displayCurrency ?? me.mainCurrency}
          </button>
          <IconButton icon={me.hideAmounts ? 'eye-off' : 'eye'} label={t(me.hideAmounts ? 'show_amounts_a' : 'hide_amounts_a')} onClick={toggleHide} />
          <IconButton icon="settings" label={t('settings_a')} onClick={() => push('settings')} />
        </div>
      </header>
      <DisplayNote />
      <Guide screen="home" />
      {home.tip && <TipCard tip={home.tip} />}

      {home.widgets.map((w) => (
        <div key={w} className="home-widget">
          {blocks[w] ?? <ExtraWidget id={w} data={home.extras[w]} />}
        </div>
      ))}
      {home.widgets.length === 0 && <p className="muted small center-pad">{t('home_empty')}</p>}
      <Button kind="ghost" full icon="settings" onClick={() => push('home-edit')}>
        {t('home_edit')}
      </Button>
    </div>
  );
}
