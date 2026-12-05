'use client';

import { useEffect, useMemo, useState } from 'react';
import { del, get, patch, post } from '../api';
import { dateText } from '../format';
import { Icon } from '../icons';
import { useApp } from '../store';
import { Button, Done, Field, MainAction, Section, Segmented, Select, Spinner, TextInput, Toggle, useMoney } from '../ui';
import { CURRENCIES, minorToInput, parseAmountInput, type Currency } from '@/lib/money';
import { dayKey } from '@/lib/dates';
import { useInvite, type Circle, type FriendsGroup, type Member, type Rights } from './Together';
import { ADMIN_ONLY, DEFAULT_MEMBER_PERMS as DEFAULTS, FEATURES, GROUP_EMOJIS, memberPermsOf, RIGHTS, type Kind } from '@/lib/circlePerms';

/* Stage F forms: new group, bills, settling up, gap, trips, challenges, a member's settings. */

function useGroup<T = FriendsGroup>(circleId: number) {
  const { fail, pop, version } = useApp();
  const [g, setG] = useState<T | null>(null);
  useEffect(() => {
    get<{ group: T }>(`/circles/${circleId}`)
      .then((r) => setG(r.group))
      .catch((err) => {
        fail(err);
        pop();
      });
  }, [circleId, fail, pop, version]);
  return g;
}

const todayKey = () => dayKey(new Date());

