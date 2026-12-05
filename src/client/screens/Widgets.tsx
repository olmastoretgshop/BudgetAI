'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { get, patch, post } from '../api';
import { dayKeyText, monthTitle } from '../format';
import { Icon } from '../icons';
import type { TKey } from '../i18n';
import { useApp, useLookups } from '../store';
import { useFeature } from './Features';
import { WIDGET_FEATURE } from '@/lib/features';
import type { Budget, Goal, Recurring } from '../types';
import type { BigCosts, Challenge, DebtPlan, EnvData, KakeiboData, PayFirstData, RatioData, Wishes } from '../budgetTypes';
import type { CalItem } from '../toolTypes';
import { Button, Done, Empty, IconButton, Progress, Section, Spinner, useMoney } from '../ui';
import { CategoryIcon } from './parts';
import { DEFAULT_WIDGETS, K_GROUPS, WIDGETS, type WidgetId } from '@/lib/budgeting';
import { HIJRI_MONTHS } from '@/lib/hijri';
import type { Currency } from '@/lib/money';

/**
 * Stage H: the Home widgets beyond today's five cards, and "Edit Home".
 * Each widget shows a short summary and opens its full screen. Data comes with /home (only for widgets that are on).
 */

/** An envelope's or jar's name: its own name, a preset jar's name, or (made from one category) that category's name now. */
export const jarName = (t: (k: TKey) => string, e: { key: string | null; name: string; categoryIds?: number[] }, cats?: { id: number; name: string }[]) =>
  e.name || (e.key ? t(`jar_${e.key}` as TKey) : (cats?.find((c) => c.id === e.categoryIds?.[0])?.name ?? ''));

function Card({ id, open, children }: { id: WidgetId; open?: () => void; children: ReactNode }) {
  const { t } = useApp();
  return (
    <Section
      title={t(`w_${id}` as TKey)}
      action={
        open ? (
          <button type="button" className="link" onClick={open}>
            {t('method_open')}
          </button>
        ) : undefined
      }
    >
      {children}
    </Section>
  );
}

/** The four bars Kakeibo, ratios and envelopes share: name, amount, a progress bar. */
export function BarLine({ label, right, pct, warn, sub }: { label: ReactNode; right: ReactNode; pct: number; warn?: boolean; sub?: ReactNode }) {
  return (
    <div className="stack-xs">
      <div className="row-line">
        <span className="row-line-main">{label}</span>
        <span className="num">{right}</span>
      </div>
      <Progress pct={Math.max(0, Math.min(100, pct))} warn={warn} label={typeof label === 'string' ? label : ''} />
      {sub && <span className={`tiny${warn ? ' is-warn-text' : ' muted'}`}>{sub}</span>}
    </div>
  );
}

