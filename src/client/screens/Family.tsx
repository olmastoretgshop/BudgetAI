'use client';

import { useEffect, useState } from 'react';
import { del, get, patch, post } from '../api';
import { dateText } from '../format';
import { Icon } from '../icons';
import { useApp } from '../store';
import { useFeature } from './Features';
import { Button, Done, Empty, Field, MainAction, Progress, Section, Segmented, Select, Spinner, TextInput, Toggle, useMoney } from '../ui';
import type { TKey } from '../i18n';
import { KID_JARS, type KidJar } from '@/lib/budgeting';
import { DEFAULT_CATEGORIES, defaultCategoryName } from '@/lib/categories';
import { ISLAMIC_CATEGORIES } from '@/lib/islamic';
import { minorToInput, parseAmountInput, type Currency } from '@/lib/money';
import { dayKey } from '@/lib/dates';
import { CategoryIcon } from './parts';
import { GroupStatsTab } from './GroupStats';
import { GroupIslamicTab } from './GroupIslamic';
import { ChatTab } from './Chat';
import { PeopleTab, Tabs, type Circle, type Member, type Rights } from './Together';

/*
 * Stage F, family: the household's money (shared accounts, budget, operations), family goals,
 * the to'yona book, pocket money, the shopping list, and what each adult chooses to share.
 * Children see the list, goals and their own pocket money only (the server enforces this too).
 */

type FamAccount = { id: number; name: string; currency: Currency; initialMinor: number; balanceMinor: number; archived: boolean };
type FamOp = { id: number; accountId: number; type: 'expense' | 'income'; amountMinor: number; categoryKey: string | null; note: string | null; occurredAt: string; memberId: number };
type FamGoal = { id: number; name: string; targetMinor: number; deadline: string | null; savedMinor: number; pct: number; byMember: { memberId: number; amountMinor: number }[]; entries: { id: number; memberId: number; amountMinor: number; createdAt: string; note: string | null }[] };
type ListItem = { id: number; text: string; qty: string | null; addedBy: number; doneBy: number | null; doneAt: string | null };
type Shared = { memberId: number; level: 'totals' | 'full'; currency: Currency; spentMinor: number; incomeMinor: number; totalMinor: number; accounts?: { name: string; currency: Currency; balanceMinor: number }[]; recent?: { id: number; type: string; amountMinor: number; currency: Currency; note: string | null; occurredAt: string; category: string | null }[] };
type Allowance = { id: number; childMember: number; amountMinor: number; period: 'weekly' | 'monthly'; dayNo: number; nextDate: string; active: boolean };
export type FamilyGroup = {
  circle: Circle;
  me: Member;
  rights: Rights;
  chatUnread?: number;
  features: Record<string, boolean>;
  members: Member[];
  goals: FamGoal[];
  list: ListItem[];
  pocket?: { balanceMinor: number; entries: { id: number; amountMinor: number; note: string | null; source: string; createdAt: string }[]; jars?: Record<KidJar, number> | null; split?: Record<KidJar, number> | null };
  accounts?: FamAccount[];
  month?: { spentMinor: number; incomeMinor: number; byCategory: { key: string; amountMinor: number }[] };
  budgets?: { id: number; categoryKey: string; amountMinor: number; spentMinor: number }[];
  ops?: FamOp[];
  allowances?: Allowance[];
  shared?: Shared[];
};

/** Family categories, plus the giving ones (zakat al-fitr, sadaqa…) when the family has Islamic finance on. */
const GIVING_CATS = ISLAMIC_CATEGORIES.filter((c) => c.kind === 'expense' && c.key !== 'zakat');
const catOf = (key: string | null) => [...DEFAULT_CATEGORIES, ...ISLAMIC_CATEGORIES].find((c) => c.key === key);
function useCatName() {
  const { lang } = useApp();
  return (key: string | null) => {
    const c = catOf(key);
    return c ? defaultCategoryName(c, lang) : '—';
  };
}
const nameOf = (g: { members: Member[] }, id: number) => g.members.find((m) => m.id === id)?.name ?? '—';

type Tab = 'chat' | 'money' | 'stats' | 'islamic' | 'goals' | 'toyona' | 'pocket' | 'list' | 'people';

export function FamilyTabs({ g, reload, initial }: { g: FamilyGroup; reload: () => Promise<void>; initial?: string }) {
  const { t } = useApp();
  const feat = useFeature();
  const [unread, setUnread] = useState<number>(g.chatUnread ?? 0);
  useEffect(() => setUnread(g.chatUnread ?? 0), [g.chatUnread]);
  const adult = g.me.role === 'adult';
  const f = g.features ?? {};
  const r = g.rights ?? {};
  const open = g.list.filter((i) => !i.doneAt).length;
  // Tabs follow the family's features (set by the owner) and what this person may do.
  const all: { id: Tab; label: string; badge?: number; show: boolean }[] = [
    { id: 'chat', label: feat('group_chat') === 'early' ? `${t('chat_tab')} β` : t('chat_tab'), badge: unread, show: f.chat !== false && feat('group_chat') !== 'off' },
    { id: 'money', label: t('fam_money'), show: adult && f.money !== false },
    { id: 'stats', label: t('gs_tab'), show: adult },
    { id: 'list', label: t('fam_list'), badge: open, show: f.list !== false },
    { id: 'pocket', label: adult ? t('fam_pocket') : t('fam_my_pocket'), show: f.pocket !== false },
    { id: 'goals', label: t('fam_goals'), show: f.goals !== false },
    { id: 'toyona', label: t('fam_toyona'), show: adult && f.toyona !== false && Boolean(r.toyona) },
    { id: 'islamic', label: t('gi_tab'), show: Boolean(f.islamic) },
    { id: 'people', label: t('tg_people'), show: true },
  ];
  const items = all.filter((x) => x.show);
  // The chat opens first only when asked (from the bot's notice); otherwise the first money tab.
  const [tab, setTab] = useState<Tab>(initial === 'chat' && f.chat !== false ? 'chat' : (items.find((x) => x.id !== 'chat')?.id ?? 'people'));
  if (tab === 'chat' && unread) items.forEach((x) => x.id === 'chat' && (x.badge = 0));
  useEffect(() => {
    if (!items.some((x) => x.id === tab)) setTab(items[0]?.id ?? 'people');
  }, [items, tab]);
  return (
    <>
      <Tabs value={tab} onChange={setTab} items={items} />
      {tab === 'chat' && <ChatTab circleId={g.circle.id} onSeen={() => setUnread(0)} />}
      {tab === 'money' && adult && <MoneyTab g={g} />}
      {tab === 'stats' && adult && <GroupStatsTab circleId={g.circle.id} members={g.members} />}
      {tab === 'goals' && <GoalsTab g={g} />}
      {tab === 'toyona' && adult && <ToyonaTab circle={g.circle} />}
      {tab === 'pocket' && <PocketTab g={g} />}
      {tab === 'list' && <ListTab g={g} reload={reload} />}
      {tab === 'islamic' && <GroupIslamicTab circleId={g.circle.id} me={g.me} members={g.members} />}
      {tab === 'people' && <PeopleTab circle={g.circle} me={g.me} members={g.members} reload={reload} rights={g.rights ?? {}} />}
    </>
  );
}