/** Shared save flow: spinner, a toast that says what happened, refresh, back. */
function useSave() {
  const { toast, fail, bump, pop } = useApp();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, okText: string, after: 'pop' | 'stay' = 'pop') => {
    if (busy) return false;
    setBusy(true);
    try {
      await fn();
      toast(okText);
      bump();
      if (after === 'pop') pop();
      return true;
    } catch (err) {
      fail(err);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

// ───────────────────────────── New group ─────────────────────────────

export function CircleNew({ kind }: { kind: 'family' | 'friends' }) {
  const { t, me, push, pop, toast, fail, bump } = useApp();
  const [name, setName] = useState('');
  const [currency, setCurrency] = useState<Currency>(me?.mainCurrency ?? 'UZS');
  const [busy, setBusy] = useState(false);
  const save = async () => {
    if (!name.trim() || busy) return;
    setBusy(true);
    try {
      const r = await post<{ circle: Circle }>('/circles', { kind, name: name.trim(), currency });
      toast(t('tg_created', { name: r.circle.name }));
      bump();
      pop();
      push('circle', { id: r.circle.id });
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{t(kind === 'family' ? 'tg_new_family' : 'tg_new_friends')}</h1>
      <p className="muted">{t(kind === 'family' ? 'tg_family_pitch' : 'tg_friends_pitch')}</p>
      <Field label={t('name')}>{(id) => <TextInput id={id} value={name} onChange={setName} maxLength={40} placeholder={t(kind === 'family' ? 'tg_family_name_ph' : 'tg_friends_name_ph')} />}</Field>
      <Field label={t('currency')} hint={t('tg_currency_hint')}>
        {() => <Segmented label={t('currency')} value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />}
      </Field>
      <MainAction text={t('tg_create')} onClick={save} busy={busy} disabled={!name.trim()} />
    </div>
  );
}

// ───────────────────────────── A bill ─────────────────────────────

type Mode = 'equal' | 'shares' | 'exact';

type Animal = 'sheep' | 'cow' | 'camel';
const ANIMAL_SHARES: Record<Animal, number> = { sheep: 1, cow: 7, camel: 7 };
export type SplitPrefill = { note?: string; amountMinor?: number; qurbani?: Animal; people?: number[]; mode?: Mode };

export function SplitEdit({ circleId, id, prefill }: { circleId: number; id?: number; prefill?: SplitPrefill }) {
  const { t, data, confirm } = useApp();
  const money = useMoney(true);
  const g = useGroup(circleId);
  const invite = useInvite();
  const { busy, run } = useSave();
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [paidBy, setPaidBy] = useState(0);
  const [mode, setMode] = useState<Mode>('equal');
  const [picked, setPicked] = useState<Record<number, boolean>>({});
  const [units, setUnits] = useState<Record<number, string>>({});
  const [exact, setExact] = useState<Record<number, string>>({});
  const [eventId, setEventId] = useState(0);
  const [date, setDate] = useState(todayKey());
  const [accountId, setAccountId] = useState(0);
  const [categoryId, setCategoryId] = useState(0);
  const [qurbani, setQurbani] = useState<Animal | ''>('');
  const existing = g?.expenses.find((e) => e.id === id);

  useEffect(() => {
    if (!g) return;
    const active = g.members.filter((m) => !m.leftAt);
    if (existing) {
      setAmount(minorToInput(existing.amountMinor));
      setNote(existing.note);
      setPaidBy(existing.paidBy);
      setMode(existing.mode as Mode);
      setPicked(Object.fromEntries(existing.shares.map((s) => [s.memberId, true])));
      setUnits(Object.fromEntries(existing.shares.map((s) => [s.memberId, String(s.units)])));
      setExact(Object.fromEntries(existing.shares.map((s) => [s.memberId, minorToInput(s.shareMinor)])));
      setEventId(existing.eventId ?? 0);
      setDate(existing.occurredAt.slice(0, 10));
      setQurbani(existing.qurbani ?? '');
    } else {
      setPaidBy(g.me.id);
      setPicked(Object.fromEntries(active.filter((m) => !prefill?.people || prefill.people.includes(m.id)).map((m) => [m.id, true])));
      if (prefill?.note) setNote(prefill.note);
      if (prefill?.amountMinor) setAmount(minorToInput(prefill.amountMinor));
      if (prefill?.qurbani) setQurbani(prefill.qurbani);
      if (prefill?.mode) setMode(prefill.mode);
    }
  }, [g, existing, prefill]);

  const amountMinor = parseAmountInput(amount) ?? 0;
  const members = g ? g.members.filter((m) => !m.leftAt || existing?.shares.some((s) => s.memberId === m.id)) : [];
  const chosen = members.filter((m) => picked[m.id]);
  const preview = useMemo(() => {
    if (!amountMinor || !chosen.length || mode === 'exact') return null;
    const u = chosen.map((m) => (mode === 'equal' ? 1 : Number(units[m.id] ?? '1') || 0));
    const total = u.reduce((a, b) => a + b, 0);
    return total ? new Map(chosen.map((m, i) => [m.id, Math.round((amountMinor * u[i]) / total)])) : null;
  }, [amountMinor, chosen, mode, units]);
  const exactSum = chosen.reduce((s, m) => s + (parseAmountInput(exact[m.id] ?? '') ?? 0), 0);
  // Qurbani: one share each (equal) or several shares per person — never more than the animal carries.
  const qShares = mode === 'shares' ? chosen.reduce((s, m) => s + (Number(units[m.id] ?? '1') || 0), 0) : chosen.length;
  const qMax = qurbani ? ANIMAL_SHARES[qurbani] : 0;
  const qBad = Boolean(qurbani) && (mode === 'exact' || qShares < 1 || qShares > qMax);

  if (!g) return <Spinner />;
  const islamic = Boolean(g.features?.islamic) || Boolean(existing?.qurbani);
  const cur = g.circle.currency;
  const myAccounts = (data?.accounts ?? []).filter((a) => !a.archived && a.currency === cur);
  const expenseCats = (data?.categories ?? []).filter((c) => c.kind === 'expense' && !c.hidden);

  const save = () => {
    if (!amountMinor || !note.trim() || !chosen.length) return;
    const shares = chosen.map((m) => (mode === 'equal' ? { memberId: m.id } : mode === 'shares' ? { memberId: m.id, units: Number(units[m.id] ?? '1') || 0 } : { memberId: m.id, amount: parseAmountInput(exact[m.id] ?? '') ?? 0 }));
    const body: Record<string, unknown> = { amountMinor, note: note.trim(), paidBy, mode, shares, eventId: eventId || null, occurredAt: new Date(`${date}T12:00:00+05:00`).toISOString() };
    if (islamic) body.qurbani = qurbani || null;
    if (!existing && accountId && paidBy === g.me.id) {
      body.accountId = accountId;
      body.categoryId = categoryId || null;
    }
    return run(async () => {
      if (existing) await patch(`/circles/${circleId}/splits/${existing.id}`, body);
      else await post(`/circles/${circleId}/splits`, body);
      // Names not on Puldon don't see their share: offer to send it.
      const offline = chosen.filter((m) => !m.userId && m.id !== paidBy);
      if (!existing && offline.length && (await confirm({ text: t('tg_send_shares_q', { names: offline.map((m) => m.name).join(', ') }), confirm: t('tg_send') }))) {
        await invite(g.circle, offline.length === 1 ? { memberId: offline[0].id, name: offline[0].name } : {});
      }
    }, existing ? t('saved') : t('tg_bill_added'));
  };
  const remove = async () => {
    if (!existing || !(await confirm({ text: t('tg_bill_delete_q'), danger: true, confirm: t('delete') }))) return;
    await run(() => del(`/circles/${circleId}/splits/${existing.id}`), t('deleted'));
  };

  return (
    <div className="page page-form">
      <h1 className="page-title">{existing ? t('tg_bill_edit') : t('tg_add_bill')}</h1>
      <Field label={`${t('amount')} (${cur})`}>{(fid) => <input id={fid} className="input input-big" inputMode="decimal" value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))} />}</Field>
      <Field label={t('tg_bill_what')}>{(fid) => <TextInput id={fid} value={note} onChange={setNote} maxLength={100} placeholder={t('tg_bill_what_ph')} />}</Field>
      <Field label={t('tg_paid_by_label')}>{(fid) => <Select id={fid} value={paidBy} onChange={setPaidBy} options={members.filter((m) => !m.leftAt).map((m) => ({ value: m.id, label: m.id === g.me.id ? `${m.name} (${t('tg_you')})` : m.name }))} />}</Field>
      {islamic && (
        <Field label={`${t('gi_qurbani')} (${t('optional')})`} hint={qurbani ? t('gi_qurbani_hint', { n: qMax }) : undefined}>
          {(fid) => (
            <Select
              id={fid}
              value={qurbani}
              onChange={(v) => {
                setQurbani(v);
                if (v && mode === 'exact') setMode('equal');
              }}
              options={[{ value: '', label: '—' }, ...(['sheep', 'cow', 'camel'] as Animal[]).map((a) => ({ value: a, label: t(`gi_animal_${a}`) }))]}
            />
          )}
        </Field>
      )}
      <Field label={t('tg_split_how')}>
        {() => <Segmented label={t('tg_split_how')} value={mode} onChange={setMode} options={[{ value: 'equal', label: t('tg_equal') }, { value: 'shares', label: t('tg_by_shares') }, ...(qurbani ? [] : [{ value: 'exact' as Mode, label: t('tg_exact') }])]} />}
      </Field>
      {qurbani && (
        <p className={`field-hint${qBad ? ' is-warn' : ''}`} role="status">
          {qBad ? t('gi_qurbani_too_many', { n: qShares, max: qMax }) : t('gi_qurbani_ok', { n: qShares, max: qMax })}
        </p>
      )}
      <div className="list">
        {members.map((m) => (
          <div key={m.id} className="row">
            <button type="button" className={`check-btn${picked[m.id] ? ' is-on' : ''}`} aria-pressed={!!picked[m.id]} aria-label={m.name} onClick={() => setPicked({ ...picked, [m.id]: !picked[m.id] })}>
              {picked[m.id] ? <Icon name="check" size={16} /> : null}
            </button>
            <span className="row-main">
              <span className="row-title">{m.name}</span>
            </span>
            <span className="row-right">
              {picked[m.id] && mode === 'shares' && <input className="input input-narrow" inputMode="numeric" value={units[m.id] ?? '1'} onChange={(e) => setUnits({ ...units, [m.id]: e.target.value.replace(/\D/g, '').slice(0, 3) })} aria-label={t('tg_by_shares')} />}
              {picked[m.id] && mode === 'exact' && <input className="input input-mid" inputMode="decimal" value={exact[m.id] ?? ''} placeholder="0" onChange={(e) => setExact({ ...exact, [m.id]: e.target.value.replace(/[^\d.,\s]/g, '') })} aria-label={t('amount')} />}
              {picked[m.id] && preview && <span className="num muted small">{money(preview.get(m.id) ?? 0, cur)}</span>}
            </span>
          </div>
        ))}
      </div>
      {mode === 'exact' && amountMinor > 0 && (
        <p className={`field-hint${exactSum === amountMinor ? '' : ' is-warn'}`}>{exactSum === amountMinor ? t('tg_exact_ok') : t('tg_exact_left', { amount: money(amountMinor - exactSum, cur) })}</p>
      )}
      {g.events.some((e) => !e.closedAt || e.id === eventId) && (
        <Field label={`${t('tg_trip')} (${t('optional')})`}>
          {(fid) => <Select id={fid} value={eventId} onChange={setEventId} options={[{ value: 0, label: '—' }, ...g.events.filter((e) => !e.closedAt || e.id === eventId).map((e) => ({ value: e.id, label: e.name }))]} />}
        </Field>
      )}
      <Field label={t('date')}>{(fid) => <input id={fid} type="date" className="input" value={date} max={todayKey()} onChange={(e) => setDate(e.target.value)} />}</Field>
      {!existing && paidBy === g.me.id && (
        <Section title={t('tg_my_puldon')}>
          {myAccounts.length ? (
            <>
              <Field label={t('tg_take_from')} hint={t('tg_take_from_hint')}>
                {(fid) => <Select id={fid} value={accountId} onChange={setAccountId} options={[{ value: 0, label: t('tg_dont_record') }, ...myAccounts.map((a) => ({ value: a.id, label: a.name }))]} />}
              </Field>
              {accountId > 0 && (
                <Field label={t('category')}>{(fid) => <Select id={fid} value={categoryId} onChange={setCategoryId} options={[{ value: 0, label: '—' }, ...expenseCats.map((c) => ({ value: c.id, label: c.name }))]} />}</Field>
              )}
            </>
          ) : (
            <p className="muted small">{t('tg_no_account_in', { c: cur })}</p>
          )}
        </Section>
      )}
      {existing && (
        <Button kind="danger" icon="trash" onClick={remove}>
          {t('delete')}
        </Button>
      )}
      <MainAction text={existing ? t('save_changes') : t('tg_add_bill')} onClick={save} busy={busy} disabled={!amountMinor || !note.trim() || !chosen.length || (mode === 'exact' && exactSum !== amountMinor) || qBad} />
    </div>
  );
}