export function ExtraWidget({ id, data }: { id: WidgetId; data: unknown }) {
  const { t, me, push, lang, data: app, toast, bump, fail, setTab } = useApp();
  const toPlan = () => setTab('plan');
  const { category } = useLookups();
  const money = useMoney();
  if (!me) return null;
  const cur = me.mainCurrency;

  switch (id) {
    case 'budgets': {
      const list = (data as Budget[] | null) ?? [];
      return (
        <Card id={id} open={toPlan}>
          {list.length === 0 ? (
            <Empty icon="target" text={t('plan_empty_budgets')} />
          ) : (
            <div className="card stack-sm">
              {list.map((b) => {
                const c = category(b.categoryId);
                return <BarLine key={b.id} label={<><CategoryIcon icon={c?.icon ?? 'dots'} color={c?.color ?? 'var(--muted)'} size={16} /> {c?.name ?? '—'}</>} right={`${money(b.spentMinor, cur)} / ${money(b.amountMinor, cur)}`} pct={b.pct} warn={b.spentMinor > b.amountMinor} />;
              })}
            </div>
          )}
        </Card>
      );
    }
    case 'goals': {
      const list = (data as Goal[] | null) ?? [];
      return (
        <Card id={id} open={toPlan}>
          {list.length === 0 ? (
            <Empty icon="flag" text={t('plan_empty_goals')} />
          ) : (
            <div className="grid-2">
              {list.map((g) => (
                <button key={g.id} type="button" className="card card-btn" onClick={() => push('goal', { id: g.id })}>
                  <span className="muted small">{g.name}</span>
                  <span className="tile-value">{Math.round(g.pct)}%</span>
                  <Progress pct={g.pct} label={g.name} />
                  <span className="muted tiny">{t('goal_saved', { saved: money(g.savedMinor, g.currency), target: money(g.targetMinor, g.currency) })}</span>
                </button>
              ))}
            </div>
          )}
        </Card>
      );
    }
    case 'debts': {
      const d = data as { owedToMeMinor: number; iOweMinor: number; count: number } | null;
      return (
        <Card id={id} open={toPlan}>
          <div className="tiles">
            <div className="tile">
              <span className="tile-label">{t('owed_to_me')}</span>
              <span className="tile-value is-income">{money(d?.owedToMeMinor ?? 0, cur)}</span>
            </div>
            <div className="tile">
              <span className="tile-label">{t('i_owe')}</span>
              <span className="tile-value">{money(d?.iOweMinor ?? 0, cur)}</span>
            </div>
          </div>
        </Card>
      );
    }
    case 'upcoming': {
      const list = (data as Recurring[] | null) ?? [];
      return (
        <Card id={id} open={toPlan}>
          {list.length === 0 ? (
            <p className="muted small">{t('w_upcoming_none')}</p>
          ) : (
            <div className="list">
              {list.map((r) => (
                <button key={r.id} type="button" className="op-row" onClick={() => push('recurring', { id: r.id })}>
                  <span className="date-badge">
                    <strong>{r.nextDate.slice(8)}</strong>
                    <span>{dayKeyText(r.nextDate, lang).replace(/^\d+[-\s]?/, '').slice(0, 3)}</span>
                  </span>
                  <span className="op-main">
                    <span className="op-title">{r.note}</span>
                  </span>
                  <span className={`op-amount${r.type === 'income' ? ' is-income' : ''}`}>{(r.type === 'income' ? '+' : '−') + money(r.amountMinor, r.currency)}</span>
                </button>
              ))}
            </div>
          )}
        </Card>
      );
    }
    case 'health': {
      const h = data as { score: number; weakest: string } | null;
      return (
        <Card id={id} open={() => push('insights')}>
          <div className="card stack-sm">
            {h ? (
              <>
                <span className="tile-value">{t('w_health_score', { score: h.score })}</span>
                <Progress pct={h.score} warn={h.score < 50} label={t('w_health')} />
                <span className="muted small">{t(`ins_tip_${h.weakest}` as TKey)}</span>
              </>
            ) : (
              <span className="muted small">{t('w_health_none')}</span>
            )}
          </div>
        </Card>
      );
    }
    case 'rates': {
      const r = data as { day: string | null; table: Partial<Record<Currency, number>> } | null;
      return (
        <Card id={id} open={() => push('rates')}>
          <div className="tiles tiles-3">
            {(['USD', 'EUR', 'RUB'] as const).map((c) => (
              <div className="tile" key={c}>
                <span className="tile-label">1 {c}</span>
                <span className="tile-value num">{r?.table[c] ? `${r.table[c]!.toLocaleString('ru-RU', { maximumFractionDigits: 2 })}` : '—'}</span>
              </div>
            ))}
          </div>
          {r?.day && <p className="muted tiny">{t('rates_of', { date: dayKeyText(r.day, lang) })}</p>}
        </Card>
      );
    }
    case 'islamic': {
      const o = data as { hijri: { year: number; month: number; day: number }; upcoming: Record<'ramadan' | 'eidFitr' | 'eidAdha', { date: string; days: number } | null>; zakatLeftMinor: number; sadaqaMonth: { goal: number | null; given: number } } | null;
      if (!o) {
        return (
          <Card id={id} open={() => push('islamic')}>
            <p className="muted small">{t('w_islamic_off')}</p>
          </Card>
        );
      }
      const months = HIJRI_MONTHS[lang] ?? HIJRI_MONTHS.en;
      const next = (['ramadan', 'eidFitr', 'eidAdha'] as const).map((k) => ({ k, u: o.upcoming[k] })).filter((x) => x.u).sort((a, b) => a.u!.days - b.u!.days)[0];
      return (
        <Card id={id} open={() => push('islamic')}>
          <div className="card stack-sm">
            <span className="tile-value">
              {o.hijri.day} {months[o.hijri.month - 1]} {o.hijri.year}
            </span>
            {next && (
              <span className="small">
                {t(`isl_${next.k}` as TKey)} · {t('w_days', { n: next.u!.days })}
              </span>
            )}
            {o.zakatLeftMinor > 0 && <span className="muted small">{t('w_zakat_left', { amount: money(o.zakatLeftMinor, cur) })}</span>}
            {o.sadaqaMonth.given > 0 && <span className="muted small">{t('w_sadaqa_month', { given: money(o.sadaqaMonth.given, cur) })}</span>}
          </div>
        </Card>
      );
    }
    case 'quick': {
      const list = app?.templates ?? [];
      const use = async (tid: number, amount: number, c: Currency) => {
        try {
          await post(`/templates/${tid}/use`);
          toast(t('w_quick_done', { amount: money(amount, c) }));
          bump();
        } catch (err) {
          fail(err);
        }
      };
      return (
        <Card id={id} open={() => push('templates')}>
          {list.length === 0 ? (
            <p className="muted small">{t('w_quick_none')}</p>
          ) : (
            <div className="chips">
              {list.slice(0, 8).map((x) => (
                <button key={x.id} type="button" className="chip" onClick={() => use(x.id, x.amountMinor, x.currency)}>
                  {x.name} · {money(x.amountMinor, x.currency)}
                </button>
              ))}
            </div>
          )}
        </Card>
      );
    }
    case 'ratio': {
      const r = data as RatioData | null;
      return (
        <Card id={id} open={() => push('ratio')}>
          {r ? <RatioBars r={r} /> : <Empty icon="chart" text={t('w_empty')} />}
        </Card>
      );
    }
    case 'kakeibo': {
      const k = data as KakeiboData | null;
      return (
        <Card id={id} open={() => push('kakeibo')}>
          {k ? <KakeiboBars k={k} /> : <Empty icon="book" text={t('w_empty')} />}
        </Card>
      );
    }
    case 'payfirst': {
      const p = data as PayFirstData | null;
      return (
        <Card id={id} open={() => push('payfirst')}>
          {p ? (
            <div className="card stack-sm">
              <BarLine label={t('pf_paid')} right={`${money(p.paidMinor, cur)} / ${money(p.targetMinor, cur)}`} pct={p.targetMinor ? (p.paidMinor / p.targetMinor) * 100 : 0} />
              {p.toPutMinor > 0 && (
                <div className="notice">
                  <span>{t('pf_to_put')}: {money(p.toPutMinor, cur)}</span>
                  <Button small onClick={() => push('payfirst')}>
                    {t('pf_put_now')}
                  </Button>
                </div>
              )}
              <div className="row-line">
                <span className="muted small">{t('pf_free')}</span>
                <span className={`tile-value${p.freeMinor < 0 ? ' is-warn-text' : ''}`}>{money(p.freeMinor, cur)}</span>
              </div>
            </div>
          ) : (
            <Empty icon="piggy" text={t('w_empty')} />
          )}
        </Card>
      );
    }
    case 'envelopes':
    case 'jars': {
      const d = data as EnvData | null;
      if (!d?.started) {
        return (
          <Card id={id}>
            <Empty icon="wallet" text={t(id === 'jars' ? 'jars_intro' : 'env_intro')} action={<Button small onClick={() => push('envelopes', { mode: id })}>{t('w_set_up')}</Button>} />
          </Card>
        );
      }
      const list = [...d.envelopes].sort((a, b) => a.balanceMinor - b.balanceMinor).slice(0, id === 'jars' ? 6 : 4);
      return (
        <Card id={id} open={() => push('envelopes', { mode: id })}>
          <div className="card stack-sm">
            {id === 'envelopes' && (
              <div className="row-line">
                <span className="muted small">{t('env_to_assign')}</span>
                <span className={`tile-value${d.toAssignMinor < 0 ? ' is-warn-text' : ''}`}>{money(d.toAssignMinor, cur)}</span>
              </div>
            )}
            {list.map((e) => (
              <BarLine key={e.id} label={<><CategoryIcon icon={e.icon} color={e.color} size={16} /> {jarName(t, e, app?.categories)}</>} right={money(e.balanceMinor, cur)} pct={e.assignedMinor > 0 ? (e.balanceMinor / Math.max(e.assignedMinor, 1)) * 100 : 0} warn={e.balanceMinor < 0} />
            ))}
          </div>
        </Card>
      );
    }
    case 'bigcosts': {
      const b = data as BigCosts | null;
      const next = b?.items[0];
      return (
        <Card id={id} open={() => push('bigcosts')}>
          {!next ? (
            <Empty icon="calendar" text={t('big_intro')} action={<Button small onClick={() => push('bigcost')}>{t('add')}</Button>} />
          ) : (
            <div className="card stack-sm">
              <BarLine label={next.name || t(`big_${next.kind}` as TKey)} right={t('big_in_days', { n: next.daysLeft })} pct={next.amountMinor ? (next.savedMinor / next.amountMinor) * 100 : 0} sub={t('big_saved', { saved: money(next.savedMinor, next.currency), amount: money(next.amountMinor, next.currency) })} />
              <span className="small">{t('big_total', { amount: money(b!.monthlyMinor, cur) })}</span>
            </div>
          )}
        </Card>
      );
    }
    case 'wishes': {
      const w = data as Wishes | null;
      const ready = w?.waiting.filter((x) => x.ready) ?? [];
      return (
        <Card id={id} open={() => push('wishes')}>
          <div className="card stack-sm">
            <span className="tile-value is-income">{t('wish_skipped_year', { amount: money(w?.skippedYearMinor ?? 0, cur) })}</span>
            {ready.length > 0 ? (
              <span className="small">
                <Icon name="bell" size={14} /> {t('wish_ready')}: {ready.map((x) => x.name).join(', ')}
              </span>
            ) : (
              w?.waiting[0] && <span className="muted small">{w.waiting[0].name} · {t('wish_left', { n: w.waiting[0].daysLeft ?? 0 })}</span>
            )}
          </div>
        </Card>
      );
    }
    case 'challenges': {
      const list = ((data as Challenge[] | null) ?? []).filter((c) => !c.finished);
      return (
        <Card id={id} open={() => push('challenges')}>
          {list.length === 0 ? (
            <Empty icon="star" text={t('ch_empty')} action={<Button small onClick={() => push('pchallenge-new')}>{t('ch_new')}</Button>} />
          ) : (
            <div className="stack-sm">
              {list.slice(0, 2).map((c) => (
                <ChallengeSummary key={c.id} c={c} />
              ))}
            </div>
          )}
        </Card>
      );
    }
    case 'debtplan': {
      const p = data as DebtPlan | null;
      return (
        <Card id={id} open={() => push('debtplan')}>
          <div className="card stack-sm">
            {!p || p.debts.length === 0 ? (
              <span className="muted small">{t('dp_none')}</span>
            ) : p.chosen?.ok && p.debtFreeMonth ? (
              <>
                <span className="tile-value">{t('dp_free', { date: monthText(p.debtFreeMonth, lang) })}</span>
                {p.chosen.thisMonth[0] && (
                  <span className="small">
                    {t('dp_this_month')}: {p.debts.find((d) => d.id === p.chosen!.thisMonth[0].id)?.name} — {money(p.chosen.thisMonth[0].amountMinor, cur)}
                  </span>
                )}
              </>
            ) : (
              <span className="muted small">{p.cfg.monthlyMinor ? t('dp_too_low') : t('dp_set_monthly')}</span>
            )}
          </div>
        </Card>
      );
    }
    case 'learn': {
      const l = data as { done: number; total: number; streak: { current: number }; next: { key: string; title: string } | null; badges: number; checkupDue: boolean } | null;
      return (
        <Card id={id} open={() => push('learn')}>
          <div className="card stack-sm">
            <div className="row-line">
              <span className="small">
                {t('learn_lessons')}: {l?.done ?? 0}/{l?.total ?? 0}
              </span>
              <span className="small">
                🔥 {l?.streak.current ?? 0} · 🏅 {l?.badges ?? 0}
              </span>
            </div>
            <Progress pct={l && l.total ? (l.done / l.total) * 100 : 0} label={t('learn_lessons')} />
            {l?.next && (
              <Button small icon="book" onClick={() => push('lesson', { key: l.next!.key })}>
                {t('learn_next', { title: l.next.title })}
              </Button>
            )}
            {l?.checkupDue && (
              <button type="button" className="link small" onClick={() => push('checkup')}>
                📋 {t('checkup_start')} ›
              </button>
            )}
          </div>
        </Card>
      );
    }
    // Stage K
    case 'calendar': {
      const list = (data as CalItem[] | null) ?? [];
      return (
        <Card id={id} open={() => push('calendar')}>
          <div className="card stack-xs">
            {list.length === 0 ? (
              <span className="muted small">{t('cal_week_empty')}</span>
            ) : (
              list.map((x, i) => (
                <div key={i} className="row-line">
                  <span className="small">
                    {dayKeyText(x.date, lang)} · {x.kind === 'pay_day' ? t(x.title === 'advance' ? 'pay_advance' : 'pay_salary') : x.title || t(`cal_${x.kind}` as TKey)}
                  </span>
                  {x.amountMinor ? <span className={`num small${x.sign > 0 ? ' is-income' : ''}`}>{`${x.sign > 0 ? '+' : x.sign < 0 ? '−' : ''}${money(x.amountMinor, (x.currency ?? cur) as Currency)}`}</span> : null}
                </div>
              ))
            )}
          </div>
        </Card>
      );
    }
    case 'networth': {
      const n = data as { assetsMinor: number; debtsMinor: number; netMinor: number } | null;
      return (
        <Card id={id} open={() => push('wealth')}>
          <div className="card stack-xs">
            <span className={`tile-value${n && n.netMinor < 0 ? ' is-warn-text' : ''}`}>{money(n?.netMinor ?? 0, cur)}</span>
            <span className="muted small">
              {t('nw_have')}: {money(n?.assetsMinor ?? 0, cur)} · {t('nw_owe')}: {money(n?.debtsMinor ?? 0, cur)}
            </span>
          </div>
        </Card>
      );
    }
    case 'loans': {
      const l = data as { count: number; flagged: number; next: { id: number; lender: string; currency: Currency; next: { due: string; amountMinor: number; overdue: boolean } } | null } | null;
      return (
        <Card id={id} open={() => push('loans')}>
          <div className="card stack-xs">
            {!l || l.count === 0 ? (
              <span className="muted small">{t('ln_empty')}</span>
            ) : (
              <>
                {l.next && (
                  <span className={`small${l.next.next.overdue ? ' is-warn-text' : ''}`}>
                    {l.next.lender}: {t(l.next.next.overdue ? 'ln_overdue' : 'ln_next', { date: dayKeyText(l.next.next.due, lang), amount: money(l.next.next.amountMinor, l.next.currency) })}
                  </span>
                )}
                {l.flagged > 0 && <span className="small is-warn-text">⚠ {t('ln_w_flagged', { n: l.flagged })}</span>}
              </>
            )}
          </div>
        </Card>
      );
    }
    default:
      return null;
  }
}

