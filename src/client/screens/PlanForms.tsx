'use client';

import { useEffect, useState } from 'react';
import { del, get, patch, post } from '../api';
import { useApp } from '../store';
import type { Budget, Debt, Goal, PlanData, Recurring } from '../types';
import { AmountField, Button, Done, Field, MainAction, Progress, Segmented, Select, Spinner, TextInput, Toggle, useMoney } from '../ui';
import { CURRENCIES, minorToInput, parseAmountInput, type Currency } from '@/lib/money';

/** Loads /plan and finds one item for editing (undefined id = new item). */
function usePlanItem<T extends { id: number }>(key: keyof PlanData, id?: number) {
  const { fail, pop } = useApp();
  const [item, setItem] = useState<T | null | undefined>(id ? undefined : null);
  useEffect(() => {
    if (!id) return;
    get<PlanData>('/plan')
      .then((p) => {
        const found = (p[key] as unknown as T[]).find((x) => x.id === id);
        if (!found) pop();
        setItem(found ?? null);
      })
      .catch((err) => {
        fail(err);
        pop();
      });
  }, [id, key, fail, pop]);
  return item;
}

function useSaver() {
  const { pop, bump, toast, fail, t } = useApp();
  const [busy, setBusy] = useState(false);
  const run = async (fn: () => Promise<unknown>, after: 'pop' | 'stay' = 'pop', okText?: string) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
      toast(okText ?? t('saved'));
      bump();
      if (after === 'pop') pop();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  return { busy, run };
}

function DeleteButton({ onDelete }: { onDelete: () => Promise<unknown> }) {
  const { t, confirm, pop, bump, fail } = useApp();
  return (
    <Button
      kind="danger"
      full
      icon="trash"
      onClick={async () => {
        if (!(await confirm({ text: `${t('delete')}?`, danger: true, confirm: t('delete') }))) return;
        try {
          await onDelete();
          bump();
          pop();
        } catch (err) {
          fail(err);
        }
      }}
    >
      {t('delete')}
    </Button>
  );
}

// ───────────────────────────── Budget ─────────────────────────────

export function BudgetEdit({ id }: { id?: number }) {
  const { t, data, me, toast } = useApp();
  const item = usePlanItem<Budget>('budgets', id);
  const [categoryId, setCategoryId] = useState(0);
  const [amount, setAmount] = useState('');
  const { busy, run } = useSaver();
  const cats = (data?.categories ?? []).filter((c) => c.kind === 'expense' && (!c.hidden || c.id === categoryId));
  useEffect(() => {
    if (item) {
      setCategoryId(item.categoryId);
      setAmount(minorToInput(item.amountMinor));
    } else if (item === null && cats.length && !categoryId) setCategoryId(cats[0].id);
  }, [item, cats, categoryId]);
  if (item === undefined) return <Spinner />;
  const save = () => {
    const amountMinor = parseAmountInput(amount);
    if (!amountMinor) return toast(t('amount_required'), { error: true });
    return run(() => post('/budgets', { categoryId, amountMinor }));
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('budgets')}</h1>
      <Field label={t('category')}>{(fid) => <Select id={fid} value={categoryId} onChange={setCategoryId} options={cats.map((c) => ({ value: c.id, label: c.name }))} />}</Field>
      <Field label={`${t('budget_limit')} (${me?.mainCurrency})`}>{(fid) => <AmountField id={fid} value={amount} onChange={setAmount} />}</Field>
      {item && item.amountMinor > 0 && <Progress pct={item.pct} warn={item.spentMinor > item.amountMinor} label={t('budget_limit')} />}
      {item && <DeleteButton onDelete={() => del(`/budgets/${item.id}`)} />}
      <MainAction text={t('save')} onClick={save} busy={busy} />
    </div>
  );
}

// ───────────────────────────── Regular payment ─────────────────────────────