// ───────────────────────────── Money ─────────────────────────────

function MoneyTab({ g }: { g: FamilyGroup }) {
  const { t, lang, push } = useApp();
  const money = useMoney();
  const catName = useCatName();
  const cur = g.circle.currency;
  const accounts = (g.accounts ?? []).filter((a) => !a.archived);
  return (
    <div className="stack">
      <div className="tiles">
        <div className="tile">
          <span className="tile-label">{t('fam_spent_month')}</span>
          <span className="tile-value">{money(g.month?.spentMinor ?? 0, cur)}</span>
        </div>
        <div className="tile">
          <span className="tile-label">{t('fam_in_month')}</span>
          <span className="tile-value is-income">{money(g.month?.incomeMinor ?? 0, cur)}</span>
        </div>
      </div>
      <Section
        title={t('fam_accounts')}
        action={
          g.rights?.manage_money ? (
            <button type="button" className="link" onClick={() => push('fam-account', { circleId: g.circle.id })}>
              + {t('add')}
            </button>
          ) : undefined
        }
      >
        {accounts.length === 0 ? (
          <Empty icon="wallet" text={t('fam_accounts_empty')} action={g.rights?.manage_money ? <Button small onClick={() => push('fam-account', { circleId: g.circle.id })}>{t('fam_account_new')}</Button> : undefined} />
        ) : (
          <div className="accounts-strip">
            {accounts.map((a) => (
              <div key={a.id} className="account-chip">
                <span className="account-chip-top">
                  <Icon name="home" size={16} />
                  <span>{a.name}</span>
                </span>
                <span className="account-chip-amount">{money(a.balanceMinor, a.currency)}</span>
              </div>
            ))}
          </div>
        )}
        {accounts.length > 0 && g.rights?.manage_money && (
          <div className="grid-2">
            <Button icon="plus" onClick={() => push('fam-op', { circleId: g.circle.id })}>
              {t('fam_add_op')}
            </Button>
            <Button kind="secondary" icon="swap" onClick={() => push('fam-topup', { circleId: g.circle.id })}>
              {t('fam_topup')}
            </Button>
          </div>
        )}
      </Section>
      <Section
        title={t('fam_budget')}
        action={
          g.rights?.manage_money ? (
            <button type="button" className="link" onClick={() => push('fam-budget', { circleId: g.circle.id })}>
              + {t('add')}
            </button>
          ) : undefined
        }
      >
        {(g.budgets ?? []).length === 0 ? (
          <p className="muted small">{t('fam_budget_empty')}</p>
        ) : (
          <div className="stack-sm">
            {(g.budgets ?? []).map((b) => {
              const c = catOf(b.categoryKey);
              const over = b.spentMinor > b.amountMinor;
              return (
                <button key={b.id} type="button" className="card card-btn" disabled={!g.rights?.manage_money} onClick={() => push('fam-budget', { circleId: g.circle.id, key: b.categoryKey, amount: b.amountMinor })}>
                  <div className="row-line">
                    <span className="row-line-main">
                      <CategoryIcon icon={c?.icon ?? 'dots'} color={c?.color ?? 'var(--muted)'} size={18} />
                      {catName(b.categoryKey)}
                    </span>
                    <span className="num">
                      {money(b.spentMinor, cur)} <span className="muted">/ {money(b.amountMinor, cur)}</span>
                    </span>
                  </div>
                  <Progress pct={(b.spentMinor / b.amountMinor) * 100} warn={over} label={catName(b.categoryKey)} />
                </button>
              );
            })}
          </div>
        )}
      </Section>
      {(g.shared ?? []).length > 0 && (
        <Section title={t('fam_shared')}>
          {(g.shared ?? []).map((s) => (
            <div key={s.memberId} className="card stack-sm">
              <strong>{nameOf(g, s.memberId)}</strong>
              <span className="small">
                {t('fam_shared_line', { spent: money(s.spentMinor, s.currency), income: money(s.incomeMinor, s.currency), total: money(s.totalMinor, s.currency) })}
              </span>
              {s.accounts && (
                <span className="muted small">
                  {s.accounts.map((a) => `${a.name}: ${money(a.balanceMinor, a.currency)}`).join(' · ')}
                </span>
              )}
              {s.recent && s.recent.length > 0 && (
                <ul className="mini-ops">
                  {s.recent.slice(0, 5).map((o) => (
                    <li key={o.id}>
                      <span>{o.note || o.category || '—'}</span>
                      <span className={`num${o.type === 'income' ? ' is-income' : ''}`}>{(o.type === 'income' ? '+' : o.type === 'expense' ? '−' : '') + money(o.amountMinor, o.currency)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </Section>
      )}
      <Section title={t('fam_recent')}>
        {(g.ops ?? []).length === 0 ? (
          <p className="muted small">{t('fam_ops_empty')}</p>
        ) : (
          <div className="list">
            {(g.ops ?? []).map((o) => {
              const c = catOf(o.categoryKey);
              const acc = g.accounts?.find((a) => a.id === o.accountId);
              return (
                <button key={o.id} type="button" className="op-row" disabled={!g.rights?.manage_money} onClick={() => push('fam-op', { circleId: g.circle.id, id: o.id })}>
                  <CategoryIcon icon={c?.icon ?? 'dots'} color={c?.color ?? 'var(--muted)'} />
                  <span className="op-main">
                    <span className="op-title">{o.note || catName(o.categoryKey)}</span>
                    <span className="op-sub">
                      {nameOf(g, o.memberId)} · {acc?.name ?? ''} · {dateText(new Date(o.occurredAt), lang)}
                    </span>
                  </span>
                  <span className={`op-amount${o.type === 'income' ? ' is-income' : ''}`}>{(o.type === 'income' ? '+' : '−') + money(o.amountMinor, acc?.currency ?? cur)}</span>
                </button>
              );
            })}
          </div>
        )}
      </Section>
    </div>
  );
}

export function FamAccountNew({ circleId }: { circleId: number }) {
  const { t, toast, fail, bump, pop } = useApp();
  const [name, setName] = useState('');
  const [initial, setInitial] = useState('');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    setBusy(true);
    try {
      await post(`/circles/${circleId}/accounts`, { name: name.trim(), initialMinor: initial.trim() ? (parseAmountInput(initial) ?? 0) : 0 });
      toast(t('fam_account_added', { name: name.trim() }));
      bump();
      pop();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('fam_account_new')}</h1>
      <p className="muted small">{t('fam_account_hint')}</p>
      <Field label={t('name')}>{(id) => <TextInput id={id} value={name} onChange={setName} maxLength={40} placeholder={t('fam_account_ph')} />}</Field>
      <Field label={`${t('fam_has_now')} (${t('optional')})`}>{(id) => <input id={id} className="input" inputMode="decimal" value={initial} placeholder="0" onChange={(e) => setInitial(e.target.value.replace(/[^\d.,\s]/g, ''))} />}</Field>
      <MainAction text={t('save')} onClick={save} busy={busy} disabled={!name.trim()} />
    </div>
  );
}

function useFamily(circleId: number) {
  const { fail, pop, version } = useApp();
  const [g, setG] = useState<FamilyGroup | null>(null);
  useEffect(() => {
    get<{ group: FamilyGroup }>(`/circles/${circleId}`)
      .then((r) => setG(r.group))
      .catch((err) => {
        fail(err);
        pop();
      });
  }, [circleId, fail, pop, version]);
  return g;
}

export function FamOpEdit({ circleId, id, categoryKey }: { circleId: number; id?: number; categoryKey?: string }) {
  const { t, lang, toast, fail, bump, pop, confirm } = useApp();
  const g = useFamily(circleId);
  const existing = g?.ops?.find((o) => o.id === id);
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [accountId, setAccountId] = useState(0);
  const [amount, setAmount] = useState('');
  const [key, setKey] = useState<string>(categoryKey ?? 'food');
  const [note, setNote] = useState('');
  const [date, setDate] = useState(dayKey(new Date()));
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!g) return;
    if (existing) {
      setType(existing.type);
      setAccountId(existing.accountId);
      setAmount(minorToInput(existing.amountMinor));
      setKey(existing.categoryKey ?? (existing.type === 'expense' ? 'other_expense' : 'other_income'));
      setNote(existing.note ?? '');
      setDate(existing.occurredAt.slice(0, 10));
    } else if (!accountId) setAccountId(g.accounts?.find((a) => !a.archived)?.id ?? 0);
  }, [g, existing, accountId]);
  if (!g) return <Spinner />;
  const giving = Boolean(g.features?.islamic) || GIVING_CATS.some((c) => c.key === existing?.categoryKey);
  const cats = [...DEFAULT_CATEGORIES.filter((c) => c.kind === type), ...(type === 'expense' && giving ? GIVING_CATS : [])];
  const amountMinor = parseAmountInput(amount) ?? 0;
  const save = async () => {
    setBusy(true);
    try {
      const body = { type, accountId, amountMinor, categoryKey: key, note: note.trim() || null, occurredAt: new Date(`${date}T12:00:00+05:00`).toISOString() };
      if (existing) await patch(`/circles/${circleId}/ops/${existing.id}`, body);
      else await post(`/circles/${circleId}/ops`, body);
      toast(existing ? t('saved') : t('fam_op_added'));
      bump();
      pop();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!existing || !(await confirm({ text: t('delete_op_q'), danger: true, confirm: t('delete') }))) return;
    try {
      await del(`/circles/${circleId}/ops/${existing.id}`);
      toast(t('deleted'), { action: { label: t('undo'), onClick: () => post(`/circles/${circleId}/ops/${existing.id}/restore`).then(bump).catch(fail) } });
      bump();
      pop();
    } catch (err) {
      fail(err);
    }
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{existing ? t('fam_op_edit') : t('fam_add_op')}</h1>
      <Segmented label={t('type')} value={type} onChange={(v) => { setType(v); setKey(v === 'expense' ? 'food' : 'salary'); }} options={[{ value: 'expense', label: t('expense') }, { value: 'income', label: t('income') }]} />
      <Field label={t('amount')}>{(fid) => <input id={fid} className="input input-big" inputMode="decimal" value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))} />}</Field>
      <div className="cat-grid" role="radiogroup" aria-label={t('category')}>
        {cats.map((c) => (
          <button key={c.key} type="button" role="radio" aria-checked={key === c.key} className={`cat-tile${key === c.key ? ' is-on' : ''}`} onClick={() => setKey(c.key)}>
            <CategoryIcon icon={c.icon} color={c.color} />
            <span>{defaultCategoryName(c, lang)}</span>
          </button>
        ))}
      </div>
      <Field label={t('fam_account')}>{(fid) => <Select id={fid} value={accountId} onChange={setAccountId} options={(g.accounts ?? []).filter((a) => !a.archived || a.id === accountId).map((a) => ({ value: a.id, label: `${a.name} · ${a.currency}` }))} />}</Field>
      <Field label={`${t('note')} (${t('optional')})`}>{(fid) => <TextInput id={fid} value={note} onChange={setNote} maxLength={200} />}</Field>
      <Field label={t('date')}>{(fid) => <input id={fid} type="date" className="input" value={date} max={dayKey(new Date())} onChange={(e) => setDate(e.target.value)} />}</Field>
      {existing && (
        <Button kind="danger" icon="trash" onClick={remove}>
          {t('delete')}
        </Button>
      )}
      <MainAction text={existing ? t('save_changes') : t('fam_add_op')} onClick={save} busy={busy} disabled={!amountMinor || !accountId} />
    </div>
  );
}

export function FamTopUp({ circleId }: { circleId: number }) {
  const { t, data, toast, fail, bump, pop, reloadData } = useApp();
  const g = useFamily(circleId);
  const [famId, setFamId] = useState(0);
  const [accountId, setAccountId] = useState(0);
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (g && !famId) setFamId(g.accounts?.find((a) => !a.archived)?.id ?? 0);
  }, [g, famId]);
  const fam = g?.accounts?.find((a) => a.id === famId);
  const mine = (data?.accounts ?? []).filter((a) => !a.archived && a.currency === fam?.currency);
  useEffect(() => {
    if (mine.length && !mine.some((a) => a.id === accountId)) setAccountId(mine[0].id);
  }, [mine, accountId]);
  if (!g) return <Spinner />;
  const amountMinor = parseAmountInput(amount) ?? 0;
  const save = async () => {
    setBusy(true);
    try {
      await post(`/circles/${circleId}/topup`, { familyAccountId: famId, accountId, amountMinor });
      toast(t('fam_topped_up', { name: fam?.name ?? '' }));
      await reloadData();
      bump();
      pop();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('fam_topup')}</h1>
      <p className="muted small">{t('fam_topup_hint')}</p>
      <Field label={t('fam_to_family')}>{(fid) => <Select id={fid} value={famId} onChange={setFamId} options={(g.accounts ?? []).filter((a) => !a.archived).map((a) => ({ value: a.id, label: `${a.name} · ${a.currency}` }))} />}</Field>
      {mine.length ? (
        <Field label={t('fam_from_mine')}>{(fid) => <Select id={fid} value={accountId} onChange={setAccountId} options={mine.map((a) => ({ value: a.id, label: a.name }))} />}</Field>
      ) : (
        <p className="notice">{t('tg_no_account_in', { c: fam?.currency ?? '' })}</p>
      )}
      <Field label={t('amount')}>{(fid) => <input id={fid} className="input input-big" inputMode="decimal" value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))} />}</Field>
      <MainAction text={t('fam_topup')} onClick={save} busy={busy} disabled={!amountMinor || !accountId || !famId} />
    </div>
  );
}