export function monthText(key: string, lang: 'uz' | 'ru' | 'en') {
  const [y, m] = key.split('-').map(Number);
  return monthTitle(y, m, lang);
}

export function RatioBars({ r }: { r: RatioData }) {
  const { t, me } = useApp();
  const money = useMoney();
  const cur = me?.mainCurrency ?? 'UZS';
  if (r.source === 'none') return <p className="muted small">{t('ratio_base_none')}</p>;
  return (
    <div className="card stack-sm">
      {r.lines.map((l) => {
        const sub = l.state === 'over' ? t('ratio_over', { amount: money(l.actualMinor - l.planMinor, cur) }) : l.state === 'behind' ? t('ratio_behind', { amount: money(l.planMinor - l.actualMinor, cur) }) : t('ratio_ok');
        return <BarLine key={l.bucket} label={`${t(`b_${l.bucket}` as TKey)} · ${l.pct}%`} right={t('ratio_of', { actual: money(l.actualMinor, cur), plan: money(l.planMinor, cur) })} pct={l.planMinor > 0 ? (l.actualMinor / l.planMinor) * 100 : 0} warn={l.state !== 'ok'} sub={sub} />;
      })}
      <span className="muted tiny">{t(`ratio_base_${r.source}` as TKey, { amount: money(r.baseMinor, cur) })}</span>
    </div>
  );
}