export function RecurringEdit({ id }: { id?: number }) {
  const { t, data, toast } = useApp();
  const item = usePlanItem<Recurring>('recurring', id);
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [note, setNote] = useState('');
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState(0);
  const [categoryId, setCategoryId] = useState(0);
  const [day, setDay] = useState(String(new Date().getDate()));
  const [mode, setMode] = useState<'auto' | 'confirm'>('confirm');
  const [active, setActive] = useState(true);
  const { busy, run } = useSaver();
  const accounts = (data?.accounts ?? []).filter((a) => !a.archived || a.id === accountId);
  const cats = (data?.categories ?? []).filter((c) => c.kind === type && (!c.hidden || c.id === categoryId));
  useEffect(() => {
    if (item) {
      setType(item.type);
      setNote(item.note);
      setAmount(minorToInput(item.amountMinor));
      setAccountId(item.accountId);
      setCategoryId(item.categoryId ?? 0);
      setDay(String(item.dayOfMonth));
      setMode(item.mode);
      setActive(item.active);
    } else if (item === null && accounts.length && !accountId) setAccountId(accounts[0].id);
  }, [item, accounts, accountId]);
  if (item === undefined) return <Spinner />;
  const save = () => {
    const amountMinor = parseAmountInput(amount);
    const d = Number(day);
    if (!amountMinor) return toast(t('amount_required'), { error: true });
    if (!note.trim() || !Number.isInteger(d) || d < 1 || d > 31) return toast(t('err_invalid'), { error: true });
    const body = { type, note: note.trim(), amountMinor, accountId, categoryId: categoryId || null, dayOfMonth: d, mode, active };
    return run(() => (item ? patch(`/recurring/${item.id}`, body) : post('/recurring', body)));
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('recurring')}</h1>
      <Segmented label={t('recurring')} value={type} onChange={setType} options={[{ value: 'expense', label: t('expense') }, { value: 'income', label: t('income') }]} />
      <Field label={t('name')}>{(fid) => <TextInput id={fid} value={note} onChange={setNote} maxLength={60} placeholder="Internet" />}</Field>
      <Field label={t('amount')}>{(fid) => <AmountField id={fid} value={amount} onChange={setAmount} />}</Field>
      <Field label={t('account')}>{(fid) => <Select id={fid} value={accountId} onChange={setAccountId} options={accounts.map((a) => ({ value: a.id, label: `${a.name} · ${a.currency}` }))} />}</Field>
      <Field label={t('category')}>{(fid) => <Select id={fid} value={categoryId} onChange={setCategoryId} options={[{ value: 0, label: t('no_category') }, ...cats.map((c) => ({ value: c.id, label: c.name }))]} />}</Field>
      <Field label={t('rec_day_label')} hint={t('rec_day_hint')}>
        {(fid) => <input id={fid} className="input" inputMode="numeric" maxLength={2} value={day} onChange={(e) => setDay(e.target.value.replace(/\D/g, ''))} />}
      </Field>
      <Field label={t('rec_mode')}>{() => <Segmented label={t('rec_mode')} value={mode} onChange={setMode} options={[{ value: 'confirm', label: t('rec_confirm') }, { value: 'auto', label: t('rec_auto') }]} />}</Field>
      {item && <Toggle label={t(active ? 'rec_active' : 'rec_paused')} checked={active} onChange={setActive} />}
      {item && <DeleteButton onDelete={() => del(`/recurring/${item.id}`)} />}
      <MainAction text={t('save')} onClick={save} busy={busy} />
    </div>
  );
}

// ───────────────────────────── Goal ─────────────────────────────

