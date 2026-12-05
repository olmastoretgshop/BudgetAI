'use client';

import { useCallback, useEffect, useState } from 'react';
import { del, get, post } from '../api';
import { dateText } from '../format';
import { Icon } from '../icons';
import { useApp } from '../store';
import { useFeature } from './Features';
import { openTelegramLink } from '../telegram';
import { Button, Done, Empty, FriendBadge, IconButton, Section, Spinner, TextInput, useMoney } from '../ui';
import type { Currency } from '@/lib/money';
import { FamilyTabs } from './Family';
import { GroupStatsTab } from './GroupStats';
import { GroupIslamicTab } from './GroupIslamic';
import { ChatTab } from './Chat';

/*
 * Stage F: family and friends groups ("Together").
 * Home shows your groups; a group page has tabs; inviting people is one tap everywhere it makes sense.
 */

export type Kind = 'family' | 'friends';
export type Member = { id: number; circleId: number; userId: number | null; name: string; role: string; isOwner: boolean; isAdmin: boolean; rights: Record<string, boolean> | null; shareLevel: string; leftAt: string | null; net?: number; pocketMinor?: number | null; badge?: number };
export type Circle = { id: number; kind: Kind; name: string; currency: Currency; createdBy: number; description: string | null; emoji: string | null; features: Record<string, boolean> | null; memberPerms: Record<string, boolean> | null };
export type Rights = Record<string, boolean>;
export type SplitShare = { memberId: number; shareMinor: number; units: number };
export type Split = { id: number; eventId: number | null; paidBy: number; amountMinor: number; note: string; mode: string; occurredAt: string; createdBy: number; personalOpId: number | null; qurbani?: 'sheep' | 'cow' | 'camel' | null; shares: SplitShare[] };
export type Settlement = { id: number; fromMember: number; toMember: number; amountMinor: number; note: string | null; createdAt: string; createdBy: number };
export type GapRound = { round: number; dueDate: string; recipient: number; paid: number[] };
export type Gap = { id: number; name: string; amountMinor: number; dayOfMonth: number; startMonth: string; order: number[]; currentRound: number; potMinor: number; rounds: GapRound[]; stoppedAt: string | null; createdBy: number };
export type Event = { id: number; name: string; startsOn: string; endsOn: string | null; closedAt: string | null; totalMinor: number };
export type Challenge = { id: number; kind: 'no_spend' | 'save'; startsOn: string; endsOn: string; board: { memberId: number; score: number; days: number }[] };
export type FriendsGroup = { circle: Circle; me: Member; rights: Rights; features: Record<string, boolean>; chatUnread?: number; members: Member[]; expenses: Split[]; settlements: Settlement[]; suggested: { from: number; to: number; amountMinor: number }[]; events: Event[]; gaps: Gap[]; challenges: Challenge[] };

