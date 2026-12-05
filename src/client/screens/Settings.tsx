'use client';

import { useEffect, useState } from 'react';
import { patch, post } from '../api';
import { ApiError } from '../api';
import { useApp } from '../store';
import { EarlyAccessCard, EarlyBadge, useFeature } from './Features';
import type { Lang, Me } from '../types';
import { translator, type TKey } from '../i18n';
import { AmountField, Button, Field, FriendBadge, Row, Section, Segmented, Toggle } from '../ui';
import { Icon } from '../icons';
import { biometricAvailable } from '../telegram';
import { LangPicker } from './Gate';
import { ACCENTS, REWARD_ACCENTS } from '@/lib/categories';
import { CURRENCIES, minorToInput, parseAmountInput } from '@/lib/money';
import { APP_VERSION_CLIENT } from '../version';

export function Settings() {
  const { t, me, setMe, push, fail, toast, reloadData, bump, lang } = useApp();
  const feat = useFeature();
  const [income, setIncome] = useState(me?.monthlyIncomeMinor ? minorToInput(me.monthlyIncomeMinor) : '');
  const [manual, setManual] = useState(me?.planManualMinor ? minorToInput(me.planManualMinor) : '');
  const [savings, setSavings] = useState(String(me?.savingsPct ?? 10));
  const [canLock, setCanLock] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    biometricAvailable().then(setCanLock);
  }, []);

  if (!me) return null;
  const save = async (body: Record<string, unknown>) => {
    try {
      const r = await patch<{ me: Me }>('/me/settings', body);
      setMe(r.me);
      if (body.lang || body.mainCurrency) await reloadData();
      bump();
      // Toggles say which way they went; everything else says "Saved" (in the new language after a language change).
      const flag = Object.entries(body).find(([, v]) => typeof v === 'boolean');
      toast(flag ? (flag[1] ? t('turned_on') : t('turned_off')) : body.lang ? translator(body.lang as Lang)('saved') : t('saved'));
    } catch (err) {
      fail(err);
    }
  };
  const savePlan = async () => {
    const inc = income.trim() ? parseAmountInput(income) : null;
    const man = manual.trim() ? parseAmountInput(manual) : null;
    const pct = Number(savings);
    if ((income.trim() && !inc) || (manual.trim() && !man) || !Number.isInteger(pct) || pct < 0 || pct > 90) return toast(t('err_invalid'), { error: true });
    await save({ monthlyIncomeMinor: inc, planManualMinor: man, savingsPct: pct });
    toast(t('saved'));
  };
  const exportData = async () => {
    setExporting(true);
    try {
      await post('/me/export');
      toast(t('export_done'));
    } catch (err) {
      if (err instanceof ApiError && err.code === 'start_bot_first') toast(t('export_start_bot'), { error: true });
      else fail(err);
    } finally {
      setExporting(false);
    }
  };
  const rewards = me.invite?.rewards;
  // Locked rewards stay visible (with a lock): tapping one says how to get it.
  const lockedTap = (need: number) =>
    toast(need === 1 ? t('reward_needs_one') : t('reward_needs', { n: need }), { action: { label: t('reward_how'), onClick: () => push('invite') } });

  return (
    <div className="page page-form">
      <header className="page-head">
        <div>
          <h1 className="page-title">{t('settings_title')}</h1>
          <p className="muted small">
            {[me.firstName, me.lastName].filter(Boolean).join(' ')}
            {me.username ? ` · @${me.username}` : ''}
            {rewards?.level ? (
              <>
                {' '}
                <FriendBadge level={rewards.level} />
              </>
            ) : null}
          </p>
        </div>
      </header>

      <Section title={t('language')}>
        <LangPicker value={lang} onChange={(l) => save({ lang: l })} />
      </Section>

      <Section title={t('theme')}>
        <Segmented
          label={t('theme')}
          value={me.theme}
          onChange={(v) => save({ theme: v })}
          options={[
            { value: 'auto', label: t('theme_auto') },
            { value: 'light', label: t('theme_light') },
            { value: 'dark', label: t('theme_dark') },
          ]}
        />
        <div className="swatches" role="radiogroup" aria-label={t('accent')}>
          {ACCENTS.map((c) => (
            <button key={c} type="button" role="radio" aria-checked={(me.accent ?? ACCENTS[0]) === c} aria-label={c} className={`swatch${(me.accent ?? ACCENTS[0]) === c ? ' is-on' : ''}`} style={{ background: c }} onClick={() => save({ accent: c })} />
          ))}
          {REWARD_ACCENTS.map((c) =>
            rewards?.extraAccents ? (
              <button key={c} type="button" role="radio" aria-checked={me.accent === c} aria-label={c} className={`swatch${me.accent === c ? ' is-on' : ''}`} style={{ background: c }} onClick={() => save({ accent: c })} />
            ) : (
              <button key={c} type="button" aria-label={t('reward_needs_one')} className="swatch is-locked" style={{ background: c }} onClick={() => lockedTap(1)}>
                <Icon name="lock" size={14} />
              </button>
            ),
          )}
        </div>
        {!rewards?.extraAccents && <p className="muted tiny">{t('reward_locked_colours')}</p>}
        <div className="skin-row" role="radiogroup" aria-label={t('skin')}>
          <button type="button" role="radio" aria-checked={!me.skin} className={`skin-pick${!me.skin ? ' is-on' : ''}`} onClick={() => save({ skin: null })}>
            <span className="skin-dot skin-standard" />
            {t('skin_standard')}
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={me.skin === 'rishton'}
            className={`skin-pick${me.skin === 'rishton' ? ' is-on' : ''}${rewards?.rishton ? '' : ' is-locked'}`}
            onClick={() => (rewards?.rishton ? save({ skin: 'rishton', accent: null }) : lockedTap(5))}
          >
            <span className="skin-dot skin-rishton" />
            {t('skin_rishton')}
            {!rewards?.rishton && <Icon name="lock" size={14} />}
          </button>
        </div>
      </Section>

      <Section title={t('main_currency')}>
        <Segmented label={t('main_currency')} value={me.mainCurrency} onChange={(c) => save({ mainCurrency: c })} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />
      </Section>

      <Section title={t('show_in')}>
        <Segmented
          label={t('show_in')}
          value={me.displayCurrency ?? 'orig'}
          onChange={(c) => save({ displayCurrency: c === 'orig' ? null : c })}
          options={[{ value: 'orig', label: t('as_recorded') }, ...CURRENCIES.map((c) => ({ value: c, label: c }))]}
        />
        <p className="muted tiny">{t('show_in_hint')}</p>
        <div className="list">
          <Row icon="globe" title={t('rate_title')} sub={t(me.rateSource === 'global' ? 'rate_global' : me.rateSource === 'mine' ? 'rate_mine' : 'rate_cbu')} onClick={() => push('rates')} right="›" />
        </div>
      </Section>

      <Section title={t('plan_settings')}>
        <div className="card stack">
          <Field label={`${t('monthly_income')} (${me.mainCurrency})`}>{(id) => <AmountField id={id} value={income} onChange={setIncome} />}</Field>
          <Field label={t('savings_pct')}>
            {(id) => <input id={id} className="input" inputMode="numeric" maxLength={2} value={savings} onChange={(e) => setSavings(e.target.value.replace(/\D/g, ''))} />}
          </Field>
          <Field label={`${t('manual_plan')} (${t('optional')})`} hint={t('manual_plan_hint')}>
            {(id) => <AmountField id={id} value={manual} onChange={setManual} />}
          </Field>
          <Button onClick={savePlan}>{t('save')}</Button>
        </div>
        <div className="list">
          {feat('paydays') !== 'off' && <Row icon="cash" title={<>{t('pay_title')} <EarlyBadge k="paydays" /></>} sub={t(`pay_m_${me.payCfg?.mode ?? 'monthly'}` as TKey)} onClick={() => push('paydays')} right="›" />}
        </div>
      </Section>

      <Section title={t('manage')}>
        <div className="list">
          {feat('methods') !== 'off' && <Row icon="target" title={<>{t('method_title')} <EarlyBadge k="methods" /></>} sub={t(`m_${me.budgetMethod}` as TKey)} onClick={() => push('method')} right="›" />}
          <Row icon="home" title={t('home_edit')} onClick={() => push('home-edit')} right="›" />
          {feat('learn') !== 'off' && <Row icon="book" title={<>{t('learn_title')} <EarlyBadge k="learn" /></>} sub={t(me.learn?.tips === false ? 'tips_off' : 'tips_on')} onClick={() => push('learn')} right="›" />}
          <Row icon="wallet" title={t('accounts_manage')} onClick={() => push('accounts')} right="›" />
          <Row icon="tag" title={t('categories_manage')} onClick={() => push('categories')} right="›" />
          {feat('islamic') !== 'off' && <Row icon="moon" title={<>{t('isl_title')} <EarlyBadge k="islamic" /></>} sub={me.islamicEnabled ? t('turned_on') : t('isl_card_teaser')} onClick={() => push('islamic')} right="›" />}
          <Row icon="star" title={t('templates_manage')} onClick={() => push('templates')} right="›" />
          <Row icon="users" title={t('invite_friends')} sub={me.invite ? t('invite_left', { left: me.invite.left, limit: me.invite.limit }) : undefined} onClick={() => push('invite')} right="›" />
          {me.isOwner && <Row icon="shield" title={t('owner_panel')} onClick={() => push('owner')} right="›" />}
        </div>
      </Section>

      <Section title={t('notifications')}>
        <div className="list">
          <Toggle label={t('notify_budget')} checked={me.notifyBudget} onChange={(v) => save({ notifyBudget: v })} />
          <Toggle label={t('notify_recurring')} checked={me.notifyRecurring} onChange={(v) => save({ notifyRecurring: v })} />
          <Toggle label={t('notify_weekly')} checked={me.notifyWeekly} onChange={(v) => save({ notifyWeekly: v })} />
          <Toggle label={t('notify_debts')} checked={me.notifyDebts} onChange={(v) => save({ notifyDebts: v })} />
          <Toggle label={t('notify_groups')} checked={me.notifyGroups} onChange={(v) => save({ notifyGroups: v })} />
        </div>
      </Section>

      <Section title={t('privacy')}>
        <div className="list">
          <Toggle label={t('hide_amounts')} checked={me.hideAmounts} onChange={(v) => save({ hideAmounts: v })} />
          <Toggle label={t('app_lock')} hint={canLock ? t('app_lock_hint') : t('lock_unavailable')} checked={me.lockEnabled} disabled={!canLock && !me.lockEnabled} onChange={(v) => save({ lockEnabled: v })} />
        </div>
      </Section>

      <Section title={t('your_data')}>
        <div className="list">
          <Row icon="download" title={t('export_data')} onClick={exporting ? undefined : exportData} right={exporting ? '…' : '›'} />
          {feat('import') !== 'off' && <Row icon="upload" title={<>{t('import_title')} <EarlyBadge k="import" /></>} sub={t('import_row_sub')} onClick={() => push('import')} right="›" />}
          <Row icon="trash" title={t('delete_account')} danger onClick={() => push('delete-account')} right="›" />
        </div>
      </Section>

      <EarlyAccessCard />

      <Section title={t('ab_title')}>
        <div className="list">
          <Row icon="info" title={t('ab_title')} sub={t('ab_row_sub')} onClick={() => push('about')} right="›" />
          <Row icon="send" title={t('ab_feedback_btn')} sub={t('ab_feedback_row_sub')} onClick={() => push('feedback', { screen: 'settings' })} right="›" />
        </div>
      </Section>

      <p className="muted tiny center">{t('about', { version: APP_VERSION_CLIENT })}</p>
    </div>
  );
}