export function FamBudgetEdit({ circleId, key: key0, amount: amount0 }: { circleId: number; key?: string; amount?: number }) {
  const { t, lang, toast, fail, bump, pop } = useApp();
  const [key, setKey] = useState(key0 ?? 'food');
  const [amount, setAmount] = useState(amount0 ? minorToInput(amount0) : '');
  const [busy, setBusy] = useState(false);
  const save = async (remove = false) => {
    setBusy(true);
    try {
      await post(`/circles/${circleId}/budgets`, { categoryKey: key, amountMinor: remove ? null : parseAmountInput(amount) });
      toast(remove ? t('deleted') : t('saved'));
      bump();
      pop();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('fam_budget')}</h1>
      <p className="muted small">{t('fam_budget_hint')}</p>
      <Field label={t('category')}>{(fid) => <Select id={fid} value={key} onChange={setKey} options={DEFAULT_CATEGORIES.filter((c) => c.kind === 'expense').map((c) => ({ value: c.key, label: defaultCategoryName(c, lang) }))} />}</Field>
      <Field label={t('fam_per_month')}>{(fid) => <input id={fid} className="input" inputMode="decimal" value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))} />}</Field>
      {key0 && (
        <Button kind="danger" icon="trash" onClick={() => save(true)}>
          {t('delete')}
        </Button>
      )}
      <MainAction text={t('save')} onClick={() => save()} busy={busy} disabled={!parseAmountInput(amount)} />
    </div>
  );
}