// ───────────────────────────── Settle up ─────────────────────────────

export function SettleForm({ circleId, from: from0, to: to0, amount: amount0 }: { circleId: number; from?: number; to?: number; amount?: number }) {
  const { t, data } = useApp();
  const g = useGroup(circleId);
  const { busy, run } = useSave();
  const [from, setFrom] = useState(from0 ?? 0);
  const [to, setTo] = useState(to0 ?? 0);
  const [amount, setAmount] = useState(amount0 ? minorToInput(amount0) : '');
  const [note, setNote] = useState('');
  const [accountId, setAccountId] = useState(0);
  useEffect(() => {
    if (!g) return;
    if (!from) setFrom(g.members.find((m) => m.id !== g.me.id)?.id ?? g.me.id);
    if (!to) setTo(g.me.id);
  }, [g, from, to]);
  if (!g) return <Spinner />;
  const cur = g.circle.currency;
  const iAmIn = from === g.me.id || to === g.me.id;
  const myAccounts = (data?.accounts ?? []).filter((a) => !a.archived && a.currency === cur);
  const amountMinor = parseAmountInput(amount) ?? 0;
  const opts = g.members.filter((m) => !m.leftAt || (m.net ?? 0) !== 0).map((m) => ({ value: m.id, label: m.id === g.me.id ? `${m.name} (${t('tg_you')})` : m.name }));
  const save = () =>
    run(
      () => post(`/circles/${circleId}/settlements`, { fromMember: from, toMember: to, amountMinor, note: note.trim() || null, accountId: iAmIn && accountId ? accountId : null }),
      t('tg_settle_done', { amount: minorToInput(amountMinor), c: cur }),
    );
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('tg_record_paid')}</h1>
      <Field label={t('tg_who_paid')}>{(fid) => <Select id={fid} value={from} onChange={setFrom} options={opts} />}</Field>
      <Field label={t('tg_to_whom')}>{(fid) => <Select id={fid} value={to} onChange={setTo} options={opts} />}</Field>
      <Field label={`${t('amount')} (${cur})`}>{(fid) => <input id={fid} className="input input-big" inputMode="decimal" value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))} />}</Field>
      <Field label={`${t('note')} (${t('optional')})`}>{(fid) => <TextInput id={fid} value={note} onChange={setNote} maxLength={100} />}</Field>
      {iAmIn && myAccounts.length > 0 && (
        <Field label={t(from === g.me.id ? 'tg_take_from' : 'tg_put_into')} hint={t(from === g.me.id ? 'tg_settle_out_hint' : 'tg_settle_in_hint')}>
          {(fid) => <Select id={fid} value={accountId} onChange={setAccountId} options={[{ value: 0, label: t('tg_dont_record') }, ...myAccounts.map((a) => ({ value: a.id, label: a.name }))]} />}
        </Field>
      )}
      <MainAction text={t('tg_record_paid')} onClick={save} busy={busy} disabled={!amountMinor || from === to} />
    </div>
  );
}