export function KakeiboBars({ k }: { k: KakeiboData }) {
  const { t, me } = useApp();
  const money = useMoney();
  const cur = me?.mainCurrency ?? 'UZS';
  const max = Math.max(1, ...K_GROUPS.map((g) => k.byGroup[g]));
  return (
    <div className="card stack-sm">
      {K_GROUPS.map((g) => (
        <BarLine key={g} label={t(`kk_${g}` as TKey)} right={money(k.byGroup[g], cur)} pct={(k.byGroup[g] / max) * 100} warn={g === 'unexpected' && k.byGroup[g] > 0} />
      ))}
      {k.leftMinor !== null && (
        <span className={`small${k.onTrack === false ? ' is-warn-text' : ''}`}>
          {t('kk_left', { amount: money(k.leftMinor, cur) })}
          {k.saveMinor !== null ? ` · ${k.onTrack ? t('kk_on_track', { amount: money(k.saveMinor, cur) }) : t('kk_short', { amount: money(Math.max(0, k.saveMinor - k.leftMinor), cur) })}` : ''}
        </span>
      )}
      {k.current && <span className="muted tiny">{t('kk_days_left', { n: k.daysLeft })}</span>}
    </div>
  );
}

export function ChallengeSummary({ c, onMark }: { c: Challenge; onMark?: () => void }) {
  const { t } = useApp();
  const money = useMoney();
  if (c.kind === 'week52') {
    const done = c.marked.includes(c.week);
    return (
      <div className="card stack-sm">
        <div className="row-line">
          <span className="row-line-main">
            <Icon name="calendar" size={16} /> {t('ch_week52')}
          </span>
          <span className="muted small">{t('ch_weeks_done', { n: c.marked.length })}</span>
        </div>
        <BarLine label={t('ch_saved', { saved: money(c.savedMinor, c.cfg.currency), total: money(c.totalMinor, c.cfg.currency) })} right="" pct={c.totalMinor ? (c.savedMinor / c.totalMinor) * 100 : 0} />
        {!c.finished &&
          (done ? (
            <Done>{t('ch_this_week', { n: c.week, amount: money(c.thisWeekMinor, c.cfg.currency) })}</Done>
          ) : (
            <div className="notice">
              <span>{t('ch_this_week', { n: c.week, amount: money(c.thisWeekMinor, c.cfg.currency) })}</span>
              {onMark && (
                <Button small onClick={onMark}>
                  {t('ch_done_btn')}
                </Button>
              )}
            </div>
          ))}
      </div>
    );
  }
  return (
    <div className="card stack-sm">
      <div className="row-line">
        <span className="row-line-main">
          <Icon name="shield" size={16} /> {t('ch_nospend')}
        </span>
        <span className="muted small">{c.finished ? t('ch_finished') : t('ch_streak', { n: c.streak })}</span>
      </div>
      <BarLine label={t('ch_won', { won: c.won, days: c.days })} right={t('ch_best', { n: c.best })} pct={(c.won / c.days) * 100} />
      {c.todayClean !== null && <span className={`small${c.todayClean ? '' : ' muted'}`}>{c.todayClean ? t('ch_today_clean') : t('ch_today_spent')}</span>}
    </div>
  );
}