// ───────────────────────────── Goals ─────────────────────────────

function GoalsTab({ g }: { g: FamilyGroup }) {
  const { t, push } = useApp();
  const money = useMoney();
  const adult = Boolean(g.rights?.manage_goals);
  return (
    <div className="stack">
      <p className="muted small">{t('fam_goals_hint')}</p>
      {adult && (
        <Button full icon="target" onClick={() => push('fam-goal', { circleId: g.circle.id })}>
          {t('fam_goal_new')}
        </Button>
      )}
      {g.goals.length === 0 && <Empty icon="flag" text={t('fam_goals_empty')} />}
      {g.goals.map((goal) => (
        <button key={goal.id} type="button" className="card card-btn stack-sm" onClick={() => push('fam-goal', { circleId: g.circle.id, id: goal.id })}>
          <div className="row-between">
            <strong>{goal.name}</strong>
            {goal.pct >= 100 ? <Done>{t('goal_reached')}</Done> : <span className="num">{Math.round(goal.pct)}%</span>}
          </div>
          <Progress pct={goal.pct} label={goal.name} />
          <span className="muted small">{t('goal_saved', { saved: money(goal.savedMinor, g.circle.currency), target: money(goal.targetMinor, g.circle.currency) })}</span>
          {goal.byMember.length > 0 && <span className="muted tiny">{goal.byMember.map((b) => `${nameOf(g, b.memberId)} ${money(b.amountMinor, g.circle.currency)}`).join(' · ')}</span>}
        </button>
      ))}
    </div>
  );
}