// ───────────────────────────── Gap ─────────────────────────────

function monthOptions(lang: string) {
  const out: { value: string; label: string }[] = [];
  const now = new Date();
  for (let i = 0; i < 4; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 15));
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
    out.push({ value: key, label: d.toLocaleDateString(lang === 'uz' ? 'uz-Latn' : lang, { month: 'long', year: 'numeric', timeZone: 'UTC' }) });
  }
  return out;
}

export function GapNew({ circleId }: { circleId: number }) {
  const { t, lang, confirm } = useApp();
  const g = useGroup(circleId);
  const invite = useInvite();
  const { busy, run } = useSave();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [day, setDay] = useState('10');
  const months = useMemo(() => monthOptions(lang), [lang]);
  const [start, setStart] = useState(months[0].value);
  const [order, setOrder] = useState<number[]>([]);
  useEffect(() => {
    if (g) setOrder(g.members.filter((m) => !m.leftAt).map((m) => m.id));
  }, [g]);
  if (!g) return <Spinner />;
  const all = g.members.filter((m) => !m.leftAt);
  const nameOf = (id: number) => g.members.find((m) => m.id === id)?.name ?? '';
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= order.length) return;
    const next = [...order];
    [next[i], next[j]] = [next[j], next[i]];
    setOrder(next);
  };
  const toggle = (id: number) => setOrder(order.includes(id) ? order.filter((x) => x !== id) : [...order, id]);
  const amountMinor = parseAmountInput(amount) ?? 0;
  const save = () =>
    run(async () => {
      await post(`/circles/${circleId}/gaps`, { name: name.trim(), amountMinor, dayOfMonth: Number(day), startMonth: start, order });
      const offline = all.filter((m) => order.includes(m.id) && !m.userId);
      if (offline.length && (await confirm({ text: t('tg_gap_share_q', { names: offline.map((m) => m.name).join(', ') }), confirm: t('tg_send') }))) await invite(g.circle);
    }, t('tg_gap_created', { name: name.trim() }));
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('tg_gap_new')}</h1>
      <p className="muted small">{t('tg_gap_explain')}</p>
      <Field label={t('name')}>{(fid) => <TextInput id={fid} value={name} onChange={setName} maxLength={40} placeholder={t('tg_gap_name_ph')} />}</Field>
      <Field label={`${t('tg_gap_each')} (${g.circle.currency})`}>{(fid) => <input id={fid} className="input" inputMode="decimal" value={amount} placeholder="0" onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))} />}</Field>
      <div className="grid-2">
        <Field label={t('tg_gap_day')}>{(fid) => <input id={fid} className="input" inputMode="numeric" value={day} onChange={(e) => setDay(e.target.value.replace(/\D/g, '').slice(0, 2))} />}</Field>
        <Field label={t('tg_gap_start')}>{(fid) => <Select id={fid} value={start} onChange={setStart} options={months} />}</Field>
      </div>
      <Field label={t('tg_gap_order')} hint={t('tg_gap_order_hint')}>
        {() => (
          <ol className="gap-edit">
            {order.map((id, i) => (
              <li key={id}>
                <span className="gap-turn">{i + 1}</span>
                <span className="row-main">{nameOf(id)}</span>
                <Button small kind="ghost" icon="arrow-up" label="↑" onClick={() => move(i, -1)} />
                <Button small kind="ghost" icon="arrow-down" label="↓" onClick={() => move(i, 1)} />
                <Button small kind="ghost" icon="close" label={t('delete')} onClick={() => toggle(id)} />
              </li>
            ))}
          </ol>
        )}
      </Field>
      {all.some((m) => !order.includes(m.id)) && (
        <div className="chips">
          {all
            .filter((m) => !order.includes(m.id))
            .map((m) => (
              <button key={m.id} type="button" className="chip" onClick={() => toggle(m.id)}>
                <Icon name="plus" size={14} /> {m.name}
              </button>
            ))}
        </div>
      )}
      <MainAction text={t('tg_gap_create')} onClick={save} busy={busy} disabled={!name.trim() || !amountMinor || order.length < 2 || !(Number(day) >= 1 && Number(day) <= 28)} />
    </div>
  );
}