export function GoalEdit({ id }: { id?: number }) {
  const { t, me, toast, bump } = useApp();
  const money = useMoney(true);
  const item = usePlanItem<Goal>('goals', id);
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [currency, setCurrency] = useState<Currency>(me?.mainCurrency ?? 'UZS');
  const [deadline, setDeadline] = useState('');
  const [entry, setEntry] = useState('');
  const [current, setCurrent] = useState<Goal | null>(null);
  const { busy, run } = useSaver();
  useEffect(() => {
    if (item) {
      setName(item.name);
      setTarget(minorToInput(item.targetMinor));
      setCurrency(item.currency);
      setDeadline(item.deadline ?? '');
      setCurrent(item);
    }
  }, [item]);
  if (item === undefined) return <Spinner />;
  const save = () => {
    const targetMinor = parseAmountInput(target);
    if (!name.trim() || !targetMinor) return toast(t('err_invalid'), { error: true });
    return run(() => (item ? patch(`/goals/${item.id}`, { name: name.trim(), targetMinor, deadline: deadline || null }) : post('/goals', { name: name.trim(), targetMinor, currency, deadline: deadline || null })));
  };
  const move = async (sign: 1 | -1) => {
    const m = parseAmountInput(entry);
    if (!m || !current) return toast(t('amount_required'), { error: true });
    await run(async () => {
      const r = await post<{ goal: Goal }>(`/goals/${current.id}/entries`, { amountMinor: sign * m });
      setCurrent(r.goal);
      setEntry('');
      bump();
    }, 'stay', t(sign > 0 ? 'goal_put_done' : 'goal_take_done', { amount: money(m, current.currency) }));
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('goals')}</h1>
      {current && (
        <div className="card stack-sm">
          <span className="tile-value">{Math.round(current.pct)}%</span>
          <Progress pct={current.pct} label={current.name} />
          <span className="muted small">{t('goal_saved', { saved: money(current.savedMinor, current.currency), target: money(current.targetMinor, current.currency) })}</span>
          {current.pct >= 100 ? <Done>{t('goal_reached')}</Done> : current.etaMonths ? <span className="muted small">{t('goal_eta', { n: current.etaMonths })}</span> : null}
          <Field label={`${t('amount')} (${current.currency})`}>{(fid) => <AmountField id={fid} value={entry} onChange={setEntry} />}</Field>
          <div className="grid-2">
            <Button kind="secondary" icon="plus" onClick={() => move(1)} busy={busy}>
              {t('goal_put')}
            </Button>
            <Button kind="secondary" icon="minus" onClick={() => move(-1)} busy={busy}>
              {t('goal_take')}
            </Button>
          </div>
        </div>
      )}
      <Field label={t('name')}>{(fid) => <TextInput id={fid} value={name} onChange={setName} maxLength={40} />}</Field>
      <Field label={t('goal_target')}>{(fid) => <AmountField id={fid} value={target} onChange={setTarget} />}</Field>
      {!item && <Field label={t('currency')}>{() => <Segmented label={t('currency')} value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />}</Field>}
      <Field label={`${t('goal_deadline')} (${t('optional')})`}>{(fid) => <input id={fid} type="date" className="input" value={deadline} onChange={(e) => setDeadline(e.target.value)} />}</Field>
      {item && <DeleteButton onDelete={() => del(`/goals/${item.id}`)} />}
      <MainAction text={t('save')} onClick={save} busy={busy} />
    </div>
  );
}

// ───────────────────────────── Debt ─────────────────────────────

