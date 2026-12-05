'use client';

import { useCallback, useEffect, useState } from 'react';
import { get, patch } from '../api';
import { dateText } from '../format';
import { Icon } from '../icons';
import { useApp } from '../store';
import type { Me } from '../types';
import { Button, Done, Field, Progress, Section, Segmented, Spinner, Toggle, useMoney } from '../ui';
import { HIJRI_MONTHS } from '@/lib/hijri';
import { GIVING_KEYS, ISLAMIC_CATEGORIES, NISAB_GRAMS } from '@/lib/islamic';
import { defaultCategoryName } from '@/lib/categories';
import { minorToInput, parseAmountInput, type Currency } from '@/lib/money';
import { CategoryIcon } from './parts';

/*
 * Islamic finance — only in Puldon. Zakat with today's nisab, giving (sadaqa, ehson, hadya, fitr, fidya,
 * kafforat, qurbonlik, nazr), fitr and fidya for the household, riba clean-up, the Hijri calendar.
 * Private to the person: never shown to family or friends.
 */

type Overview = {
  settings: {
    enabled: boolean;
    nisabBasis: 'gold' | 'silver' | 'official';
    zakatDate: string | null;
    goldGrams: number;
    silverGrams: number;
    otherAssetsMinor: number;
    householdSize: number | null;
    fitrPerPersonMinor: number | null;
    fidyaPerDayMinor: number | null;
    fidyaDays: number;
    sadaqaMonthlyMinor: number | null;
    reminders: boolean;
  };
  currency: Currency;
  hijri: { year: number; month: number; day: number };
  upcoming: Record<'ramadan' | 'eidFitr' | 'eidAdha', { date: string; days: number } | null>;
  metals: { day: string; goldGram: number | null; silverGram: number | null } | null;
  zakat: { nisab: number | null; cash: number; gold: number; goldItems?: number; silver: number; other: number; receivable: number; payable: number; net: number; due: number; paid: number; left: number; cycle: { start: string; next: string; daysLeft: number } | null };
  giving: { since: string; byKey: Record<string, number>; total: number };
  sadaqaMonth: { goal: number | null; given: number };
  fitr: { household: number; familySize: number | null; perPerson: number | null; total: number | null; paid: number };
  fidya: { days: number; perDay: number | null; total: number | null; paid: number };
  riba: { interest: number; givenAway: number; left: number };
  official: { year: number; url: string; date: string; nisabMain: number | null } | null;
  nisabBasisUsed: 'gold' | 'silver' | 'official';
};