// ───────────────────────────── Trips ─────────────────────────────

export function EventNew({ circleId }: { circleId: number }) {
  const { t } = useApp();
  const { busy, run } = useSave();
  const [name, setName] = useState('');
  const [from, setFrom] = useState(todayKey());
  const [to, setTo] = useState('');
  const save = () => run(() => post(`/circles/${circleId}/events`, { name: name.trim(), startsOn: from, endsOn: to || null }), t('tg_trip_created', { name: name.trim() }));
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('tg_trip_new')}</h1>
      <p className="muted small">{t('tg_trips_explain')}</p>
      <Field label={t('name')}>{(fid) => <TextInput id={fid} value={name} onChange={setName} maxLength={40} placeholder={t('tg_trip_name_ph')} />}</Field>
      <div className="grid-2">
        <Field label={t('tg_from')}>{(fid) => <input id={fid} type="date" className="input" value={from} onChange={(e) => setFrom(e.target.value)} />}</Field>
        <Field label={`${t('tg_to')} (${t('optional')})`}>{(fid) => <input id={fid} type="date" className="input" value={to} min={from} onChange={(e) => setTo(e.target.value)} />}</Field>
      </div>
      <MainAction text={t('tg_trip_create')} onClick={save} busy={busy} disabled={!name.trim()} />
    </div>
  );
}

type EventSum = { event: { id: number; name: string; startsOn: string; endsOn: string | null; closedAt: string | null }; totalMinor: number; perMember: { memberId: number; shareMinor: number }[]; suggested: { from: number; to: number; amountMinor: number }[]; expenses: { id: number; note: string; amountMinor: number; paidBy: number }[] };

