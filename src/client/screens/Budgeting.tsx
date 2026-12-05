'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, del, get, patch, post } from '../api';
import { Icon } from '../icons';
import type { TKey } from '../i18n';
import { useApp, useLookups } from '../store';
import type { Me } from '../types';
import type { BudgetInfo, EnvData, KakeiboData, KakeiboJournalRow, PayFirstData, RatioData } from '../budgetTypes';
import { AmountField, Button, Done, Empty, Field, MainAction, Progress, Section, Segmented, Select, Spinner, TextInput, Toggle, useMoney } from '../ui';
import { CategoryIcon } from './parts';
import { jarName, KakeiboBars, monthText, RatioBars } from './Widgets';
import { JAR_PRESETS, K_GROUPS, METHODS, NEED_GROUPS, PRESET_SPLITS, RATIO_PRESETS, defaultKakeiboGroup, defaultNeedGroup, shares, splitOf, type KGroup, type Method, type NeedGroup, type RatioPreset } from '@/lib/budgeting';
import { minorToInput, parseAmountInput } from '@/lib/money';
import { ICONS, COLORS } from '@/lib/categories';

/** Stage H: choose a budgeting method, and each method's own screen. */

const ENV_ICONS = ['wallet', 'piggy', 'shield', 'coins', ...ICONS.slice(0, 12)];
const METHOD_ICON: Record<Method, string> = { safe: 'target', ratio: 'chart', kakeibo: 'book', payfirst: 'piggy', envelopes: 'wallet', jars: 'coins' };
const METHOD_SCREEN: Partial<Record<Method, [string, Record<string, unknown>?]>> = { ratio: ['ratio'], kakeibo: ['kakeibo'], payfirst: ['payfirst'], envelopes: ['envelopes', { mode: 'envelopes' }], jars: ['envelopes', { mode: 'jars' }] };

export function openMethod(push: (n: string, p?: Record<string, unknown>) => void, m: Method) {
  const s = METHOD_SCREEN[m];
  if (s) push(s[0], s[1]);
}