export function FamGoal({ circleId, id }: { circleId: number; id?: number }) {
  const { t, lang, toast, fail, bump, pop } = useApp();
  const money = useMoney(true);
  const g = useFamily(circleId);
  const goal = g?.goals.find((x) => x.id === id);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [deadline, setDeadline] = useState('');
  const [entry, setEntry] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (goal) {
      setName(goal.name);
      setTarget(minorToInput(goal.targetMinor));
      setDeadline(goal.deadline ?? '');
    }
  }, [goal]);
  if (!g || (id && !goal)) return <Spinner />;
  const adult = Boolean(g.rights?.manage_goals);
  const cur = g.circle.currency;
  const save = async () => {
    setBusy(true);
    try {
      const body = { name: name.trim(), targetMinor: parseAmountInput(target), deadline: deadline || null };
      if (goal) await patch(`/circles/${circleId}/goals/${goal.id}`, body);
      else await post(`/circles/${circleId}/goals`, body);
      toast(t('saved'));
      bump();
      pop();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const move = async (sign: 1 | -1) => {
    const m = parseAmountInput(entry);
    if (!m || !goal) return;
    setBusy(true);
    try {
      await post(`/circles/${circleId}/goals/${goal.id}/entries`, { amountMinor: sign * m });
      toast(t(sign > 0 ? 'goal_put_done' : 'goal_take_done', { amount: money(m, cur) }));
      setEntry('');
      bump();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{goal ? goal.name : t('fam_goal_new')}</h1>
      {goal && (
        <div className="card stack-sm">
          {goal.pct >= 100 ? <Done>{t('goal_reached')}</Done> : <span className="tile-value">{Math.round(goal.pct)}%</span>}
          <Progress pct={goal.pct} label={goal.name} />
          <span className="muted small">{t('goal_saved', { saved: money(goal.savedMinor, cur), target: money(goal.targetMinor, cur) })}</span>
          <Field label={`${t('amount')} (${cur})`}>{(fid) => <input id={fid} className="input" inputMode="decimal" value={entry} placeholder="0" onChange={(e) => setEntry(e.target.value.replace(/[^\d.,\s]/g, ''))} />}</Field>
          <div className="grid-2">
            <Button kind="secondary" icon="plus" busy={busy} disabled={!parseAmountInput(entry)} onClick={() => move(1)}>
              {t('goal_put')}
            </Button>
            {adult && (
              <Button kind="secondary" icon="minus" busy={busy} disabled={!parseAmountInput(entry)} onClick={() => move(-1)}>
                {t('goal_take')}
              </Button>
            )}
          </div>
          {goal.entries.length > 0 && (
            <ul className="mini-ops">
              {goal.entries.map((e) => (
                <li key={e.id}>
                  <span>
                    {nameOf(g, e.memberId)} · {dateText(new Date(e.createdAt), lang)}
                  </span>
                  <span className={`num${e.amountMinor > 0 ? ' is-income' : ''}`}>{(e.amountMinor > 0 ? '+' : '−') + money(Math.abs(e.amountMinor), cur)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {adult && (
        <>
          <Field label={t('name')}>{(fid) => <TextInput id={fid} value={name} onChange={setName} maxLength={40} placeholder={t('fam_goal_ph')} />}</Field>
          <Field label={`${t('goal_target')} (${cur})`}>{(fid) => <input id={fid} className="input" inputMode="decimal" value={target} placeholder="0" onChange={(e) => setTarget(e.target.value.replace(/[^\d.,\s]/g, ''))} />}</Field>
          <Field label={`${t('goal_deadline')} (${t('optional')})`}>{(fid) => <input id={fid} type="date" className="input" value={deadline} onChange={(e) => setDeadline(e.target.value)} />}</Field>
          <MainAction text={t('save')} onClick={save} busy={busy} disabled={!name.trim() || !parseAmountInput(target)} />
        </>
      )}
    </div>
  );
}

// ───────────────────────────── To'yona book ─────────────────────────────

type Gift = { id: number; direction: 'given' | 'received'; person: string; occasion: string; eventDate: string; amountMinor: number | null; currency: Currency | null; item: string | null; note: string | null; returned: boolean };
type GiftPerson = { person: string; given: number; received: number; open: number };

function ToyonaTab({ circle }: { circle: Circle }) {
  const { t, lang, push, fail, version } = useApp();
  const money = useMoney();
  const [d, setD] = useState<{ gifts: Gift[]; people: GiftPerson[] } | null>(null);
  const [q, setQ] = useState('');
  useEffect(() => {
    get<{ gifts: Gift[]; people: GiftPerson[] }>(`/circles/${circle.id}/gifts`).then(setD).catch(fail);
  }, [circle.id, fail, version]);
  if (!d) return <Spinner />;
  const ql = q.trim().toLowerCase();
  const gifts = ql ? d.gifts.filter((g) => g.person.toLowerCase().includes(ql)) : d.gifts;
  const openPeople = d.people.filter((p) => p.open > 0);
  return (
    <div className="stack">
      <p className="muted small">{t('toy_hint')}</p>
      <div className="grid-2">
        <Button icon="arrow-down" onClick={() => push('gift', { circleId: circle.id, direction: 'received' })}>
          {t('toy_received_btn')}
        </Button>
        <Button kind="secondary" icon="arrow-up" onClick={() => push('gift', { circleId: circle.id, direction: 'given' })}>
          {t('toy_given_btn')}
        </Button>
      </div>
      {openPeople.length > 0 && (
        <div className="notice">
          {t('toy_to_return', { names: openPeople.slice(0, 5).map((p) => p.person).join(', ') })}
        </div>
      )}
      <TextInput value={q} onChange={setQ} placeholder={t('toy_search')} inputMode="search" />
      {gifts.length === 0 ? (
        <Empty icon="gift" text={t('toy_empty')} />
      ) : (
        <div className="list">
          {gifts.map((g) => (
            <button key={g.id} type="button" className="op-row" onClick={() => push('gift', { circleId: circle.id, id: g.id })}>
              <span className="op-icon">
                <Icon name={g.direction === 'received' ? 'arrow-down' : 'arrow-up'} size={18} />
              </span>
              <span className="op-main">
                <span className="op-title">{g.person}</span>
                <span className="op-sub">
                  {t(`toy_${g.occasion}` as never)} · {dateText(new Date(g.eventDate + 'T12:00:00+05:00'), lang)}
                  {g.item ? ` · ${g.item}` : ''}
                </span>
              </span>
              <span className="op-amount op-amount-stack">
                {g.amountMinor ? money(g.amountMinor, g.currency ?? circle.currency) : '🎁'}
                {g.direction === 'received' && g.returned && <Done>{t('toy_returned')}</Done>}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

const OCCASIONS = ['wedding', 'birth', 'birthday', 'housewarming', 'funeral', 'other'] as const;

export function GiftEdit({ circleId, id, direction: dir0 }: { circleId: number; id?: number; direction?: 'given' | 'received' }) {
  const { t, toast, fail, bump, pop, confirm } = useApp();
  const [gift, setGift] = useState<Gift | null>(null);
  const [loaded, setLoaded] = useState(!id);
  const [direction, setDirection] = useState<'given' | 'received'>(dir0 ?? 'received');
  const [person, setPerson] = useState('');
  const [occasion, setOccasion] = useState<string>('wedding');
  const [date, setDate] = useState(dayKey(new Date()));
  const [amount, setAmount] = useState('');
  const [item, setItem] = useState('');
  const [note, setNote] = useState('');
  const [returned, setReturned] = useState(false);
  const [busy, setBusy] = useState(false);
  const [people, setPeople] = useState<GiftPerson[]>([]);
  useEffect(() => {
    get<{ gifts: Gift[]; people: GiftPerson[] }>(`/circles/${circleId}/gifts`)
      .then((r) => {
        setPeople(r.people);
        const x = id ? r.gifts.find((g) => g.id === id) : null;
        if (x) {
          setGift(x);
          setDirection(x.direction);
          setPerson(x.person);
          setOccasion(x.occasion);
          setDate(x.eventDate);
          setAmount(x.amountMinor ? minorToInput(x.amountMinor) : '');
          setItem(x.item ?? '');
          setNote(x.note ?? '');
          setReturned(x.returned);
        }
        setLoaded(true);
      })
      .catch(fail);
  }, [circleId, id, fail]);
  if (!loaded) return <Spinner />;
  const match = people.find((p) => p.person.toLowerCase() === person.trim().toLowerCase());
  const save = async () => {
    setBusy(true);
    try {
      const body = { direction, person: person.trim(), occasion, eventDate: date, amountMinor: parseAmountInput(amount), item: item.trim() || null, note: note.trim() || null, returned };
      if (gift) await patch(`/circles/${circleId}/gifts/${gift.id}`, body);
      else await post(`/circles/${circleId}/gifts`, body);
      toast(t('saved'));
      bump();
      pop();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!gift || !(await confirm({ text: t('toy_delete_q'), danger: true, confirm: t('delete') }))) return;
    try {
      await del(`/circles/${circleId}/gifts/${gift.id}`);
      toast(t('deleted'));
      bump();
      pop();
    } catch (err) {
      fail(err);
    }
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('fam_toyona')}</h1>
      <Segmented label={t('fam_toyona')} value={direction} onChange={setDirection} options={[{ value: 'received', label: t('toy_received') }, { value: 'given', label: t('toy_given') }]} />
      <Field label={t('toy_person')}>{(fid) => <TextInput id={fid} value={person} onChange={setPerson} maxLength={60} placeholder={t('toy_person_ph')} />}</Field>
      {match && !gift && <p className="field-hint">{t('toy_history', { given: match.given, received: match.received })}</p>}
      <Field label={t('toy_occasion')}>{(fid) => <Select id={fid} value={occasion} onChange={setOccasion} options={OCCASIONS.map((o) => ({ value: o, label: t(`toy_${o}` as never) }))} />}</Field>
      <Field label={t('date')}>{(fid) => <input id={fid} type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />}</Field>
      <Field label={`${t('amount')} (${t('optional')})`}>{(fid) => <input id={fid} className="input" inputMode="decimal" value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))} />}</Field>
      <Field label={`${t('toy_item')} (${t('optional')})`}>{(fid) => <TextInput id={fid} value={item} onChange={setItem} maxLength={100} placeholder={t('toy_item_ph')} />}</Field>
      <Field label={`${t('note')} (${t('optional')})`}>{(fid) => <TextInput id={fid} value={note} onChange={setNote} maxLength={200} />}</Field>
      {direction === 'received' && (
        <Segmented label={t('toy_returned')} value={returned ? 'y' : 'n'} onChange={(v) => setReturned(v === 'y')} options={[{ value: 'n', label: t('toy_not_returned') }, { value: 'y', label: t('toy_returned') }]} />
      )}
      {gift && (
        <Button kind="danger" icon="trash" onClick={remove}>
          {t('delete')}
        </Button>
      )}
      <MainAction text={t('save')} onClick={save} busy={busy} disabled={!person.trim() || (!parseAmountInput(amount) && !item.trim())} />
    </div>
  );
}

// ───────────────────────────── Pocket money ─────────────────────────────

function PocketTab({ g }: { g: FamilyGroup }) {
  const feat2 = useFeature();
  const { t, push, lang } = useApp();
  const money = useMoney();
  const cur = g.circle.currency;
  if (g.me.role !== 'adult') {
    const p = g.pocket ?? { balanceMinor: 0, entries: [] };
    return (
      <div className="stack">
        <div className="card stack-sm">
          <span className="muted small">{t('fam_my_pocket')}</span>
          <span className="tile-value">{money(p.balanceMinor, cur)}</span>
          {p.jars && (p.split || p.jars.save !== 0 || p.jars.give !== 0) && (
            <div className="tiles tiles-3">
              {KID_JARS.map((j) => (
                <div key={j} className="tile">
                  <span className="tile-label">{t(`kid_${j}` as TKey)}</span>
                  <span className="tile-value">{money(p.jars![j], cur)}</span>
                </div>
              ))}
            </div>
          )}
          <Button icon="minus" onClick={() => push('pocket', { circleId: g.circle.id, childId: g.me.id })}>
            {t('pocket_spent_btn')}
          </Button>
          {feat2('learn') !== 'off' && (
            <Button kind="secondary" icon="book" onClick={() => push('learn')}>
              {t('le_child_btn')}
            </Button>
          )}
        </div>
        <ul className="mini-ops">
          {p.entries.map((e) => (
            <li key={e.id}>
              <span>
                {e.note || t(e.source === 'allowance' ? 'pocket_allowance' : e.amountMinor > 0 ? 'pocket_given_word' : 'pocket_spent_word')} · {dateText(new Date(e.createdAt), lang)}
              </span>
              <span className={`num${e.amountMinor > 0 ? ' is-income' : ''}`}>{(e.amountMinor > 0 ? '+' : '−') + money(Math.abs(e.amountMinor), cur)}</span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  const kids = g.members.filter((m) => m.role === 'child' && !m.leftAt);
  return (
    <div className="stack">
      <p className="muted small">{t('pocket_hint')}</p>
      {kids.length === 0 ? (
        <Empty icon="star" text={t('pocket_no_kids')} />
      ) : (
        <div className="list">
          {kids.map((k) => {
            const a = g.allowances?.find((x) => x.childMember === k.id && x.active);
            return (
              <button key={k.id} type="button" className="op-row" onClick={() => push('pocket', { circleId: g.circle.id, childId: k.id })}>
                <span className="op-icon">
                  <Icon name="star" size={18} />
                </span>
                <span className="op-main">
                  <span className="op-title">{k.name}</span>
                  <span className="op-sub">{a ? t(a.period === 'weekly' ? 'pocket_weekly_line' : 'pocket_monthly_line', { amount: money(a.amountMinor, cur) }) : t('pocket_no_allowance')}</span>
                </span>
                <span className="op-amount">{money(k.pocketMinor ?? 0, cur)}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

const WEEKDAYS = { en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'], uz: ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'] };

export function PocketScreen({ circleId, childId }: { circleId: number; childId: number }) {
  const { t, lang, toast, fail, bump, version } = useApp();
  const money = useMoney(true);
  const g = useFamily(circleId);
  const [h, setH] = useState<{ child: Member; balanceMinor: number; entries: { id: number; amountMinor: number; note: string | null; source: string; createdAt: string; jar?: string | null }[]; jars?: Record<KidJar, number>; split?: Record<KidJar, number> | null } | null>(null);
  const [jar, setJar] = useState<'auto' | KidJar>('auto');
  const [useJars, setUseJars] = useState(false);
  const [split, setSplit] = useState<Record<KidJar, string>>({ spend: '55', save: '30', give: '15' });
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [period, setPeriod] = useState<'weekly' | 'monthly'>('weekly');
  const [dayNo, setDayNo] = useState('1');
  const [allow, setAllow] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  useEffect(() => {
    get<typeof h>(`/circles/${circleId}/pocket/${childId}`).then(setH).catch(fail);
  }, [circleId, childId, fail, version]);
  const current = g?.allowances?.find((a) => a.childMember === childId && a.active);
  useEffect(() => {
    if (current) {
      setPeriod(current.period);
      setDayNo(String(current.dayNo));
      setAllow(minorToInput(current.amountMinor));
      const sp = (current as { split?: Record<KidJar, number> | null }).split;
      setUseJars(Boolean(sp));
      if (sp) setSplit({ spend: String(sp.spend), save: String(sp.save), give: String(sp.give) });
    }
  }, [current]);
  if (!g || !h) return <Spinner />;
  const cur = g.circle.currency;
  const adult = Boolean(g.rights?.pocket);
  const act = async (kind: 'give' | 'spend') => {
    const m = parseAmountInput(amount);
    if (!m) return;
    setBusy(kind);
    try {
      const chosen = jar === 'auto' ? (kind === 'spend' ? 'spend' : null) : jar;
      await post(`/circles/${circleId}/pocket/${childId}`, { kind, amountMinor: m, note: note.trim() || null, jar: chosen });
      toast(kind === 'give' ? t('pocket_given_toast', { amount: money(m, cur), name: h.child.name }) : t('pocket_spent_toast', { amount: money(m, cur) }));
      setAmount('');
      setNote('');
      bump();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };
  const saveAllowance = async (stop = false) => {
    setBusy('allow');
    try {
      const sp = useJars ? { spend: Number(split.spend) || 0, save: Number(split.save) || 0, give: Number(split.give) || 0 } : null;
      await post(`/circles/${circleId}/allowance`, stop ? { childMember: childId, active: false } : { childMember: childId, amountMinor: parseAmountInput(allow), period, dayNo: Number(dayNo), split: sp });
      toast(stop ? t('pocket_allowance_stopped') : t('pocket_allowance_set'));
      bump();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };
  const days = WEEKDAYS[lang as 'en' | 'ru' | 'uz'] ?? WEEKDAYS.en;
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('fam_pocket')}: {h.child.name}</h1>
      <div className="card stack-sm">
        <span className="muted small">{t('pocket_balance')}</span>
        <span className="tile-value">{money(h.balanceMinor, cur)}</span>
        {h.jars && (h.split || h.jars.save !== 0 || h.jars.give !== 0) && (
          <div className="tiles tiles-3">
            {KID_JARS.map((j) => (
              <div key={j} className="tile">
                <span className="tile-label">{t(`kid_${j}` as TKey)}</span>
                <span className="tile-value">{money(h.jars![j], cur)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      <Field label={`${t('amount')} (${cur})`}>{(fid) => <input id={fid} className="input" inputMode="decimal" value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))} />}</Field>
      {(h.split || (h.jars && (h.jars.save !== 0 || h.jars.give !== 0))) && (
        <Field label={t('kid_jar')}>
          {() => <Segmented label={t('kid_jar')} value={jar} onChange={setJar} options={[{ value: 'auto' as const, label: h.split ? t('kid_auto') : t('kid_spend') }, ...KID_JARS.map((j) => ({ value: j, label: t(`kid_${j}` as TKey) }))]} />}
        </Field>
      )}
      <Field label={`${t('note')} (${t('optional')})`}>{(fid) => <TextInput id={fid} value={note} onChange={setNote} maxLength={100} />}</Field>
      <div className="grid-2">
        {adult && (
          <Button icon="plus" busy={busy === 'give'} disabled={!parseAmountInput(amount)} onClick={() => act('give')}>
            {t('pocket_give')}
          </Button>
        )}
        <Button kind="secondary" icon="minus" busy={busy === 'spend'} disabled={!parseAmountInput(amount)} onClick={() => act('spend')}>
          {t('pocket_spent_btn')}
        </Button>
      </div>
      {adult && (
        <Section title={t('pocket_allowance_title')}>
          {current && <Done>{t(current.period === 'weekly' ? 'pocket_weekly_line' : 'pocket_monthly_line', { amount: money(current.amountMinor, cur) })}</Done>}
          <Segmented label={t('pocket_allowance_title')} value={period} onChange={(p) => { setPeriod(p); setDayNo('1'); }} options={[{ value: 'weekly', label: t('pocket_weekly') }, { value: 'monthly', label: t('pocket_monthly') }]} />
          {period === 'weekly' ? (
            <Segmented label={t('pocket_day')} value={dayNo} onChange={setDayNo} options={days.map((d, i) => ({ value: String(i + 1), label: d }))} />
          ) : (
            <Field label={t('pocket_day_of_month')}>{(fid) => <input id={fid} className="input" inputMode="numeric" value={dayNo} onChange={(e) => setDayNo(e.target.value.replace(/\D/g, '').slice(0, 2))} />}</Field>
          )}
          <Field label={`${t('amount')} (${cur})`}>{(fid) => <input id={fid} className="input" inputMode="decimal" value={allow} placeholder="0" onChange={(e) => setAllow(e.target.value.replace(/[^\d.,\s]/g, ''))} />}</Field>
          <Toggle label={t('kid_split')} hint={t('kid_split_hint')} checked={useJars} onChange={setUseJars} />
          {useJars && (
            <div className="grid-3">
              {KID_JARS.map((j) => (
                <Field key={j} label={`${t(`kid_${j}` as TKey)}, %`}>
                  {(fid) => <input id={fid} className="input" inputMode="numeric" maxLength={3} value={split[j]} onChange={(e) => setSplit({ ...split, [j]: e.target.value.replace(/\D/g, '') })} />}
                </Field>
              ))}
            </div>
          )}
          <div className="grid-2">
            <Button busy={busy === 'allow'} disabled={!parseAmountInput(allow) || !(Number(dayNo) >= 1)} onClick={() => saveAllowance()}>
              {t('save')}
            </Button>
            {current && (
              <Button kind="ghost" onClick={() => saveAllowance(true)}>
                {t('pocket_stop')}
              </Button>
            )}
          </div>
        </Section>
      )}
      {adult && <LearnEarn circleId={circleId} childId={childId} hasPuldon={Boolean(h.child.userId)} currency={cur} />}
      <Section title={t('history_title')}>
        <ul className="mini-ops">
          {h.entries.map((e) => (
            <li key={e.id}>
              <span>
                {e.note || t(e.source === 'allowance' ? 'pocket_allowance' : e.amountMinor > 0 ? 'pocket_given_word' : 'pocket_spent_word')} · {dateText(new Date(e.createdAt), lang)}
              </span>
              <span className={`num${e.amountMinor > 0 ? ' is-income' : ''}`}>{(e.amountMinor > 0 ? '+' : '−') + money(Math.abs(e.amountMinor), cur)}</span>
            </li>
          ))}
        </ul>
      </Section>
    </div>
  );
}

// ───────────────────────────── Shopping list ─────────────────────────────

function ListTab({ g, reload }: { g: FamilyGroup; reload: () => Promise<void> }) {
  const { t, fail, toast } = useApp();
  const [text, setText] = useState('');
  const [qty, setQty] = useState('');
  const [items, setItems] = useState(g.list);
  useEffect(() => setItems(g.list), [g.list]);
  const add = async () => {
    if (!text.trim()) return;
    try {
      const r = await post<{ item: ListItem }>(`/circles/${g.circle.id}/list`, { text: text.trim(), qty: qty.trim() || null });
      setItems([r.item, ...items]);
      setText('');
      setQty('');
    } catch (err) {
      fail(err);
    }
  };
  const toggle = async (it: ListItem) => {
    const done = !it.doneAt;
    setItems(items.map((x) => (x.id === it.id ? { ...x, doneAt: done ? new Date().toISOString() : null, doneBy: done ? g.me.id : null } : x))); // instant tick
    try {
      await post(`/circles/${g.circle.id}/list/${it.id}`, { done });
    } catch (err) {
      fail(err);
      await reload();
    }
  };
  const clearDone = async () => {
    try {
      await del(`/circles/${g.circle.id}/list/done`);
      toast(t('fam_list_cleared'));
      await reload();
    } catch (err) {
      fail(err);
    }
  };
  const open = items.filter((i) => !i.doneAt);
  const done = items.filter((i) => i.doneAt);
  return (
    <div className="stack">
      {g.rights?.list && (
        <div className="row-input">
          <input className="input" value={text} maxLength={80} placeholder={t('fam_list_ph')} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && add()} />
          <input className="input input-narrow" value={qty} maxLength={20} placeholder={t('fam_qty')} onChange={(e) => setQty(e.target.value)} />
          <Button small icon="plus" label={t('add')} onClick={add} disabled={!text.trim()} />
        </div>
      )}
      {items.length === 0 && <Empty icon="cart" text={t('fam_list_empty')} />}
      <ul className="shop-list">
        {[...open, ...done].map((it) => (
          <li key={it.id} className={it.doneAt ? 'is-done' : ''}>
            <button type="button" className={`check-btn${it.doneAt ? ' is-on' : ''}`} aria-pressed={!!it.doneAt} aria-label={it.text} disabled={!g.rights?.list} onClick={() => toggle(it)}>
              {it.doneAt ? <Icon name="check" size={16} /> : null}
            </button>
            <span className="row-main">
              <span className="row-title">
                {it.text}
                {it.qty ? <span className="muted"> · {it.qty}</span> : null}
              </span>
              <span className="row-sub">{it.doneAt ? t('fam_bought_by', { name: nameOf(g, it.doneBy ?? 0) }) : t('fam_added_by', { name: nameOf(g, it.addedBy) })}</span>
            </span>
          </li>
        ))}
      </ul>
      {done.length > 0 && g.rights?.list && (
        <Button kind="ghost" icon="trash" onClick={clearDone}>
          {t('fam_list_clear')}
        </Button>
      )}
    </div>
  );
}

/** Learn and earn: a parent picks a lesson and a reward; when the child finishes it, the reward goes into their Save jar. */
function LearnEarn({ circleId, childId, hasPuldon, currency }: { circleId: number; childId: number; hasPuldon: boolean; currency: Currency }) {
  const { t, fail, toast, version, bump } = useApp();
  const money = useMoney(true);
  const [d, setD] = useState<{ rewards: { id: number; childMember: number; lessonKey: string; title: string; amountMinor: number; done: boolean }[]; lessons: { key: string; title: string; course: string; kids: boolean }[] } | null>(null);
  const [lesson, setLesson] = useState('');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    get<NonNullable<typeof d>>(`/circles/${circleId}/learn`)
      .then((r) => {
        setD(r);
        setLesson((x) => x || (r.lessons.find((l) => l.kids) ?? r.lessons[0])?.key || '');
      })
      .catch(fail);
  }, [circleId, fail, version]);
  if (!d) return null;
  const mine = d.rewards.filter((r) => r.childMember === childId);
  const give = async () => {
    const m = parseAmountInput(amount);
    if (!m || !lesson) return;
    setBusy(true);
    try {
      await post(`/circles/${circleId}/learn`, { childMember: childId, lessonKey: lesson, amountMinor: m });
      setAmount('');
      toast(t('le_sent'));
      bump();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const cancel = async (id: number) => {
    try {
      await del(`/circles/${circleId}/learn/${id}`);
      bump();
    } catch (err) {
      fail(err);
    }
  };
  const sorted = [...d.lessons].sort((a, b) => Number(b.kids) - Number(a.kids));
  return (
    <Section title={`📚 ${t('le_title')}`}>
      <div className="card stack-sm">
        <p className="muted small">{t('le_intro')}</p>
        {!hasPuldon ? (
          <p className="notice small">{t('le_needs_puldon')}</p>
        ) : (
          <>
            <Field label={t('le_lesson')}>{(id) => <Select id={id} value={lesson} onChange={setLesson} options={sorted.map((l) => ({ value: l.key, label: `${l.kids ? '⭐ ' : ''}${l.title} · ${l.course}` }))} />}</Field>
            <Field label={`${t('le_reward')} (${currency})`}>{(id) => <input id={id} className="input" inputMode="decimal" value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))} />}</Field>
            <Button busy={busy} disabled={!parseAmountInput(amount) || !lesson} onClick={give}>
              {t('le_give')}
            </Button>
          </>
        )}
        {mine.length > 0 && (
          <ul className="mini-ops">
            {mine.map((r) => (
              <li key={r.id}>
                <span>
                  {r.done ? '✓ ' : '⏳ '}
                  {r.title}
                </span>
                <span className="num">
                  {money(r.amountMinor, currency)}
                  {!r.done && (
                    <button type="button" className="link small" onClick={() => cancel(r.id)}>
                      {' '}
                      {t('cancel')}
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Section>
  );
}