export function EventView({ circleId, eventId }: { circleId: number; eventId: number }) {
  const { t, lang, push, fail, toast, bump } = useApp();
  const money = useMoney();
  const g = useGroup(circleId);
  const [s, setS] = useState<EventSum | null>(null);
  const [busy, setBusy] = useState(false);
  const load = () =>
    get<{ summary: EventSum }>(`/circles/${circleId}/events/${eventId}`)
      .then((r) => setS(r.summary))
      .catch(fail);
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [circleId, eventId]);
  if (!s || !g) return <Spinner />;
  const nameOf = (id: number) => g.members.find((m) => m.id === id)?.name ?? '';
  const cur = g.circle.currency;
  const close = async (reopen: boolean) => {
    setBusy(true);
    try {
      await post(`/circles/${circleId}/events/${eventId}/close`, { reopen });
      toast(reopen ? t('tg_trip_reopened') : t('tg_trip_closed_toast'));
      bump();
      await load();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page page-form">
      <div className="row-between">
        <h1 className="page-title">{s.event.name}</h1>
        {s.event.closedAt && <Done>{t('tg_closed')}</Done>}
      </div>
      <p className="muted small">
        {dateText(new Date(s.event.startsOn + 'T12:00:00+05:00'), lang)}
        {s.event.endsOn ? ` — ${dateText(new Date(s.event.endsOn + 'T12:00:00+05:00'), lang)}` : ''}
      </p>
      <div className="card stack-sm">
        <span className="muted small">{t('tg_trip_total')}</span>
        <span className="tile-value">{money(s.totalMinor, cur)}</span>
      </div>
      <Section title={t('tg_trip_each')}>
        <div className="list">
          {s.perMember.map((p) => (
            <div key={p.memberId} className="row">
              <span className="row-main">{nameOf(p.memberId)}</span>
              <span className="row-right num">{money(p.shareMinor, cur)}</span>
            </div>
          ))}
        </div>
      </Section>
      <Section title={t('tg_to_settle')}>
        {s.suggested.length ? (
          <div className="list">
            {s.suggested.map((p, i) => (
              <div key={i} className="row">
                <span className="row-main">
                  {nameOf(p.from)} → {nameOf(p.to)}
                </span>
                <span className="row-right num">{money(p.amountMinor, cur)}</span>
              </div>
            ))}
          </div>
        ) : (
          <Done>{t('tg_all_even')}</Done>
        )}
      </Section>
      {!s.event.closedAt && (
        <Button full icon="plus" onClick={() => push('split', { circleId })}>
          {t('tg_add_bill')}
        </Button>
      )}
      <Button full kind={s.event.closedAt ? 'ghost' : 'secondary'} icon={s.event.closedAt ? 'undo' : 'flag'} busy={busy} onClick={() => close(!!s.event.closedAt)}>
        {s.event.closedAt ? t('tg_trip_reopen') : t('tg_trip_close')}
      </Button>
    </div>
  );
}

// ───────────────────────────── Challenges ─────────────────────────────

export function ChallengeNew({ circleId }: { circleId: number }) {
  const { t } = useApp();
  const { busy, run } = useSave();
  const [kind, setKind] = useState<'no_spend' | 'save'>('no_spend');
  const [days, setDays] = useState('7');
  const save = () => {
    const start = new Date();
    const end = new Date(start.getTime() + (Number(days) - 1) * 86400000);
    return run(() => post(`/circles/${circleId}/challenges`, { kind, startsOn: dayKey(start), endsOn: dayKey(end) }), t('tg_ch_created'));
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('tg_ch_new')}</h1>
      <Field label={t('tg_ch_kind')}>{() => <Segmented label={t('tg_ch_kind')} value={kind} onChange={setKind} options={[{ value: 'no_spend', label: t('tg_ch_no_spend') }, { value: 'save', label: t('tg_ch_save') }]} />}</Field>
      <p className="muted small">{t(kind === 'no_spend' ? 'tg_ch_no_spend_hint' : 'tg_ch_save_hint')}</p>
      <Field label={t('tg_ch_length')}>{() => <Segmented label={t('tg_ch_length')} value={days} onChange={setDays} options={['7', '14', '30'].map((d) => ({ value: d, label: t('tg_n_days', { n: d }) }))} />}</Field>
      <p className="muted small">{t('tg_ch_privacy')}</p>
      <MainAction text={t('tg_ch_start')} onClick={save} busy={busy} />
    </div>
  );
}

// ───────────────────────────── A member ─────────────────────────────