/** The method chooser: each method explained, with an example from the person's own income. */
export function MethodScreen() {
  const { t, me, setMe, confirm, fail, toast, bump, push, pop } = useApp();
  const money = useMoney();
  const [busy, setBusy] = useState<Method | null>(null);
  if (!me) return <Spinner />;
  const income = me.monthlyIncomeMinor;
  const cur = me.mainCurrency;
  const example = (m: Method): string => {
    if (!income) return '';
    const days = 30;
    switch (m) {
      case 'safe':
        return t('ex_safe', { daily: money(Math.floor((income * (100 - me.savingsPct)) / 100 / days), cur) });
      case 'ratio': {
        const [n, w, s] = shares(income, [50, 30, 20]);
        return t('ex_ratio', { needs: money(n, cur), wants: money(w, cur), save: money(s, cur) });
      }
      case 'kakeibo':
        return t('ex_kakeibo');
      case 'payfirst': {
        const s = Math.floor((income * 20) / 100);
        return t('ex_payfirst', { save: money(s, cur), rest: money(income - s, cur) });
      }
      case 'envelopes':
        return t('ex_envelopes');
      case 'jars': {
        const p = shares(income, [55, 10, 10, 10, 10, 5]);
        return t('ex_jars', { nec: money(p[0], cur), give: money(p[5], cur) });
      }
    }
  };
  const choose = async (m: Method) => {
    if (busy) return;
    const onTop = m !== 'safe' && (await confirm({ text: t('method_widget_q'), confirm: t('method_widget_yes') }));
    setBusy(m);
    try {
      await patch('/budget/method', { method: m, widgetOnTop: onTop });
      const r = await get<{ me: Me }>('/me');
      setMe(r.me);
      bump();
      toast(t('method_set', { name: t(`m_${m}` as TKey) }));
      if (m === 'safe') pop();
      else openMethod(push, m);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="page">
      <h1 className="page-title">{t('method_title')}</h1>
      <p className="muted small">{t('method_intro')}</p>
      <div className="stack-sm">
        {METHODS.map((m) => {
          const current = me.budgetMethod === m;
          const ex = example(m);
          return (
            <div key={m} className={`card stack-sm method-card${current ? ' is-current' : ''}`}>
              <div className="row-line">
                <span className="row-line-main">
                  <Icon name={METHOD_ICON[m]} size={18} /> <strong>{t(`m_${m}` as TKey)}</strong>
                </span>
                {current && <Done>{t('method_current')}</Done>}
              </div>
              <span className="small">{t(`m_${m}_d` as TKey)}</span>
              <span className="muted tiny">{ex ? t('method_example', { income: money(income ?? 0, cur), example: ex }) : t('method_example_none')}</span>
              {current ? (
                m !== 'safe' && (
                  <Button small kind="secondary" onClick={() => openMethod(push, m)}>
                    {t('method_open')}
                  </Button>
                )
              ) : (
                <Button small onClick={() => choose(m)} busy={busy === m}>
                  {t('method_choose')}
                </Button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

function useBudgetInfo() {
  const { fail, version } = useApp();
  const [info, setInfo] = useState<BudgetInfo | null>(null);
  const load = useCallback(() => get<BudgetInfo>('/budget').then(setInfo).catch(fail), [fail]);
  useEffect(() => {
    load();
  }, [load, version]);
  return { info, setInfo, load };
}

/** Category groups: which group each expense category counts in (ratio methods, or Kakeibo). */
function CategoryGroups({ kind }: { kind: 'need' | 'kakeibo' }) {
  const { t, fail, reloadData, bump } = useApp();
  const { categories } = useLookups();
  const list = categories.filter((c) => c.kind === 'expense' && !c.hidden);
  const set = async (id: number, value: string, isDefault: boolean) => {
    try {
      await patch(`/categories/${id}/groups`, kind === 'need' ? { needGroup: isDefault ? null : value } : { kakeiboGroup: isDefault ? null : value });
      await reloadData();
      bump();
    } catch (err) {
      fail(err);
    }
  };
  return (
    <Section title={t('groups_title')}>
      <p className="muted tiny">{t('groups_hint')}</p>
      <div className="list">
        {list.map((c) => {
          const def = kind === 'need' ? defaultNeedGroup(c.key) : defaultKakeiboGroup(c.key);
          const cur = (kind === 'need' ? c.needGroup : c.kakeiboGroup) ?? def;
          const options = (kind === 'need' ? NEED_GROUPS : K_GROUPS).map((g) => ({ value: g as string, label: t((kind === 'need' ? `g_${g}` : `kk_${g}`) as TKey) }));
          return (
            <div key={c.id} className="row">
              <span className="row-icon">
                <CategoryIcon icon={c.icon} color={c.color} size={18} />
              </span>
              <span className="row-main">
                <span className="row-title">{c.name}</span>
              </span>
              <span className="row-right">
                <Select value={cur as string} onChange={(v) => set(c.id, v, v === def)} options={options} />
              </span>
            </div>
          );
        })}
      </div>
    </Section>
  );
}

// ───────────────────────────── 50/30/20 and similar ─────────────────────────────

export function RatioScreen() {
  const { t, fail, toast, bump, version } = useApp();
  const { info, load } = useBudgetInfo();
  const [data, setData] = useState<RatioData | null>(null);
  const [custom, setCustom] = useState({ needs: '50', wants: '30', save: '20' });
  useEffect(() => {
    get<{ ratio: RatioData }>('/budget/ratio')
      .then((r) => {
        setData(r.ratio);
        setCustom({ needs: String(r.ratio.cfg.custom.needs), wants: String(r.ratio.cfg.custom.wants), save: String(r.ratio.cfg.custom.save) });
      })
      .catch(fail);
  }, [fail, version]);
  if (!data || !info) return <Spinner />;
  const save = async (preset: RatioPreset, c = data.cfg.custom) => {
    try {
      await patch('/budget/cfg', { ratio: { preset, custom: c } });
      await load();
      bump();
      toast(t('saved'));
    } catch (err) {
      fail(err);
    }
  };
  const nums = { needs: Number(custom.needs) || 0, wants: Number(custom.wants) || 0, save: Number(custom.save) || 0 };
  const sum = nums.needs + nums.wants + nums.save;
  return (
    <div className="page">
      <h1 className="page-title">{t('m_ratio')}</h1>
      <p className="muted small">{t('m_ratio_d')}</p>
      <Field label={t('ratio_preset')}>
        {(id) => <Select id={id} value={data.cfg.preset} onChange={(v) => save(v as RatioPreset)} options={RATIO_PRESETS.map((p) => ({ value: p, label: p === 'custom' ? t('p_custom') : `${t(`p_${p}` as TKey)} — ${Object.entries(PRESET_SPLITS[p]).map(([b]) => t(`b_${b}` as TKey)).join(' / ')}` }))} />}
      </Field>
      {data.cfg.preset === 'custom' && (
        <div className="card stack-sm">
          <div className="grid-3">
            {(['needs', 'wants', 'save'] as const).map((k) => (
              <Field key={k} label={`${t(`b_${k}` as TKey)}, %`}>
                {(id) => <input id={id} className="input" inputMode="numeric" maxLength={3} value={custom[k]} onChange={(e) => setCustom({ ...custom, [k]: e.target.value.replace(/\D/g, '') })} />}
              </Field>
            ))}
          </div>
          <span className={`tiny${sum === 100 ? ' muted' : ' is-warn-text'}`}>{t('ratio_custom_hint')} ({sum}%)</span>
          <Button small disabled={sum !== 100} onClick={() => save('custom', nums)}>
            {t('save')}
          </Button>
        </div>
      )}
      <Section title={data.cfg.preset === 'custom' ? `${data.cfg.custom.needs}/${data.cfg.custom.wants}/${data.cfg.custom.save}` : t(`p_${data.cfg.preset}` as TKey)}>
        <RatioBars r={data} />
        <p className="muted tiny">{t('ratio_saved_is')}</p>
      </Section>
      <CategoryGroups kind="need" />
    </div>
  );
}

// ───────────────────────────── Kakeibo ─────────────────────────────

export function KakeiboScreen() {
  const { t, me, fail, toast, bump, version, lang } = useApp();
  const money = useMoney();
  const [k, setK] = useState<KakeiboData | null>(null);
  const [journal, setJournal] = useState<KakeiboJournalRow[]>([]);
  const [have, setHave] = useState('');
  const [saveTarget, setSaveTarget] = useState('');
  const [better, setBetter] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    get<{ kakeibo: KakeiboData; journal: KakeiboJournalRow[] }>('/budget/kakeibo')
      .then((r) => {
        setK(r.kakeibo);
        setJournal(r.journal);
        setHave(r.kakeibo.haveMinor ? minorToInput(r.kakeibo.haveMinor) : '');
        setSaveTarget(r.kakeibo.saveMinor !== null ? minorToInput(r.kakeibo.saveMinor) : '');
        setBetter(r.kakeibo.reflection ?? '');
      })
      .catch(fail);
  }, [fail, version]);
  if (!k || !me) return <Spinner />;
  const cur = me.mainCurrency;
  const save = async () => {
    const h = have.trim() ? parseAmountInput(have) : null;
    const s = saveTarget.trim() ? parseAmountInput(saveTarget) : null;
    if ((have.trim() && !h) || (saveTarget.trim() && s === null)) return toast(t('err_invalid'), { error: true });
    setBusy(true);
    try {
      const r = await api<{ kakeibo: KakeiboData }>('PUT', `/budget/kakeibo/${k.month}`, { haveMinor: h, saveMinor: s, reflection: better.trim() || null });
      setK(r.kakeibo);
      const j = await get<{ journal: KakeiboJournalRow[] }>('/budget/kakeibo');
      setJournal(j.journal);
      bump();
      toast(t('saved'));
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">
        {t('m_kakeibo')} · {monthText(k.month, lang)}
      </h1>
      <p className="muted small">{t('kk_intro')}</p>
      <div className="card stack-sm">
        <Field label={`1. ${t('kk_q_have')}`} hint={k.suggestedHaveMinor ? t('kk_suggest', { amount: money(k.suggestedHaveMinor, cur) }) : undefined}>
          {(id) => (
            <div className="row-input">
              <AmountField id={id} value={have} onChange={setHave} />
              {k.suggestedHaveMinor ? (
                <Button small kind="ghost" onClick={() => setHave(minorToInput(k.suggestedHaveMinor!))}>
                  {t('kk_use')}
                </Button>
              ) : null}
            </div>
          )}
        </Field>
        <Field label={`2. ${t('kk_q_save')}`}>{(id) => <AmountField id={id} value={saveTarget} onChange={setSaveTarget} />}</Field>
      </div>
      <Section title={`3. ${t('kk_q_spent')} — ${money(k.spentMinor, cur)}`}>
        <KakeiboBars k={k} />
      </Section>
      <Field label={`4. ${t('kk_q_better')}`}>{(id) => <textarea id={id} className="input" rows={3} maxLength={1000} value={better} placeholder={t('kk_better_ph')} onChange={(e) => setBetter(e.target.value)} />}</Field>
      <Section title={t('kk_journal')}>
        {journal.length === 0 ? (
          <p className="muted small">{t('kk_journal_empty')}</p>
        ) : (
          <div className="stack-sm">
            {journal.map((j) => (
              <div key={j.month} className="card stack-xs">
                <div className="row-line">
                  <strong>{monthText(j.month, lang)}</strong>
                  {j.met !== null && <span className={`small${j.met ? '' : ' is-warn-text'}`}>{t(j.met ? 'kk_met' : 'kk_missed')}</span>}
                </div>
                <span className="small muted">{t('kk_saved_line', { spent: money(j.spentMinor, cur), left: j.savedMinor === null ? '—' : money(j.savedMinor, cur) })}</span>
                {j.reflection && <span className="small">“{j.reflection}”</span>}
              </div>
            ))}
          </div>
        )}
      </Section>
      <CategoryGroups kind="kakeibo" />
      <MainAction text={t('save')} onClick={save} busy={busy} />
    </div>
  );
}

// ───────────────────────────── Pay yourself first ─────────────────────────────

export function PayFirstScreen() {
  const { t, me, fail, toast, bump, version } = useApp();
  const { accounts } = useLookups();
  const money = useMoney();
  const [p, setP] = useState<PayFirstData | null>(null);
  const [mode, setMode] = useState<'pct' | 'fixed'>('pct');
  const [value, setValue] = useState('20');
  const [give, setGive] = useState('0');
  const [accountId, setAccountId] = useState<number | null>(null);
  const [from, setFrom] = useState<number | null>(null);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const r = await get<{ payfirst: PayFirstData }>('/budget/payfirst');
    setP(r.payfirst);
    setMode(r.payfirst.cfg.mode);
    setValue(r.payfirst.cfg.mode === 'pct' ? String(r.payfirst.cfg.value) : minorToInput(r.payfirst.cfg.value));
    setGive(String(r.payfirst.cfg.givePct));
    setAccountId(r.payfirst.cfg.accountId);
    setAmount(r.payfirst.toPutMinor > 0 ? minorToInput(r.payfirst.toPutMinor) : '');
  }, []);
  useEffect(() => {
    load().catch(fail);
  }, [load, fail, version]);
  if (!p || !me) return <Spinner />;
  const cur = me.mainCurrency;
  const minus = (m: number) => (m ? `−${money(m, cur)}` : money(0, cur));
  const live = accounts.filter((a) => !a.archived);
  const fromId = from ?? live.find((a) => a.id !== accountId)?.id ?? null;
  const saveCfg = async () => {
    const v = mode === 'pct' ? Number(value) : parseAmountInput(value);
    if (!v || (mode === 'pct' && (v < 1 || v > 90))) return toast(t('err_invalid'), { error: true });
    setBusy(true);
    try {
      await patch('/budget/cfg', { payfirst: { mode, value: v, givePct: Number(give) || 0, accountId } });
      await load();
      bump();
      toast(t('saved'));
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const putNow = async () => {
    const m = parseAmountInput(amount);
    if (!m || !fromId) return toast(t('amount_required'), { error: true });
    setBusy(true);
    try {
      await post('/budget/payfirst/put', { fromAccountId: fromId, amountMinor: m });
      await load();
      bump();
      toast(t('pf_put_done'));
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('m_payfirst')}</h1>
      <p className="muted small">{t('pf_intro')}</p>
      <div className="card stack-sm">
        <div className="tiles">
          <div className="tile">
            <span className="tile-label">{t('pf_target')}</span>
            <span className="tile-value">{money(p.targetMinor, cur)}</span>
          </div>
          <div className="tile">
            <span className="tile-label">{t('pf_paid')}</span>
            <span className="tile-value is-income">{money(p.paidMinor, cur)}</span>
          </div>
        </div>
        <Progress pct={p.targetMinor ? (p.paidMinor / p.targetMinor) * 100 : 0} label={t('pf_paid')} />
        <div className="row-line">
          <span className="muted small">{t('income')}</span>
          <span className="num">{money(p.incomeMinor, cur)}</span>
        </div>
        {p.giveMinor > 0 && (
          <div className="row-line">
            <span className="muted small">{t('pf_giving')}</span>
            <span className="num">{minus(p.giveMinor)}</span>
          </div>
        )}
        <div className="row-line">
          <span className="muted small">{t('pf_bills')}</span>
          <span className="num">{minus(p.billsMinor)}</span>
        </div>
        <div className="row-line">
          <span className="muted small">{t('spent_month', { amount: '' }).replace(/[:\s]+$/, '')}</span>
          <span className="num">{minus(p.spentMinor)}</span>
        </div>
        <div className="row-line">
          <strong>{t('pf_free')}</strong>
          <span className={`tile-value${p.freeMinor < 0 ? ' is-warn-text' : ''}`}>{money(p.freeMinor, cur)}</span>
        </div>
      </div>
      {p.cfg.accountId && (
        <Section title={t('pf_put_now')}>
          <div className="card stack-sm">
            <Field label={t('pf_from')}>{(id) => <Select id={id} value={fromId ?? 0} onChange={(v) => setFrom(Number(v))} options={live.filter((a) => a.id !== accountId).map((a) => ({ value: a.id, label: `${a.name} · ${a.currency}` }))} />}</Field>
            <Field label={t('amount')}>{(id) => <AmountField id={id} value={amount} onChange={setAmount} />}</Field>
            <Button onClick={putNow} busy={busy}>
              {t('pf_put_now')} → {p.account?.name}
            </Button>
          </div>
        </Section>
      )}
      <Section title={t('settings_title')}>
        <div className="card stack-sm">
          <Segmented label={t('pf_mode')} value={mode} onChange={(m) => { setMode(m); setValue(m === 'pct' ? '20' : ''); }} options={[{ value: 'pct', label: t('pf_pct') }, { value: 'fixed', label: t('pf_fixed') }]} />
          <Field label={mode === 'pct' ? t('pf_value_pct') : `${t('pf_value_fixed')} (${cur})`}>
            {(id) => (mode === 'pct' ? <input id={id} className="input" inputMode="numeric" maxLength={2} value={value} onChange={(e) => setValue(e.target.value.replace(/\D/g, ''))} /> : <AmountField id={id} value={value} onChange={setValue} />)}
          </Field>
          {me.islamicEnabled && <Field label={t('pf_give')}>{(id) => <input id={id} className="input" inputMode="numeric" maxLength={2} value={give} onChange={(e) => setGive(e.target.value.replace(/\D/g, ''))} />}</Field>}
          <Field label={t('pf_account')} hint={t('pf_how')}>
            {(id) => <Select id={id} value={accountId ?? 0} onChange={(v) => setAccountId(Number(v) || null)} options={[{ value: 0, label: t('pf_account_none') }, ...live.map((a) => ({ value: a.id, label: `${a.name} · ${a.currency}` }))]} />}
          </Field>
          <Button onClick={saveCfg} busy={busy}>
            {t('save')}
          </Button>
        </div>
      </Section>
    </div>
  );
}

// ───────────────────────────── Envelopes and jars ─────────────────────────────

export function EnvelopesScreen({ mode }: { mode: 'envelopes' | 'jars' }) {
  const { t, me, fail, toast, bump, version, push, confirm, lang } = useApp();
  const { categories } = useLookups();
  const money = useMoney();
  const [d, setD] = useState<EnvData | null>(null);
  const [start, setStart] = useState('');
  const [fromCats, setFromCats] = useState(true);
  const [preset, setPreset] = useState<'six' | 'barefoot'>('six');
  const [restart, setRestart] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    get<{ data: EnvData }>(`/budget/${mode}`)
      .then((r) => setD(r.data))
      .catch(fail);
  }, [mode, fail, version]);
  if (!d || !me) return <Spinner />;
  const cur = me.mainCurrency;
  const begin = async () => {
    const s = start.trim() ? parseAmountInput(start) : 0;
    if (s === null) return toast(t('err_invalid'), { error: true });
    setBusy(true);
    try {
      const r = await post<{ data: EnvData }>(mode === 'jars' ? '/budget/jars/start' : '/budget/envelopes/start', mode === 'jars' ? { preset, startMinor: s } : { startMinor: s, fromCategories: fromCats });
      setD(r.data);
      setRestart(false);
      bump();
      toast(t('saved'));
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const title = t(mode === 'jars' ? 'w_jars' : 'w_envelopes');
  if (!d.started || restart) {
    return (
      <div className="page page-form">
        <h1 className="page-title">{title}</h1>
        <p className="muted small">{t(mode === 'jars' ? 'jars_intro' : 'env_intro')}</p>
        {mode === 'jars' ? (
          <div className="stack-sm">
            {(['six', 'barefoot'] as const).map((p) => (
              <button key={p} type="button" className={`card card-btn stack-xs method-card${preset === p ? ' is-current' : ''}`} onClick={() => setPreset(p)}>
                <strong>{t(p === 'six' ? 'jars_six' : 'jars_barefoot')}</strong>
                <span className="small">{t(p === 'six' ? 'jars_six_d' : 'jars_barefoot_d')}</span>
                <span className="muted tiny">{JAR_PRESETS[p].map((j) => `${t(`jar_${j.key}` as TKey)} ${j.pct}%`).join(' · ')}</span>
              </button>
            ))}
          </div>
        ) : (
          <Toggle label={t('env_from_cats')} checked={fromCats} onChange={setFromCats} />
        )}
        <Field label={`${t('env_start_amount')} (${t('optional')})`}>{(id) => <AmountField id={id} value={start} onChange={setStart} />}</Field>
        <MainAction text={t('env_start_btn')} onClick={begin} busy={busy} />
      </div>
    );
  }
  const first = d.envelopes[0];
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{title}</h1>
        <button type="button" className="link" onClick={() => push('envelope', { mode })}>
          + {t('add')}
        </button>
      </header>
      {d.start && <p className="muted tiny">{t('env_started', { date: new Date(d.start).toLocaleDateString(lang === 'en' ? 'en-GB' : 'ru-RU') })}</p>}
      {mode === 'envelopes' && (
        <div className="card">
          <div className="row-line">
          <span>
            <span className="muted small">{t('env_to_assign')}</span>
            <br />
            <span className={`tile-value${d.toAssignMinor < 0 ? ' is-warn-text' : d.toAssignMinor > 0 ? ' is-income' : ''}`}>{money(d.toAssignMinor, cur)}</span>
          </span>
          {d.toAssignMinor > 0 && d.envelopes.length > 0 && (
            <Button small onClick={() => push('envelope-money', { mode, id: d.envelopes[0].id, action: 'assign' })}>
              {t('env_assign')}
            </Button>
          )}
          </div>
        </div>
      )}
      {d.outsideMonthMinor > 0 && <p className="notice small">{t('env_outside', { amount: money(d.outsideMonthMinor, cur) })}</p>}
      {d.envelopes.length === 0 ? (
        <Empty icon="wallet" text={t('env_intro')} action={<Button small onClick={() => push('envelope', { mode })}>{t('env_new')}</Button>} />
      ) : (
        <div className="stack-sm">
          {d.envelopes.map((e) => (
            <div key={e.id} className="card stack-sm">
              <div className="row-line">
                <button type="button" className="row-line-main link-plain" onClick={() => push('envelope', { mode, id: e.id })}>
                  <CategoryIcon icon={e.icon} color={e.color} size={18} /> <strong>{jarName(t, e, categories)}</strong>
                  {e.pct !== null && <span className="muted small"> · {e.pct}%</span>}
                </button>
                <span className={`tile-value${e.balanceMinor < 0 ? ' is-warn-text' : ''}`}>{money(e.balanceMinor, cur)}</span>
              </div>
              <Progress pct={e.targetMinor ? (e.balanceMinor / e.targetMinor) * 100 : e.assignedMinor > 0 ? (e.balanceMinor / e.assignedMinor) * 100 : 0} warn={e.balanceMinor < 0} label={jarName(t, e, categories)} />
              <span className={`tiny${e.balanceMinor < 0 ? ' is-warn-text' : ' muted'}`}>
                {e.balanceMinor < 0 ? t('env_over', { amount: money(-e.balanceMinor, cur) }) : t('env_month', { in: money(e.monthAssignedMinor, cur), out: money(e.monthSpentMinor, cur) })}
                {e.full ? ` · ${t('env_full')}` : ''}
                {e.targetMinor ? ` · ${t('ratio_of', { actual: money(Math.max(0, e.balanceMinor), cur), plan: money(e.targetMinor, cur) })}` : ''}
              </span>
              <div className="row-actions">
                {mode === 'envelopes' && (
                  <Button small kind="secondary" onClick={() => push('envelope-money', { mode, id: e.id, action: 'assign' })}>
                    {t('env_assign')}
                  </Button>
                )}
                <Button small kind="ghost" onClick={() => push('envelope-money', { mode, id: e.id, action: 'move' })}>
                  {t('env_move')}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
      {mode === 'jars' && first && <p className="muted tiny">{t('env_first_jar', { name: jarName(t, first, categories) })}</p>}
      {mode === 'jars' && (
        <Button
          kind="ghost"
          full
          icon="refresh"
          onClick={async () => {
            if (await confirm({ text: t('env_restart_q'), confirm: t('env_start_btn') })) setRestart(true);
          }}
        >
          {t('env_restart')}
        </Button>
      )}
    </div>
  );
}

/** New or edit an envelope / jar. */
export function EnvelopeEdit({ mode, id }: { mode: 'envelopes' | 'jars'; id?: number }) {
  const { t, fail, toast, bump, pop, confirm } = useApp();
  const { categories } = useLookups();
  const [d, setD] = useState<EnvData | null>(null);
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('wallet');
  const [color, setColor] = useState(COLORS[0]);
  const [cats, setCats] = useState<number[]>([]);
  const [rollover, setRollover] = useState(true);
  const [pct, setPct] = useState('');
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    get<{ data: EnvData }>(`/budget/${mode}`)
      .then((r) => {
        setD(r.data);
        const e = r.data.envelopes.find((x) => x.id === id);
        if (e) {
          setName(e.name || (e.key ? jarName(t, e) : ''));
          setIcon(e.icon);
          setColor(e.color);
          setCats(e.categoryIds);
          setRollover(e.rollover);
          setPct(e.pct !== null ? String(e.pct) : '');
          setTarget(e.targetMinor ? minorToInput(e.targetMinor) : '');
        }
      })
      .catch(fail);
  }, [mode, id, fail, t]);
  if (!d) return <Spinner />;
  const item = d.envelopes.find((x) => x.id === id);
  const taken = new Set(d.envelopes.filter((x) => x.id !== id).flatMap((x) => x.categoryIds));
  const save = async () => {
    if (!name.trim() && !(item && !item.name && !item.key)) return toast(t('err_invalid'), { error: true });
    const body: Record<string, unknown> = { icon, color, categoryIds: cats, rollover };
    if (name.trim()) body.name = name.trim();
    if (mode === 'jars') {
      body.pct = Number(pct) || 0;
      body.targetMinor = target.trim() ? parseAmountInput(target) : null;
    }
    setBusy(true);
    try {
      if (item) await patch(`/envelopes/${item.id}`, body);
      else await post(`/budget/${mode}/items`, body);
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
      <h1 className="page-title">{item ? jarName(t, item, categories) : t('env_new')}</h1>
      <Field label={t('name')}>{(fid) => <TextInput id={fid} value={name} onChange={setName} maxLength={40} placeholder={item ? jarName(t, item, categories) : undefined} />}</Field>
      <Field label={t('cat_icon')}>
        {() => (
          <div className="icon-grid">
            {ENV_ICONS.map((i) => (
              <button key={i} type="button" className={`icon-pick${icon === i ? ' is-on' : ''}`} aria-label={i} onClick={() => setIcon(i)}>
                <Icon name={i} size={18} />
              </button>
            ))}
          </div>
        )}
      </Field>
      <Field label={t('cat_color')}>
        {() => (
          <div className="swatches">
            {COLORS.map((c) => (
              <button key={c} type="button" className={`swatch${color === c ? ' is-on' : ''}`} style={{ background: c }} aria-label={c} onClick={() => setColor(c)} />
            ))}
          </div>
        )}
      </Field>
      <Field label={t('env_cats')}>
        {() => (
          <div className="chips">
            {categories
              .filter((c) => c.kind === 'expense' && !c.hidden)
              .map((c) => {
                const on = cats.includes(c.id);
                return (
                  <button key={c.id} type="button" className={`chip${on ? ' is-on' : ''}`} disabled={!on && taken.has(c.id)} onClick={() => setCats(on ? cats.filter((x) => x !== c.id) : [...cats, c.id])}>
                    {c.name}
                  </button>
                );
              })}
          </div>
        )}
      </Field>
      {mode === 'jars' ? (
        <>
          <Field label={t('env_pct')}>{(fid) => <input id={fid} className="input" inputMode="numeric" maxLength={3} value={pct} onChange={(e) => setPct(e.target.value.replace(/\D/g, ''))} />}</Field>
          <Field label={`${t('env_target')} (${t('optional')})`}>{(fid) => <AmountField id={fid} value={target} onChange={setTarget} />}</Field>
        </>
      ) : (
        <Toggle label={t('env_rollover')} hint={t('env_rollover_hint')} checked={rollover} onChange={setRollover} />
      )}
      {item && mode === 'envelopes' && (
        <Button
          kind="danger"
          full
          icon="trash"
          onClick={async () => {
            if (!(await confirm({ text: `${t('delete')}?`, danger: true, confirm: t('delete') }))) return;
            try {
              await del(`/envelopes/${item.id}`);
              bump();
              pop();
            } catch (err) {
              fail(err);
            }
          }}
        >
          {t('delete')}
        </Button>
      )}
      <MainAction text={t('save')} onClick={save} busy={busy} />
    </div>
  );
}

/** Assign money to an envelope / take it back, or move it to another envelope or jar. */
export function EnvelopeMoney({ mode, id, action }: { mode: 'envelopes' | 'jars'; id: number; action: 'assign' | 'move' }) {
  const { t, me, fail, toast, bump, pop } = useApp();
  const { categories } = useLookups();
  const money = useMoney();
  const [d, setD] = useState<EnvData | null>(null);
  const [envId, setEnvId] = useState(id);
  const [to, setTo] = useState<number | null>(null);
  const [amount, setAmount] = useState('');
  const [take, setTake] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    get<{ data: EnvData }>(`/budget/${mode}`)
      .then((r) => setD(r.data))
      .catch(fail);
  }, [mode, fail]);
  if (!d || !me) return <Spinner />;
  const cur = me.mainCurrency;
  const e = d.envelopes.find((x) => x.id === envId);
  const others = d.envelopes.filter((x) => x.id !== envId);
  const target = to ?? others[0]?.id ?? null;
  const go = async () => {
    const m = parseAmountInput(amount);
    if (!m) return toast(t('amount_required'), { error: true });
    setBusy(true);
    try {
      if (action === 'assign') await post('/envelopes/assign', { envelopeId: envId, amountMinor: take ? -m : m });
      else await post('/envelopes/move', { fromId: envId, toId: target, amountMinor: m });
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
      <h1 className="page-title">{t(action === 'assign' ? 'env_assign' : 'env_move')}</h1>
      {action === 'assign' && (
        <div className="card">
          <div className="row-line">
            <span className="muted small">{t('env_to_assign')}</span>
            <span className="tile-value">{money(d.toAssignMinor, cur)}</span>
          </div>
        </div>
      )}
      <Field label={action === 'assign' ? t(mode === 'jars' ? 'm_jars' : 'm_envelopes') : t('pf_from')}>
        {(fid) => <Select id={fid} value={envId} onChange={(v) => setEnvId(Number(v))} options={d.envelopes.map((x) => ({ value: x.id, label: `${jarName(t, x, categories)} · ${money(x.balanceMinor, cur)}` }))} />}
      </Field>
      {action === 'assign' && <Segmented label={t('env_assign')} value={take ? 'take' : 'give'} onChange={(v) => setTake(v === 'take')} options={[{ value: 'give', label: t('env_assign') }, { value: 'take', label: t('env_take') }]} />}
      {action === 'move' && others.length > 0 && (
        <Field label={t('env_move_to')}>{(fid) => <Select id={fid} value={target ?? 0} onChange={(v) => setTo(Number(v))} options={others.map((x) => ({ value: x.id, label: `${jarName(t, x, categories)} · ${money(x.balanceMinor, cur)}` }))} />}</Field>
      )}
      <Field label={t('amount')} hint={e ? t('env_left', { amount: money(e.balanceMinor, cur) }) : undefined}>
        {(fid) => <AmountField id={fid} value={amount} onChange={setAmount} />}
      </Field>
      <MainAction text={t('save')} onClick={go} busy={busy} />
    </div>
  );
}