// ───────────────────────────── Edit Home ─────────────────────────────

const BASIC: WidgetId[] = ['balance', 'safe', 'accounts', 'groups', 'recent'];
const ICON: Record<WidgetId, string> = {
  balance: 'wallet',
  safe: 'target',
  accounts: 'card',
  groups: 'users',
  recent: 'list',
  budgets: 'target',
  goals: 'flag',
  debts: 'handshake',
  upcoming: 'repeat',
  health: 'heart',
  rates: 'globe',
  islamic: 'moon',
  quick: 'star',
  ratio: 'chart',
  kakeibo: 'book',
  payfirst: 'piggy',
  envelopes: 'wallet',
  jars: 'coins',
  bigcosts: 'calendar',
  wishes: 'gift',
  challenges: 'star',
  debtplan: 'trend',
  learn: 'book',
  calendar: 'calendar',
  networth: 'chart',
  loans: 'percent',
};

export function EditHome() {
  const { t, fail, toast, bump, confirm, me } = useApp();
  const feat = useFeature();
  const [list, setList] = useState<WidgetId[] | null>(null);
  useEffect(() => {
    get<{ widgets: WidgetId[] }>('/budget')
      .then((r) => setList(r.widgets))
      .catch(fail);
  }, [fail]);
  if (!list || !me) return <Spinner />;
  const save = async (next: WidgetId[] | null) => {
    const prev = list;
    setList(next ?? [...DEFAULT_WIDGETS]);
    try {
      const r = await patch<{ widgets: WidgetId[] }>('/me/home', { widgets: next });
      setList(r.widgets);
      bump();
    } catch (err) {
      setList(prev);
      fail(err);
    }
  };
  const move = (i: number, d: -1 | 1) => {
    const next = [...list];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    save(next);
  };
  // Change 21: widgets of a feature this person doesn't have aren't offered (and aren't shown).
  const usable = (w: WidgetId) => !WIDGET_FEATURE[w] || feat(WIDGET_FEATURE[w]) !== 'off';
  const off = WIDGETS.filter((w) => !list.includes(w) && (w !== 'islamic' || me.islamicEnabled) && usable(w));
  return (
    <div className="page">
      <h1 className="page-title">{t('home_edit')}</h1>
      <p className="muted small">{t('home_edit_hint')}</p>
      <Section title={t('home_on')}>
        {list.length === 0 ? (
          <p className="muted small">{t('home_empty')}</p>
        ) : (
          <div className="list">
            {list.map((w, i) => !usable(w) ? null : (
              <div key={w} className="row widget-row">
                <span className="row-icon">
                  <Icon name={ICON[w]} size={18} />
                </span>
                <span className="row-main">
                  <span className="row-title">{t(`w_${w}` as TKey)}</span>
                </span>
                <span className="row-actions">
                  <IconButton icon="arrow-up" label={t('move_up')} onClick={() => i > 0 && move(i, -1)} />
                  <IconButton icon="arrow-down" label={t('move_down')} onClick={() => i < list.length - 1 && move(i, 1)} />
                  <IconButton icon="minus" label={t('widget_remove')} onClick={() => save(list.filter((x) => x !== w))} />
                </span>
              </div>
            ))}
          </div>
        )}
      </Section>
      {off.length > 0 && (
        <Section title={t('home_more')}>
          <div className="list">
            {off.map((w) => (
              <div key={w} className="row widget-row">
                <span className="row-icon">
                  <Icon name={ICON[w]} size={18} />
                </span>
                <span className="row-main">
                  <span className="row-title">{t(`w_${w}` as TKey)}</span>
                  {!BASIC.includes(w) && w === me.budgetMethod && <span className="row-sub">{t('method_current')}</span>}
                </span>
                <IconButton icon="plus" label={t('widget_add')} onClick={() => save([...list, w])} />
              </div>
            ))}
          </div>
        </Section>
      )}
      <Button
        kind="ghost"
        full
        icon="refresh"
        onClick={async () => {
          if (!(await confirm({ text: t('home_reset_q'), confirm: t('home_reset') }))) return;
          await save(null);
          toast(t('saved'));
        }}
      >
        {t('home_reset')}
      </Button>
    </div>
  );
}