export function MemberScreen({ circleId, memberId }: { circleId: number; memberId: number }) {
  const { t, confirm, pop, bump, toast, fail } = useApp();
  const g = useGroup<{ circle: Circle; me: Member; members: Member[]; rights: Rights }>(circleId);
  const invite = useInvite();
  const { busy, run } = useSave();
  const [name, setName] = useState('');
  const [adminOn, setAdminOn] = useState(false);
  const [given, setGiven] = useState<Record<string, boolean>>({});
  const m = g?.members.find((x) => x.id === memberId);
  useEffect(() => {
    if (m) {
      setName(m.name);
      setAdminOn(m.isAdmin);
      setGiven(m.rights ?? {});
    }
  }, [m]);
  if (!g || !m) return <Spinner />;
  const isMe = m.id === g.me.id;
  const family = g.circle.kind === 'family';
  const r = g.rights ?? {};
  const adult = Boolean(r.manage_people);
  const canRename = isMe || (adult && !m.userId);
  const touchable = !isMe && !m.isOwner && (!m.isAdmin || g.me.isOwner); // only the owner changes other admins
  const canAdmin = Boolean(r.add_admins) && touchable && Boolean(m.userId) && (!family || m.role === 'adult');
  const myRights = (RIGHTS[g.circle.kind as Kind] as readonly string[]).filter((x) => r[x]);
  const everyone = memberPermsOf(g.circle); // rights all members already have
  const set = (body: Record<string, unknown>, okText: string) => run(() => patch(`/circles/${circleId}/members/${m.id}`, body), okText, 'stay');
  const remove = async () => {
    const text = isMe ? t('tg_leave_q', { group: g.circle.name }) : t('tg_remove_q', { name: m.name });
    if (!(await confirm({ text, danger: true, confirm: isMe ? t('tg_leave') : t('tg_remove') }))) return;
    try {
      await del(`/circles/${circleId}/members/${m.id}`);
      toast(isMe ? t('tg_left', { group: g.circle.name }) : t('tg_removed', { name: m.name }));
      bump();
      pop();
      if (isMe) pop();
    } catch (err) {
      fail(err);
    }
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{m.name}</h1>
      <div className="chips">
        {m.isOwner && <Done>{t('tg_owner')}</Done>}
        {m.isAdmin && !m.isOwner && <Done>{t('tg_admin')}</Done>}
        {m.userId ? <Done>{t('tg_on_puldon')}</Done> : <span className="badge">{t('tg_just_name')}</span>}
        {family && <span className="badge">{t(m.role === 'child' ? 'tg_child' : 'tg_adult')}</span>}
      </div>
      {canRename && (
        <div className="row-input">
          <TextInput value={name} onChange={setName} maxLength={40} />
          <Button small kind="secondary" busy={busy} disabled={!name.trim() || name.trim() === m.name} onClick={() => set({ name: name.trim() }, t('saved'))}>
            {t('save')}
          </Button>
        </div>
      )}
      {!m.userId && r.invite && (
        <div className="card stack-sm">
          <span className="small">{t('tg_invite_name_text', { name: m.name })}</span>
          <Button icon="send" onClick={() => invite(g.circle, { memberId: m.id, name: m.name })}>
            {t('tg_invite_name')}
          </Button>
        </div>
      )}
      {family && adult && touchable && (
        <Field label={t('tg_role')}>
          {() => <Segmented label={t('tg_role')} value={m.role} onChange={(r) => set({ role: r }, t('saved'))} options={[{ value: 'adult', label: t('tg_adult') }, { value: 'child', label: t('tg_child') }]} />}
        </Field>
      )}
      {canAdmin && (
        <Section title={t('tg_admin_title')}>
          <div className="card stack-sm">
            <Toggle label={t('tg_make_admin')} hint={t('tg_admin_hint')} checked={adminOn} onChange={setAdminOn} />
            {adminOn &&
              myRights.map((x) =>
                everyone[x] ? (
                  <Toggle key={x} label={t(`right_${x}` as never)} hint={t('tg_everyone_has')} checked disabled onChange={() => undefined} />
                ) : (
                  <Toggle key={x} label={t(`right_${x}` as never)} checked={Boolean(given[x])} onChange={(val) => setGiven({ ...given, [x]: val })} />
                ),
              )}
            <Button busy={busy} onClick={() => set(adminOn ? { admin: true, rights: Object.fromEntries(myRights.map((x) => [x, Boolean(given[x])])) } : { admin: false }, adminOn ? t('tg_admin_saved', { name: m.name }) : t('tg_admin_removed', { name: m.name }))}>
              {t('save')}
            </Button>
          </div>
        </Section>
      )}
      {family && isMe && (
        <Section title={t('tg_share_title')}>
          <Segmented
            label={t('tg_share_title')}
            value={m.shareLevel}
            onChange={(lvl) => set({ shareLevel: lvl }, t('tg_share_saved'))}
            options={[
              { value: 'none', label: t('tg_share_none') },
              { value: 'totals', label: t('tg_share_totals') },
              { value: 'full', label: t('tg_share_full') },
            ]}
          />
          <p className="muted small">{t(m.shareLevel === 'full' ? 'tg_share_full_hint' : m.shareLevel === 'totals' ? 'tg_share_totals_hint' : 'tg_share_none_hint')}</p>
        </Section>
      )}
      {g.me.isOwner && !isMe && m.userId && (!family || m.role === 'adult') && (
        <Button kind="secondary" icon="star" onClick={async () => (await confirm({ text: t('tg_make_owner_q', { name: m.name }), confirm: t('tg_make_owner') })) && set({ makeOwner: true }, t('tg_owner_now', { name: m.name }))}>
          {t('tg_make_owner')}
        </Button>
      )}
      {(isMe || (adult && touchable)) && (
        <Button kind="danger" icon={isMe ? 'logout' : 'trash'} onClick={remove}>
          {isMe ? t('tg_leave') : t('tg_remove')}
        </Button>
      )}
      {isMe && g.me.isOwner && (
        <Button
          kind="ghost"
          icon="trash"
          onClick={async () => {
            if (!(await confirm({ text: t('tg_delete_vote_explain'), danger: true, confirm: t('tg_delete_ask_all') }))) return;
            try {
              const r = await post<{ deleted?: boolean }>(`/circles/${circleId}/delete-vote`, { action: 'start' });
              toast(r.deleted ? t('tg_group_deleted') : t('tg_vote_started'));
              bump();
              pop();
              if (r.deleted) pop();
            } catch (err) {
              fail(err);
            }
          }}
        >
          {t('tg_delete_group')}
        </Button>
      )}
    </div>
  );
}