/** Telegram's share sheet with a ready message: the easiest way to bring someone in. */
export function shareInvite(link: string, text: string) {
  openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`);
}

/** Creates (or reuses) an invite link and opens the share sheet. */
export function useInvite() {
  const { t, me, fail } = useApp();
  return async (circle: Pick<Circle, 'id' | 'name' | 'kind'>, opts: { memberId?: number; name?: string; role?: 'adult' | 'child' } = {}) => {
    try {
      const r = await post<{ invite: { link: string } }>(`/circles/${circle.id}/invite`, { memberId: opts.memberId, role: opts.role });
      const who = me?.firstName ?? '';
      const text = opts.name
        ? t(circle.kind === 'family' ? 'tg_share_family_named' : 'tg_share_friends_named', { name: opts.name, who, group: circle.name })
        : t(circle.kind === 'family' ? 'tg_share_family' : 'tg_share_friends', { who, group: circle.name });
      shareInvite(r.invite.link, text);
    } catch (err) {
      fail(err);
    }
  };
}

// ───────────────────────────── Home section ─────────────────────────────

type MyCircle = Circle & { me: Member; members: number; unread?: number };

export function TogetherSection() {
  const { t, push, version, fail } = useApp();
  const money = useMoney();
  const [list, setList] = useState<{ circles: MyCircle[]; counts: Record<Kind, number>; limits: Record<Kind, number> } | null>(null);
  const [bal, setBal] = useState<{ circleId: number; net: number; currency: Currency }[]>([]);
  useEffect(() => {
    Promise.all([get<{ circles: MyCircle[]; counts: Record<Kind, number>; limits: Record<Kind, number> }>('/circles'), get<{ balances: { circleId: number; net: number; currency: Currency }[] }>('/together/balances')])
      .then(([a, b]) => {
        setList(a);
        setBal(b.balances);
      })
      .catch(fail);
  }, [version, fail]);
  if (!list) return null;
  const canFamily = list.counts.family < list.limits.family;
  const canFriends = list.counts.friends < list.limits.friends;
  return (
    <Section title={t('tg_title')}>
      <div className="stack-sm">
        {list.circles.map((c) => {
          const b = bal.find((x) => x.circleId === c.id);
          return (
            <button key={c.id} type="button" className="card card-btn together-card" onClick={() => push('circle', { id: c.id })}>
              <span className="together-icon">
                <Icon name={c.kind === 'family' ? 'home' : 'users'} size={20} />
              </span>
              <span className="row-main">
                <span className="row-title">
                  {c.name}
                  {c.unread ? <span className="chip-badge" aria-label={t('chat_unread', { n: c.unread })}>{c.unread}</span> : null}
                </span>
                <span className="row-sub">
                  {t(c.kind === 'family' ? 'tg_family' : 'tg_friends')} · {c.members === 1 ? t('tg_members_one') : t('tg_members_n', { n: c.members })}
                </span>
              </span>
              {b && (
                <span className={`together-net${b.net > 0 ? ' is-income' : b.net < 0 ? ' is-warn-text' : ''}`}>
                  {b.net === 0 ? <Done>{t('tg_even')}</Done> : b.net > 0 ? t('tg_owed_you', { amount: money(b.net, b.currency) }) : t('tg_you_owe', { amount: money(-b.net, b.currency) })}
                </span>
              )}
            </button>
          );
        })}
        {list.circles.length === 0 && <p className="muted small">{t('tg_pitch')}</p>}
        {(canFamily || canFriends) && (
          <div className="grid-2">
            {canFamily && (
              <Button kind="secondary" small icon="home" onClick={() => push('circle-new', { kind: 'family' })}>
                {t('tg_new_family')}
              </Button>
            )}
            {canFriends && (
              <Button kind="secondary" small icon="users" onClick={() => push('circle-new', { kind: 'friends' })}>
                {t('tg_new_friends')}
              </Button>
            )}
          </div>
        )}
      </div>
    </Section>
  );
}

// ───────────────────────────── Group page ─────────────────────────────

export function CircleScreen({ id, tab }: { id: number; tab?: string }) {
  const { t, fail, version, pop, push } = useApp();
  const [g, setG] = useState<any>(null);
  const load = useCallback(async () => {
    try {
      setG((await get<{ group: unknown }>(`/circles/${id}`)).group);
    } catch (err) {
      fail(err);
      pop();
    }
  }, [id, fail, pop]);
  useEffect(() => {
    load();
  }, [load, version]);
  const invite = useInvite();
  if (!g) return <Spinner />;
  const c: Circle = g.circle;
  const rights: Rights = g.rights ?? {};
  return (
    <div className="page">
      <header className="page-head">
        <div className="group-head">
          <span className="group-emoji" aria-hidden="true">
            {c.emoji ?? (c.kind === 'family' ? '🏠' : '👥')}
          </span>
          <div>
            <h1 className="page-title">{c.name}</h1>
            <p className="muted small">
              {t(c.kind === 'family' ? 'tg_family' : 'tg_friends')} · {c.currency}
            </p>
          </div>
        </div>
        <div className="head-actions">
          {rights.invite && (
            <Button small icon="share" onClick={() => invite(c)}>
              {t('tg_invite')}
            </Button>
          )}
          {rights.edit_group && <IconButton icon="settings" label={t('tg_settings')} onClick={() => push('circle-settings', { id: c.id })} />}
        </div>
      </header>
      {c.description && <p className="group-desc">{c.description}</p>}
      {g.vote && <DeleteVoteBanner g={g} reload={load} />}
      {c.kind === 'friends' ? <FriendsTabs g={g as FriendsGroup} reload={load} initial={tab} /> : <FamilyTabs g={g} reload={load} initial={tab} />}
    </div>
  );
}

/** Chips row that scrolls sideways: the tabs of a group. */
export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { id: T; label: string; badge?: number }[] }) {
  return (
    <div className="chips chips-scroll" role="tablist">
      {items.map((x) => (
        <button key={x.id} type="button" role="tab" aria-selected={value === x.id} className={`chip${value === x.id ? ' is-on' : ''}`} onClick={() => onChange(x.id)}>
          {x.label}
          {x.badge ? <span className="chip-badge">{x.badge}</span> : null}
        </button>
      ))}
    </div>
  );
}

// ───────────────────────────── People (both kinds) ─────────────────────────────

export function PeopleTab({ circle, me, members, reload, rights }: { circle: Circle; me: Member; members: Member[]; reload: () => Promise<void>; rights: Rights }) {
  const { t, push, toast, fail } = useApp();
  const invite = useInvite();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const adult = Boolean(rights.manage_people);
  const canInvite = Boolean(rights.invite);
  const active = members.filter((m) => !m.leftAt);
  const add = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      await post(`/circles/${circle.id}/members`, { name: name.trim(), role: 'adult' });
      toast(t('tg_name_added', { name: name.trim() }));
      setName('');
      await reload();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="stack">
      <div className="list">
        {active.map((m) => (
          <div key={m.id} className="row">
            <span className="row-icon">
              <Icon name={m.role === 'child' ? 'star' : 'user'} size={18} />
            </span>
            <button type="button" className="row-main row-link" onClick={() => push('member', { circleId: circle.id, memberId: m.id })}>
              <span className="row-title">
                {m.name}
                {m.id === me.id ? ` · ${t('tg_you')}` : ''} <FriendBadge level={m.badge ?? 0} />
              </span>
              <span className="row-sub">
                {[m.isOwner ? t('tg_owner') : m.isAdmin ? t('tg_admin') : null, circle.kind === 'family' ? t(m.role === 'child' ? 'tg_child' : 'tg_adult') : null, m.userId ? t('tg_on_puldon') : t('tg_just_name')].filter(Boolean).join(' · ')}
              </span>
            </button>
            <span className="row-right">
              {m.userId ? (
                <Done>{t('tg_joined')}</Done>
              ) : canInvite ? (
                <Button small kind="secondary" icon="send" onClick={() => invite(circle, { memberId: m.id, name: m.name })}>
                  {t('tg_invite_name')}
                </Button>
              ) : null}
            </span>
          </div>
        ))}
      </div>
      {adult && (
        <>
          <div className="row-input">
            <TextInput value={name} onChange={setName} maxLength={40} placeholder={t('tg_add_name_ph')} />
            <Button small kind="secondary" icon="plus" busy={busy} disabled={!name.trim()} onClick={add}>
              {t('add')}
            </Button>
          </div>
          <p className="muted small">{t(circle.kind === 'family' ? 'tg_names_hint_family' : 'tg_names_hint')}</p>
        </>
      )}
      {canInvite && (
        <>
          <div className="invite-card card stack-sm">
            <strong>{t(circle.kind === 'family' ? 'tg_invite_family_title' : 'tg_invite_friends_title')}</strong>
            <span className="muted small">{t(circle.kind === 'family' ? 'tg_invite_family_text' : 'tg_invite_friends_text')}</span>
            <div className="grid-2">
              <Button icon="share" onClick={() => invite(circle, circle.kind === 'family' ? { role: 'adult' } : {})}>
                {t(circle.kind === 'family' ? 'tg_invite_adult' : 'tg_invite')}
              </Button>
              {circle.kind === 'family' && (
                <Button kind="secondary" icon="star" onClick={() => invite(circle, { role: 'child' })}>
                  {t('tg_invite_child')}
                </Button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

// ───────────────────────────── Friends tabs ─────────────────────────────

type FTab = 'chat' | 'bills' | 'balances' | 'stats' | 'islamic' | 'gap' | 'trips' | 'challenges' | 'people';

function FriendsTabs({ g, reload, initial }: { g: FriendsGroup; reload: () => Promise<void>; initial?: string }) {
  const { t } = useApp();
  const feat = useFeature();
  const f: Record<string, boolean> = { ...(g.features ?? {}), ...(feat('group_chat') === 'off' ? { chat: false } : {}) };
  const [tab, setTab] = useState<FTab>(initial === 'chat' && f.chat !== false ? 'chat' : 'bills');
  const [unread, setUnread] = useState<number>(g.chatUnread ?? 0);
  useEffect(() => setUnread(g.chatUnread ?? 0), [g.chatUnread]);
  const owe = g.suggested.filter((s) => s.from === g.me.id).length;
  const items: { id: FTab; label: string; badge?: number }[] = [
    ...(f.chat !== false ? [{ id: 'chat' as FTab, label: feat('group_chat') === 'early' ? `${t('chat_tab')} β` : t('chat_tab'), badge: tab === 'chat' ? 0 : unread }] : []),
    { id: 'bills', label: t('tg_bills') },
    { id: 'balances', label: t('tg_balances'), badge: owe },
    { id: 'stats', label: t('gs_tab') },
    ...(f.gap !== false ? [{ id: 'gap' as FTab, label: t('tg_gap') }] : []),
    ...(f.trips !== false ? [{ id: 'trips' as FTab, label: t('tg_trips') }] : []),
    ...(f.challenges !== false ? [{ id: 'challenges' as FTab, label: t('tg_challenges') }] : []),
    ...(f.islamic ? [{ id: 'islamic' as FTab, label: t('gi_tab') }] : []),
    { id: 'people', label: t('tg_people') },
  ];
  useEffect(() => {
    if (!items.some((x) => x.id === tab)) setTab('bills');
  }, [items, tab]);
  return (
    <>
      <Tabs value={tab} onChange={setTab} items={items} />
      {tab === 'chat' && <ChatTab circleId={g.circle.id} onSeen={() => setUnread(0)} />}
      {tab === 'bills' && <BillsTab g={g} />}
      {tab === 'balances' && <BalancesTab g={g} reload={reload} />}
      {tab === 'stats' && <GroupStatsTab circleId={g.circle.id} members={g.members} />}
      {tab === 'gap' && <GapTab g={g} reload={reload} />}
      {tab === 'trips' && <TripsTab g={g} />}
      {tab === 'challenges' && <ChallengesTab g={g} reload={reload} />}
      {tab === 'islamic' && <GroupIslamicTab circleId={g.circle.id} me={g.me} members={g.members} />}
      {tab === 'people' && <PeopleTab circle={g.circle} me={g.me} members={g.members} reload={reload} rights={g.rights ?? {}} />}
    </>
  );
}

const nameOf = (g: { members: Member[] }, id: number) => g.members.find((m) => m.id === id)?.name ?? '—';

function BillsTab({ g }: { g: FriendsGroup }) {
  const { t, lang, push } = useApp();
  const money = useMoney();
  const cur = g.circle.currency;
  return (
    <div className="stack">
      {g.rights?.add_bills && (
        <Button full icon="plus" onClick={() => push('split', { circleId: g.circle.id })}>
          {t('tg_add_bill')}
        </Button>
      )}
      {g.expenses.length === 0 ? (
        <Empty icon="list" text={t('tg_bills_empty')} />
      ) : (
        <div className="list">
          {g.expenses.map((e) => {
            const mine = e.shares.find((s) => s.memberId === g.me.id)?.shareMinor ?? 0;
            return (
              <button key={e.id} type="button" className="op-row" onClick={() => push('split', { circleId: g.circle.id, id: e.id })}>
                <span className="op-icon">
                  <Icon name="list" size={18} />
                </span>
                <span className="op-main">
                  <span className="op-title">{e.note}</span>
                  <span className="op-sub">
                    {t('tg_paid_by', { name: nameOf(g, e.paidBy) })} · {dateText(new Date(e.occurredAt), lang)}
                    {e.eventId ? ` · ${g.events.find((x) => x.id === e.eventId)?.name ?? ''}` : ''}
                  </span>
                </span>
                <span className="op-amount op-amount-stack">
                  {money(e.amountMinor, cur)}
                  <span className="op-sub">{t('tg_your_share', { amount: money(mine, cur) })}</span>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function BalancesTab({ g, reload }: { g: FriendsGroup; reload: () => Promise<void> }) {
  const { t, push, lang, confirm, fail, toast } = useApp();
  const money = useMoney();
  const invite = useInvite();
  const cur = g.circle.currency;
  const members = g.members.filter((m) => !m.leftAt || (m.net ?? 0) !== 0);
  const remove = async (s: Settlement) => {
    if (!(await confirm({ text: t('tg_settle_delete_q'), danger: true, confirm: t('delete') }))) return;
    try {
      await del(`/circles/${g.circle.id}/settlements/${s.id}`);
      toast(t('deleted'));
      await reload();
    } catch (err) {
      fail(err);
    }
  };
  return (
    <div className="stack">
      <div className="list">
        {members.map((m) => (
          <div key={m.id} className="row">
            <span className="row-main">
              <span className="row-title">
                {m.name}
                {m.id === g.me.id ? ` · ${t('tg_you')}` : ''}
              </span>
            </span>
            <span className={`row-right num${(m.net ?? 0) > 0 ? ' is-income' : (m.net ?? 0) < 0 ? ' is-warn-text' : ''}`}>
              {(m.net ?? 0) === 0 ? <Done>{t('tg_even')}</Done> : (m.net ?? 0) > 0 ? t('tg_gets', { amount: money(m.net ?? 0, cur) }) : t('tg_owes', { amount: money(-(m.net ?? 0), cur) })}
            </span>
          </div>
        ))}
      </div>
      <Section title={t('tg_to_settle')}>
        {g.suggested.length === 0 ? (
          <div className="card stack-sm">
            <Done>{t('tg_all_even')}</Done>
          </div>
        ) : (
          <div className="list">
            {g.suggested.map((s, i) => {
              const from = g.members.find((m) => m.id === s.from);
              return (
                <div key={i} className="row">
                  <span className="row-main">
                    <span className="row-title">
                      {nameOf(g, s.from)} → {nameOf(g, s.to)}
                    </span>
                    <span className="row-sub num">{money(s.amountMinor, cur)}</span>
                  </span>
                  <span className="row-right row-actions">
                    {from && !from.userId && (
                      <Button small kind="ghost" icon="send" label={t('tg_remind_share')} onClick={() => invite(g.circle, { memberId: from.id, name: from.name })} />
                    )}
                    {g.rights?.add_bills && (
                      <Button small kind="secondary" onClick={() => push('settle', { circleId: g.circle.id, from: s.from, to: s.to, amount: s.amountMinor })}>
                        {t('tg_record_paid')}
                      </Button>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        )}
        {g.rights?.add_bills && (
          <Button kind="ghost" icon="handshake" onClick={() => push('settle', { circleId: g.circle.id })}>
            {t('tg_record_other')}
          </Button>
        )}
      </Section>
      {g.settlements.length > 0 && (
        <Section title={t('tg_settled_history')}>
          <div className="list">
            {g.settlements.map((s) => (
              <div key={s.id} className="row">
                <span className="row-main">
                  <span className="row-title">
                    {nameOf(g, s.fromMember)} → {nameOf(g, s.toMember)}
                  </span>
                  <span className="row-sub">{dateText(new Date(s.createdAt), lang)}</span>
                </span>
                <span className="row-right row-actions">
                  <span className="num">{money(s.amountMinor, cur)}</span>
                  <Button small kind="ghost" icon="trash" label={t('delete')} onClick={() => remove(s)} />
                </span>
              </div>
            ))}
          </div>
        </Section>
      )}
    </div>
  );
}

function GapTab({ g, reload }: { g: FriendsGroup; reload: () => Promise<void> }) {
  const { t, push, lang, toast, fail, confirm } = useApp();
  const money = useMoney();
  const cur = g.circle.currency;
  const [busy, setBusy] = useState<string | null>(null);
  const mark = async (gap: Gap, round: number, memberId: number, paid: boolean) => {
    const k = `${gap.id}:${round}:${memberId}`;
    if (busy) return;
    setBusy(k);
    try {
      await post(`/circles/${g.circle.id}/gaps/${gap.id}/pay`, { round, memberId, paid });
      toast(paid ? t('tg_gap_marked', { name: nameOf(g, memberId) }) : t('tg_gap_unmarked'));
      await reload();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };
  const stop = async (gap: Gap) => {
    if (!(await confirm({ text: t('tg_gap_stop_q', { name: gap.name }), danger: true, confirm: t('tg_gap_stop') }))) return;
    try {
      await post(`/circles/${g.circle.id}/gaps/${gap.id}/stop`);
      toast(t('tg_gap_stopped'));
      await reload();
    } catch (err) {
      fail(err);
    }
  };
  return (
    <div className="stack">
      <p className="muted small">{t('tg_gap_explain')}</p>
      {g.rights?.manage_gap && (
        <Button full icon="repeat" onClick={() => push('gap-new', { circleId: g.circle.id })}>
          {t('tg_gap_new')}
        </Button>
      )}
      {g.gaps.length === 0 && <Empty icon="repeat" text={t('tg_gap_empty')} />}
      {g.gaps.map((gap) => {
        const cur0 = gap.currentRound >= 0 ? gap.rounds[gap.currentRound] : null;
        return (
          <div key={gap.id} className="card stack-sm">
            <div className="row-between">
              <strong>{gap.name}</strong>
              {gap.stoppedAt ? <span className="muted small">{t('tg_gap_stopped')}</span> : gap.currentRound < 0 ? <Done>{t('tg_gap_finished')}</Done> : null}
            </div>
            <span className="muted small">{t('tg_gap_line', { amount: money(gap.amountMinor, cur), pot: money(gap.potMinor, cur), day: gap.dayOfMonth })}</span>
            {cur0 && !gap.stoppedAt && (
              <div className="gap-now stack-sm">
                <span className="small">
                  {t('tg_gap_now', { name: nameOf(g, cur0.recipient), date: dateText(new Date(cur0.dueDate + 'T12:00:00+05:00'), lang) })}
                </span>
                <div className="chips">
                  {gap.order
                    .filter((id) => id !== cur0.recipient)
                    .map((id) => {
                      const paid = cur0.paid.includes(id);
                      return (
                        <button key={id} type="button" className={`chip${paid ? ' is-on' : ''}`} aria-pressed={paid} disabled={busy === `${gap.id}:${cur0.round}:${id}`} onClick={() => mark(gap, cur0.round, id, !paid)}>
                          {paid ? <Icon name="check" size={14} /> : null} {nameOf(g, id)}
                        </button>
                      );
                    })}
                </div>
                <span className="muted tiny">{t('tg_gap_paid_n', { n: cur0.paid.length, total: gap.order.length - 1 })}</span>
              </div>
            )}
            <ol className="gap-order">
              {gap.rounds.map((r) => (
                <li key={r.round} className={r.round === gap.currentRound ? 'is-now' : r.round < gap.currentRound || gap.currentRound < 0 ? 'is-past' : ''}>
                  <span>{nameOf(g, r.recipient)}</span>
                  <span className="muted tiny">{dateText(new Date(r.dueDate + 'T12:00:00+05:00'), lang)}</span>
                </li>
              ))}
            </ol>
            {!gap.stoppedAt && gap.currentRound >= 0 && g.rights?.manage_gap && (
              <Button small kind="ghost" onClick={() => stop(gap)}>
                {t('tg_gap_stop')}
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function TripsTab({ g }: { g: FriendsGroup }) {
  const { t, push, lang } = useApp();
  const money = useMoney();
  return (
    <div className="stack">
      <p className="muted small">{t('tg_trips_explain')}</p>
      {g.rights?.manage_trips && (
        <Button full icon="plane" onClick={() => push('event-new', { circleId: g.circle.id })}>
          {t('tg_trip_new')}
        </Button>
      )}
      {g.events.length === 0 && <Empty icon="plane" text={t('tg_trips_empty')} />}
      <div className="list">
        {g.events.map((e) => (
          <button key={e.id} type="button" className="op-row" onClick={() => push('event', { circleId: g.circle.id, eventId: e.id })}>
            <span className="op-icon">
              <Icon name="plane" size={18} />
            </span>
            <span className="op-main">
              <span className="op-title">{e.name}</span>
              <span className="op-sub">{dateText(new Date(e.startsOn + 'T12:00:00+05:00'), lang)}</span>
            </span>
            <span className="op-amount op-amount-stack">
              {money(e.totalMinor, g.circle.currency)}
              {e.closedAt && <Done>{t('tg_closed')}</Done>}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ChallengesTab({ g, reload }: { g: FriendsGroup; reload: () => Promise<void> }) {
  const { t, push, toast, fail, me } = useApp();
  const [busy, setBusy] = useState<number | null>(null);
  const join = async (c: Challenge, on: boolean) => {
    setBusy(c.id);
    try {
      await post(`/circles/${g.circle.id}/challenges/${c.id}/join`, { join: on });
      toast(on ? t('tg_ch_joined') : t('tg_ch_left'));
      await reload();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="stack">
      <p className="muted small">{t('tg_ch_explain')}</p>
      {g.rights?.manage_challenges && (
        <Button full icon="flag" onClick={() => push('challenge-new', { circleId: g.circle.id })}>
          {t('tg_ch_new')}
        </Button>
      )}
      {g.challenges.length === 0 && <Empty icon="flag" text={t('tg_ch_empty')} />}
      {g.challenges.map((c) => {
        const inIt = c.board.some((b) => b.memberId === g.me.id);
        return (
          <div key={c.id} className="card stack-sm">
            <div className="row-between">
              <strong>{t(c.kind === 'no_spend' ? 'tg_ch_no_spend' : 'tg_ch_save')}</strong>
              {inIt ? <Done>{t('tg_ch_in')}</Done> : null}
            </div>
            <span className="muted small">
              {c.startsOn} — {c.endsOn}
            </span>
            <ol className="board">
              {c.board.map((b, i) => (
                <li key={b.memberId} className={b.memberId === g.me.id ? 'is-me' : ''}>
                  <span>
                    {i === 0 && b.score > 0 ? '🏆 ' : `${i + 1}. `}
                    {nameOf(g, b.memberId)}
                  </span>
                  <span className="num">{c.kind === 'no_spend' ? t('tg_ch_days', { n: b.score, of: b.days }) : `${b.score}%`}</span>
                </li>
              ))}
            </ol>
            {me && (
              <Button small kind={inIt ? 'ghost' : 'secondary'} busy={busy === c.id} onClick={() => join(c, !inIt)}>
                {inIt ? t('tg_ch_leave') : t('tg_ch_join')}
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ───────────────────────────── Joining from a link ─────────────────────────────

export type InvitePreview = { code: string; circle: { id: number; name: string; kind: Kind; members: number }; inviter: string | null; slotName: string | null; role: string };

/** Shown when Puldon was opened from a group link: what it is, and one tap to join. */
export function JoinCircleCard({ invite, onDone }: { invite: InvitePreview; onDone: (circleId: number | null) => void }) {
  const { t, fail, toast } = useApp();
  const [busy, setBusy] = useState(false);
  const accept = async () => {
    setBusy(true);
    try {
      const r = await post<{ circleId: number }>(`/invites/${invite.code}/accept`);
      toast(t('tg_joined_toast', { group: invite.circle.name }));
      onDone(r.circleId);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="card stack join-circle">
      <span className="together-icon big">
        <Icon name={invite.circle.kind === 'family' ? 'home' : 'users'} size={28} />
      </span>
      <strong className="tile-value">{invite.circle.name}</strong>
      <span className="muted">
        {t(invite.circle.kind === 'family' ? 'tg_join_family_text' : 'tg_join_friends_text', { who: invite.inviter ?? '—', n: invite.circle.members })}
      </span>
      {invite.slotName && <span className="notice">{t('tg_join_as', { name: invite.slotName })}</span>}
      <Button full busy={busy} onClick={accept}>
        {t('tg_join_btn')}
      </Button>
      <Button full kind="ghost" onClick={() => onDone(null)}>
        {t('tg_join_later')}
      </Button>
    </div>
  );
}

export function JoinCircleScreen({ invite }: { invite: InvitePreview }) {
  const { pop, push, bump } = useApp();
  return (
    <div className="page page-form">
      <JoinCircleCard
        invite={invite}
        onDone={(id) => {
          pop();
          bump();
          if (id) push('circle', { id });
        }}
      />
    </div>
  );
}

// ───────────────────────────── Deleting: everyone votes ─────────────────────────────

type Vote = { startedBy: number; startedAt: string; approved: number[]; need: number[] };

function DeleteVoteBanner({ g, reload }: { g: { circle: Circle; me: Member; members: Member[]; vote: Vote }; reload: () => Promise<void> }) {
  const { t, toast, fail, bump, pop } = useApp();
  const [busy, setBusy] = useState<string | null>(null);
  const v = g.vote;
  const who = g.members.find((m) => m.id === v.startedBy)?.name ?? '—';
  const mine = v.need.includes(g.me.id) && !v.approved.includes(g.me.id);
  const waiting = v.need.filter((id) => !v.approved.includes(id)).map((id) => g.members.find((m) => m.id === id)?.name ?? '').filter(Boolean);
  const act = async (action: 'approve' | 'reject' | 'cancel') => {
    setBusy(action);
    try {
      const r = await post<{ deleted?: boolean }>(`/circles/${g.circle.id}/delete-vote`, { action });
      if (r.deleted) {
        toast(t('tg_group_deleted'));
        bump();
        pop();
        return;
      }
      toast(action === 'approve' ? t('tg_vote_yes_done') : action === 'reject' ? t('tg_vote_no_done') : t('tg_vote_cancelled'));
      await reload();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };
  return (
    <div className="card stack-sm vote-banner" role="alert">
      <strong>{t('tg_vote_title', { who })}</strong>
      <span className="small">{t('tg_vote_progress', { n: v.approved.length, total: v.need.length })}</span>
      {waiting.length > 0 && <span className="muted small">{t('tg_vote_waiting', { names: waiting.join(', ') })}</span>}
      {mine && (
        <div className="grid-2">
          <Button kind="danger" busy={busy === 'approve'} onClick={() => act('approve')}>
            {t('tg_vote_yes')}
          </Button>
          <Button kind="secondary" busy={busy === 'reject'} onClick={() => act('reject')}>
            {t('tg_vote_no')}
          </Button>
        </div>
      )}
      {!mine && v.approved.includes(g.me.id) && <Done>{t('tg_vote_you_agreed')}</Done>}
      {g.me.isOwner && (
        <Button small kind="ghost" busy={busy === 'cancel'} onClick={() => act('cancel')}>
          {t('tg_vote_cancel')}
        </Button>
      )}
    </div>
  );
}