const dayDate = (k: string) => new Date(`${k}T12:00:00+05:00`);
const num = (s: string) => {
  const n = Number(s.replace(/\s/g, '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
};

export function IslamicScreen() {
  const { t, lang, me, setMe, push, fail, toast, version, reloadData, bump } = useApp();
  const money = useMoney(true);
  const [o, setO] = useState<Overview | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [f, setF] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const r = (await get<{ islamic: Overview }>('/islamic')).islamic;
      setO(r);
      const s = r.settings;
      setF({
        zakatDate: s.zakatDate ?? '',
        gold: s.goldGrams ? String(s.goldGrams) : '',
        silver: s.silverGrams ? String(s.silverGrams) : '',
        other: s.otherAssetsMinor ? minorToInput(s.otherAssetsMinor) : '',
        household: s.householdSize ? String(s.householdSize) : '',
        fitr: s.fitrPerPersonMinor ? minorToInput(s.fitrPerPersonMinor) : '',
        fidya: s.fidyaPerDayMinor ? minorToInput(s.fidyaPerDayMinor) : '',
        fidyaDays: s.fidyaDays ? String(s.fidyaDays) : '',
        sadaqa: s.sadaqaMonthlyMinor ? minorToInput(s.sadaqaMonthlyMinor) : '',
      });
    } catch (err) {
      fail(err);
    }
  }, [fail]);
  useEffect(() => {
    load();
  }, [load, version]);

  const save = async (key: string, body: Record<string, unknown>, okText: string) => {
    if (busy) return;
    setBusy(key);
    try {
      await patch('/islamic', body);
      if (body.enabled !== undefined) {
        const r = await get<{ me: Me }>('/me');
        setMe(r.me);
        await reloadData();
      }
      bump();
      toast(okText);
      await load();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };

  if (!o || !me) return <Spinner />;
  const cur = o.currency;
  const s = o.settings;
  const months = HIJRI_MONTHS[lang as 'uz' | 'ru' | 'en'] ?? HIJRI_MONTHS.en;
  const give = (key: string, amountMinor?: number, note?: string) => push('add', { type: 'expense', categoryKey: key, amountMinor, note });
  const catName = (key: string) => {
    const c = ISLAMIC_CATEGORIES.find((x) => x.key === key)!;
    return defaultCategoryName(c, lang);
  };
  const set = (k: string) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });

  const header = (
    <div className="card stack-sm isl-head">
      <span className="muted small">{t('isl_today_hijri')}</span>
      <strong className="tile-value">
        {o.hijri.day} {months[o.hijri.month - 1]} {o.hijri.year}
      </strong>
      <div className="chips">
        {(['ramadan', 'eidFitr', 'eidAdha'] as const).map((k) => {
          const u = o.upcoming[k];
          if (!u) return null;
          return (
            <span key={k} className="chip">
              <Icon name="moon" size={14} /> {t(`isl_${k}` as never)}: {u.days === 0 ? t('isl_today') : t('isl_in_days', { n: u.days })}
            </span>
          );
        })}
      </div>
      <span className="muted tiny">{t('isl_moon_note')}</span>
    </div>
  );

  if (!s.enabled) {
    return (
      <div className="page page-form">
        <h1 className="page-title">{t('isl_title')}</h1>
        {header}
        <div className="card stack">
          <span className="together-icon big">
            <Icon name="moon" size={28} />
          </span>
          <strong>{t('isl_intro_title')}</strong>
          <ul className="isl-list">
            {(['isl_intro_1', 'isl_intro_2', 'isl_intro_3', 'isl_intro_4', 'isl_intro_5'] as const).map((k) => (
              <li key={k}>
                <Icon name="check" size={16} /> {t(k)}
              </li>
            ))}
          </ul>
          <span className="muted small">{t('isl_private')}</span>
          <Button full busy={busy === 'on'} onClick={() => save('on', { enabled: true }, t('isl_on_toast'))}>
            {t('isl_turn_on')}
          </Button>
        </div>
      </div>
    );
  }

  const z = o.zakat;
  const above = z.nisab !== null && z.net >= z.nisab;
  const sadaqaPct = o.sadaqaMonth.goal ? Math.min(100, (o.sadaqaMonth.given / o.sadaqaMonth.goal) * 100) : 0;

  return (
    <div className="page page-form">
      <h1 className="page-title">{t('isl_title')}</h1>
      {header}

      {/* ── Zakat ── */}
      <Section title={t('isl_zakat')}>
        <div className="card stack-sm">
          <div className="row-between">
            <span className="muted small">{t('isl_zakat_due')}</span>
            {z.nisab === null ? <span className="muted tiny">{t('isl_no_prices')}</span> : above ? <Done>{t('isl_above_nisab')}</Done> : <span className="badge">{t('isl_below_nisab')}</span>}
          </div>
          <span className="tile-value">{money(z.due, cur)}</span>
          {z.due > 0 && (
            <>
              <Progress pct={z.due ? (z.paid / z.due) * 100 : 0} label={t('isl_zakat')} />
              <span className="small">{z.left === 0 ? <Done>{t('isl_zakat_paid_all')}</Done> : t('isl_paid_left', { paid: money(z.paid, cur), left: money(z.left, cur) })}</span>
              {z.left > 0 && (
                <Button icon="moon" onClick={() => give('zakat', z.left)}>
                  {t('isl_give_zakat')}
                </Button>
              )}
            </>
          )}
          {z.cycle && <span className="muted small">{t('isl_next_zakat', { date: dateText(dayDate(z.cycle.next), lang), n: z.cycle.daysLeft })}</span>}
          <ul className="mini-ops">
            <li>
              <span>{t('isl_z_cash')}</span>
              <span className="num">{money(z.cash, cur)}</span>
            </li>
            {z.gold - (z.goldItems ?? 0) > 0 && (
              <li>
                <span>{t('isl_z_gold', { g: s.goldGrams })}</span>
                <span className="num">{money(z.gold - (z.goldItems ?? 0), cur)}</span>
              </li>
            )}
            {(z.goldItems ?? 0) > 0 && (
              <li>
                <span>{t('isl_z_gold_items')}</span>
                <span className="num">{money(z.goldItems ?? 0, cur)}</span>
              </li>
            )}
            {z.silver > 0 && (
              <li>
                <span>{t('isl_z_silver', { g: s.silverGrams })}</span>
                <span className="num">{money(z.silver, cur)}</span>
              </li>
            )}
            {z.other > 0 && (
              <li>
                <span>{t('isl_z_other')}</span>
                <span className="num">{money(z.other, cur)}</span>
              </li>
            )}
            {z.receivable > 0 && (
              <li>
                <span>{t('isl_z_receivable')}</span>
                <span className="num">{money(z.receivable, cur)}</span>
              </li>
            )}
            {z.payable > 0 && (
              <li>
                <span>{t('isl_z_payable')}</span>
                <span className="num">−{money(z.payable, cur)}</span>
              </li>
            )}
            <li className="isl-total">
              <span>{t('isl_z_net')}</span>
              <span className="num">{money(z.net, cur)}</span>
            </li>
            <li>
              <span>{o.nisabBasisUsed === 'official' && o.official ? t('isl_nisab_official', { year: o.official.year }) : t('isl_z_nisab', { g: NISAB_GRAMS[o.nisabBasisUsed === 'silver' ? 'silver' : 'gold'], metal: t(o.nisabBasisUsed === 'silver' ? 'isl_silver' : 'isl_gold') })}</span>
              <span className="num">{z.nisab !== null ? money(z.nisab, cur) : '—'}</span>
            </li>
          </ul>
          {o.official && (
            <span className="muted tiny">
              {t('isl_official_src', { year: o.official.year, date: o.official.date })}{' '}
              <a href={o.official.url} target="_blank" rel="noreferrer">
                {t('isl_official_link')}
              </a>
            </span>
          )}
          {s.nisabBasis === 'official' && !o.official && <span className="muted tiny">{t('isl_official_missing')}</span>}
          {o.metals && <span className="muted tiny">{t('isl_prices', { gold: o.metals.goldGram ? money(o.metals.goldGram, cur) : '—', silver: o.metals.silverGram ? money(o.metals.silverGram, cur) : '—', date: dateText(dayDate(o.metals.day), lang) })}</span>}
        </div>
        <div className="card stack-sm">
          <strong>{t('isl_zakat_setup')}</strong>
          <Field label={t('isl_nisab_basis')} hint={t('isl_nisab_hint')}>
            {() => <Segmented label={t('isl_nisab_basis')} value={s.nisabBasis} onChange={(b) => save('basis', { nisabBasis: b }, t('saved'))} options={[{ value: 'official' as const, label: t('isl_official_short') }, { value: 'gold' as const, label: t('isl_gold_85') }, ...(s.nisabBasis === 'silver' ? [{ value: 'silver' as const, label: t('isl_silver_595') }] : [])]} />}
          </Field>
          <Field label={t('isl_zakat_date')} hint={t('isl_zakat_date_hint')}>{(id) => <input id={id} type="date" className="input" value={f.zakatDate ?? ''} onChange={set('zakatDate')} />}</Field>
          <div className="grid-2">
            <Field label={t('isl_gold_g')} hint={t('isl_gold_items_h')}>{(id) => <input id={id} className="input" inputMode="decimal" value={f.gold ?? ''} placeholder="0" onChange={set('gold')} />}</Field>
            <Field label={t('isl_silver_g')}>{(id) => <input id={id} className="input" inputMode="decimal" value={f.silver ?? ''} placeholder="0" onChange={set('silver')} />}</Field>
          </div>
          <Field label={`${t('isl_other_assets')} (${cur})`} hint={t('isl_other_hint')}>{(id) => <input id={id} className="input" inputMode="decimal" value={f.other ?? ''} placeholder="0" onChange={set('other')} />}</Field>
          <Button
            busy={busy === 'zakat'}
            onClick={() => save('zakat', { zakatDate: f.zakatDate || null, goldGrams: num(f.gold ?? ''), silverGrams: num(f.silver ?? ''), otherAssetsMinor: parseAmountInput(f.other ?? '') ?? 0 }, t('isl_zakat_saved'))}
          >
            {t('save')}
          </Button>
        </div>
      </Section>

      {/* ── Giving ── */}
      <Section title={t('isl_giving')}>
        <p className="muted small">{t('isl_giving_since', { date: dateText(dayDate(o.giving.since), lang), total: money(o.giving.total, cur) })}</p>
        <div className="card stack-sm">
          <div className="row-between">
            <strong>{t('isl_sadaqa_goal')}</strong>
            {o.sadaqaMonth.goal && o.sadaqaMonth.given >= o.sadaqaMonth.goal ? <Done>{t('isl_goal_met')}</Done> : null}
          </div>
          {o.sadaqaMonth.goal ? (
            <>
              <Progress pct={sadaqaPct} label={t('isl_sadaqa_goal')} />
              <span className="small">{t('isl_goal_line', { given: money(o.sadaqaMonth.given, cur), goal: money(o.sadaqaMonth.goal, cur) })}</span>
            </>
          ) : (
            <span className="muted small">{t('isl_goal_none')}</span>
          )}
          <div className="row-input">
            <input className="input" inputMode="decimal" value={f.sadaqa ?? ''} placeholder={t('isl_goal_ph')} onChange={set('sadaqa')} aria-label={t('isl_sadaqa_goal')} />
            <Button small kind="secondary" busy={busy === 'goal'} onClick={() => save('goal', { sadaqaMonthlyMinor: parseAmountInput(f.sadaqa ?? '') }, t('saved'))}>
              {t('save')}
            </Button>
          </div>
        </div>
        <div className="list">
          {GIVING_KEYS.map((k) => {
            const c = ISLAMIC_CATEGORIES.find((x) => x.key === k)!;
            return (
              <div key={k} className="row">
                <CategoryIcon icon={c.icon} color={c.color} />
                <span className="row-main">
                  <span className="row-title">{catName(k)}</span>
                  <span className="row-sub">{t(`isl_about_${k}` as never)}</span>
                </span>
                <span className="row-right row-actions">
                  <span className="num">{money(o.giving.byKey[k] ?? 0, cur)}</span>
                  <Button small kind="secondary" onClick={() => give(k)}>
                    {t('isl_give')}
                  </Button>
                </span>
              </div>
            );
          })}
        </div>
      </Section>

      {/* ── Fitr and fidya ── */}
      <Section title={t('isl_fitr_fidya')}>
        <div className="card stack-sm">
          <strong>{catName('fitr')}</strong>
          <span className="muted small">{t('isl_fitr_hint')}</span>
          <div className="grid-2">
            <Field label={t('isl_household')} hint={o.fitr.familySize ? t('isl_household_family', { n: o.fitr.familySize }) : undefined}>
              {(id) => <input id={id} className="input" inputMode="numeric" value={f.household ?? ''} placeholder={String(o.fitr.household)} onChange={set('household')} />}
            </Field>
            <Field label={`${t('isl_per_person')} (${cur})`}>{(id) => <input id={id} className="input" inputMode="decimal" value={f.fitr ?? ''} placeholder="0" onChange={set('fitr')} />}</Field>
          </div>
          {o.fitr.total !== null && (
            <span className="small">
              {t('isl_fitr_total', { n: o.fitr.household, total: money(o.fitr.total, cur), paid: money(o.fitr.paid, cur) })} {o.fitr.paid >= o.fitr.total && <Done>{t('isl_given')}</Done>}
            </span>
          )}
          <strong>{catName('fidya')}</strong>
          <span className="muted small">{t('isl_fidya_hint')}</span>
          <div className="grid-2">
            <Field label={t('isl_fidya_days')}>{(id) => <input id={id} className="input" inputMode="numeric" value={f.fidyaDays ?? ''} placeholder="0" onChange={set('fidyaDays')} />}</Field>
            <Field label={`${t('isl_per_day')} (${cur})`}>{(id) => <input id={id} className="input" inputMode="decimal" value={f.fidya ?? ''} placeholder="0" onChange={set('fidya')} />}</Field>
          </div>
          {o.fidya.total !== null && o.fidya.days > 0 && <span className="small">{t('isl_fidya_total', { n: o.fidya.days, total: money(o.fidya.total, cur), paid: money(o.fidya.paid, cur) })}</span>}
          <div className="grid-2">
            <Button
              kind="secondary"
              busy={busy === 'fitr'}
              onClick={() =>
                save(
                  'fitr',
                  {
                    householdSize: f.household?.trim() ? Number(f.household) : null,
                    fitrPerPersonMinor: parseAmountInput(f.fitr ?? ''),
                    fidyaPerDayMinor: parseAmountInput(f.fidya ?? ''),
                    fidyaDays: Number(f.fidyaDays || 0),
                  },
                  t('saved'),
                )
              }
            >
              {t('save')}
            </Button>
            <Button icon="star" onClick={() => give('fitr', o.fitr.total ? Math.max(0, o.fitr.total - o.fitr.paid) || undefined : undefined)}>
              {t('isl_give_fitr')}
            </Button>
          </div>
        </div>
      </Section>

      {/* ── Riba ── */}
      <Section title={t('isl_riba')}>
        <div className="card stack-sm">
          <span className="muted small">{t('isl_riba_hint')}</span>
          <ul className="mini-ops">
            <li>
              <span>{t('isl_riba_received')}</span>
              <span className="num">{money(o.riba.interest, cur)}</span>
            </li>
            <li>
              <span>{t('isl_riba_given')}</span>
              <span className="num">{money(o.riba.givenAway, cur)}</span>
            </li>
          </ul>
          {o.riba.interest > 0 && o.riba.left === 0 ? (
            <Done>{t('isl_riba_clean')}</Done>
          ) : o.riba.left > 0 ? (
            <Button icon="heart" onClick={() => give('sadaqa', o.riba.left, `♻ ${t('isl_riba_note')}`)}>
              {t('isl_riba_give', { amount: money(o.riba.left, cur) })}
            </Button>
          ) : null}
        </div>
      </Section>

      <Section title={t('settings_a')}>
        <div className="card stack-sm">
          <Toggle label={t('isl_reminders')} hint={t('isl_reminders_hint')} checked={s.reminders} onChange={(v) => save('rem', { reminders: v }, v ? t('turned_on') : t('turned_off'))} />
        </div>
        <p className="muted tiny">{t('isl_disclaimer')}</p>
        <Button kind="ghost" busy={busy === 'off'} onClick={() => save('off', { enabled: false }, t('isl_off_toast'))}>
          {t('isl_turn_off')}
        </Button>
      </Section>
    </div>
  );
}

/** The Plan tab's card: zakat at a glance, or a short introduction. */
export function IslamicCard() {
  const { t, me, push, version } = useApp();
  const money = useMoney(true);
  const [o, setO] = useState<Overview | null>(null);
  useEffect(() => {
    if (!me?.islamicEnabled) return;
    get<{ islamic: Overview }>('/islamic')
      .then((r) => setO(r.islamic))
      .catch(() => null);
  }, [me?.islamicEnabled, version]);
  if (!me) return null;
  return (
    <button type="button" className="card card-btn together-card" onClick={() => push('islamic')}>
      <span className="together-icon">
        <Icon name="moon" size={20} />
      </span>
      <span className="row-main">
        <span className="row-title">{t('isl_title')}</span>
        <span className="row-sub">
          {!me.islamicEnabled
            ? t('isl_card_teaser')
            : o
              ? o.zakat.due > 0
                ? t('isl_card_due', { left: money(o.zakat.left, o.currency) })
                : t('isl_card_giving', { total: money(o.giving.total, o.currency) })
              : '…'}
        </span>
      </span>
      <span className="row-right">›</span>
    </button>
  );
}