// ───────────────────────────── Group settings (owner, or admins with the right) ─────────────────────────────

export function CircleSettings({ id }: { id: number }) {
  const { t, toast, fail, bump, pop } = useApp();
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);
  const g = useGroup<{ circle: Circle; me: Member; rights: Rights; features: Record<string, boolean> }>(id);
  const { busy, run } = useSave();
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [emoji, setEmoji] = useState<string | null>(null);
  const [feats, setFeats] = useState<Record<string, boolean>>({});
  const [perms, setPerms] = useState<Record<string, boolean>>({});
  useEffect(() => {
    if (!g) return;
    setName(g.circle.name);
    setDesc(g.circle.description ?? '');
    setEmoji(g.circle.emoji);
    setFeats(g.features ?? {});
    const kind = g.circle.kind as Kind;
    const saved = g.circle.memberPerms ?? {};
    // What members can do now = saved choice, else the default (the server returns the same rule).
    setPerms(Object.fromEntries(RIGHTS[kind].filter((r) => !ADMIN_ONLY.includes(r)).map((r) => [r, typeof saved[r] === 'boolean' ? saved[r] : DEFAULTS[kind][r] === true])));
  }, [g]);
  if (!g) return <Spinner />;
  const kind = g.circle.kind as Kind;
  const save = () =>
    run(() => patch(`/circles/${id}`, { name: name.trim(), description: desc.trim() || null, emoji, features: feats, memberPerms: perms }), t('tg_settings_saved'), 'stay');
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('tg_settings')}</h1>
      <Field label={t('name')}>{(fid) => <TextInput id={fid} value={name} onChange={setName} maxLength={40} />}</Field>
      <Field label={`${t('tg_description')} (${t('optional')})`}>
        {(fid) => <textarea id={fid} className="input" rows={2} maxLength={200} value={desc} placeholder={t('tg_description_ph')} onChange={(e) => setDesc(e.target.value)} />}
      </Field>
      <Field label={t('tg_icon')}>
        {() => (
          <div className="emoji-grid" role="radiogroup" aria-label={t('tg_icon')}>
            {GROUP_EMOJIS.map((e) => (
              <button key={e} type="button" role="radio" aria-checked={emoji === e} className={`emoji-btn${emoji === e ? ' is-on' : ''}`} onClick={() => setEmoji(e)}>
                {e}
              </button>
            ))}
          </div>
        )}
      </Field>
      <Section title={t('tg_features')}>
        <div className="card stack-sm">
          <p className="muted small">{t('tg_features_hint')}</p>
          {FEATURES[kind].map((f) => (
            <Toggle key={f} label={t(`feat_${f}` as never)} hint={f === 'islamic' ? t('feat_islamic_hint') : undefined} checked={feats[f] !== false} onChange={(val) => setFeats({ ...feats, [f]: val })} />
          ))}
        </div>
      </Section>
      <Section title={t('tg_member_perms')}>
        <div className="card stack-sm">
          <p className="muted small">{t(kind === 'family' ? 'tg_member_perms_hint_family' : 'tg_member_perms_hint')}</p>
          {RIGHTS[kind]
            .filter((r) => !ADMIN_ONLY.includes(r))
            .map((r) => (
              <Toggle key={r} label={t(`right_${r}` as never)} checked={Boolean(perms[r])} onChange={(val) => setPerms({ ...perms, [r]: val })} />
            ))}
        </div>
        <p className="muted small">{t('tg_admins_hint')}</p>
      </Section>
      {g.me.isOwner && (
        <Section title={t('tg_danger')}>
          <div className="card stack-sm danger-zone">
            <strong>{t('tg_delete_group')}</strong>
            <span className="small">{t(kind === 'family' ? 'tg_delete_explain_family' : 'tg_delete_explain')}</span>
            <span className="small">{t('tg_delete_vote_explain')}</span>
            <Field label={t('tg_delete_type', { name: g.circle.name })}>
              {(fid) => <input id={fid} className="input" value={typed} autoComplete="off" onChange={(e) => setTyped(e.target.value)} />}
            </Field>
            <Button
              kind="danger"
              icon="trash"
              busy={deleting}
              disabled={typed.trim().toLowerCase() !== g.circle.name.trim().toLowerCase()}
              onClick={async () => {
                setDeleting(true);
                try {
                  const r = await post<{ deleted?: boolean }>(`/circles/${id}/delete-vote`, { action: 'start' });
                  bump();
                  if (r.deleted) {
                    toast(t('tg_group_deleted'));
                    pop(); // settings
                    pop(); // the group itself
                  } else {
                    toast(t('tg_vote_started'));
                    pop(); // back to the group: the vote banner shows there
                  }
                } catch (err) {
                  fail(err);
                } finally {
                  setDeleting(false);
                }
              }}
            >
              {t('tg_delete_ask_all')}
            </Button>
          </div>
        </Section>
      )}
      <MainAction text={t('save')} onClick={save} busy={busy} disabled={!name.trim()} />
    </div>
  );
}