export function DebtEdit({ id }: { id?: number }) {
  const { t, me, toast, bump } = useApp();
  const money = useMoney(true);
  const item = usePlanItem<Debt>('debts', id);
  const [direction, setDirection] = useState<'owed_to_me' | 'i_owe'>('owed_to_me');
  const [person, setPerson] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState<Currency>(me?.mainCurrency ?? 'UZS');
  const [due, setDue] = useState('');
  const [note, setNote] = useState('');
  const [remind, setRemind] = useState(true);
  const [interest, setInterest] = useState('');
  const [minPay, setMinPay] = useState('');
  const [pay, setPay] = useState('');
  const [current, setCurrent] = useState<Debt | null>(null);
  const { busy, run } = useSaver();
  useEffect(() => {
    if (item) {
      setDirection(item.direction);
      setPerson(item.person);
      setAmount(minorToInput(item.amountMinor));
      setCurrency(item.currency);
      setDue(item.dueDate ?? '');
      setNote(item.note ?? '');
      setRemind(item.remind);
      setInterest(item.interestBp ? String(item.interestBp / 100) : '');
      setMinPay(item.minPaymentMinor ? minorToInput(item.minPaymentMinor) : '');
      setCurrent(item);
    }
  }, [item]);
  if (item === undefined) return <Spinner />;
  const save = () => {
    const amountMinor = parseAmountInput(amount);
    if (!person.trim() || !amountMinor) return toast(t('err_invalid'), { error: true });
    const rate = interest.trim() ? Number(interest.replace(',', '.')) : null;
    if (rate !== null && (!Number.isFinite(rate) || rate < 0 || rate > 200)) return toast(t('err_invalid'), { error: true });
    const owe = (item?.direction ?? direction) === 'i_owe';
    const body = { person: person.trim(), amountMinor, dueDate: due || null, note: note.trim() || null, remind, ...(owe ? { interestPct: rate, minPaymentMinor: parseAmountInput(minPay) || null } : {}) };
    return run(() => (item ? patch(`/debts/${item.id}`, body) : post('/debts', { ...body, direction, currency })));
  };
  const recordPay = async () => {
    const m = parseAmountInput(pay);
    if (!m || !current) return toast(t('amount_required'), { error: true });
    await run(async () => {
      const r = await post<{ debt: Debt }>(`/debts/${current.id}/pay`, { amountMinor: m });
      setCurrent(r.debt);
      setPay('');
      bump();
    }, 'stay', t('debt_pay_done', { amount: money(m, current.currency) }));
  };
  const toggleSettled = () =>
    run(async () => {
      if (!current) return;
      const r = await patch<{ debt: Debt }>(`/debts/${current.id}`, { settled: !current.settledAt });
      setCurrent({ ...current, ...r.debt });
    }, 'stay', current?.settledAt ? t('debt_reopened') : t('debt_settled_done'));
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('debts')}</h1>
      {current && (
        <div className="card stack-sm">
          {current.settledAt ? <Done>{t('debt_settled')}</Done> : <span className="tile-value">{t('debt_remaining', { amount: money(current.remainingMinor, current.currency) })}</span>}
          <Progress pct={current.settledAt ? 100 : current.amountMinor ? (current.paidMinor / current.amountMinor) * 100 : 0} label={current.person} />
          {!current.settledAt && (
            <>
              <Field label={t('debt_pay')}>{(fid) => <AmountField id={fid} value={pay} onChange={setPay} />}</Field>
              <Button kind="secondary" onClick={recordPay} busy={busy}>
                {t('debt_pay')}
              </Button>
            </>
          )}
          <Button kind="ghost" onClick={toggleSettled} busy={busy}>
            {current.settledAt ? t('debt_reopen') : t('debt_mark_settled')}
          </Button>
        </div>
      )}
      {!item && <Segmented label={t('debts')} value={direction} onChange={setDirection} options={[{ value: 'owed_to_me', label: t('owed_to_me') }, { value: 'i_owe', label: t('i_owe') }]} />}
      <Field label={t('debt_person')}>{(fid) => <TextInput id={fid} value={person} onChange={setPerson} maxLength={40} />}</Field>
      <Field label={t('amount')}>{(fid) => <AmountField id={fid} value={amount} onChange={setAmount} />}</Field>
      {!item && <Field label={t('currency')}>{() => <Segmented label={t('currency')} value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />}</Field>}
      <Field label={`${t('debt_due')} (${t('optional')})`}>{(fid) => <input id={fid} type="date" className="input" value={due} onChange={(e) => setDue(e.target.value)} />}</Field>
      <Field label={`${t('note')} (${t('optional')})`}>{(fid) => <TextInput id={fid} value={note} onChange={setNote} maxLength={120} />}</Field>
      {(item?.direction ?? direction) === 'i_owe' && (
        <>
          <Field label={`${t('dp_interest')} (${t('optional')})`} hint={t('dp_interest_hint')}>
            {(fid) => <input id={fid} className="input" inputMode="decimal" value={interest} placeholder="0" onChange={(e) => setInterest(e.target.value.replace(/[^\d.,]/g, '').slice(0, 6))} />}
          </Field>
          <Field label={`${t('dp_min')} (${t('optional')})`}>{(fid) => <AmountField id={fid} value={minPay} onChange={setMinPay} />}</Field>
        </>
      )}
      <Toggle label={t('remind_me')} checked={remind} onChange={setRemind} />
      {item && <DeleteButton onDelete={() => del(`/debts/${item.id}`)} />}
      <MainAction text={t('save')} onClick={save} busy={busy} />
    </div>
  );
}
