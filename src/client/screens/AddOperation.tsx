'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { del, get, post, patch } from '../api';
import { fromLocalInput, toLocalInput } from '../format';
import { Icon } from '../icons';
import { useApp } from '../store';
import type { Operation, Template } from '../types';
import { Button, Field, MainAction, Segmented, Spinner, TextInput, Toggle, useMoney } from '../ui';
import { CategoryIcon } from './parts';
import { haptic } from '../telegram';
import { groupDigits, minorToInput, parseAmountInput, type Currency } from '@/lib/money';
import { addDays, startOfDay } from '@/lib/dates';
import type { TKey } from '../i18n';
import { Guide, HelpButton } from './Learn';

type OpType = 'expense' | 'income' | 'transfer';

/** Keypad text → display ("1250000.5" → "1 250 000.5"). */
function showAmount(s: string) {
  if (!s) return '0';
  const [i, d] = s.split('.');
  return groupDigits(Number(i || '0')) + (d !== undefined ? '.' + d : '');
}

export function AddOperation({ opId, type: initialType, categoryKey, amountMinor: presetAmount, note: presetNote }: { opId?: number; type?: OpType; categoryKey?: string; amountMinor?: number; note?: string }) {
  const { t, data, me, pop, toast, fail, bump, reloadData, confirm } = useApp();
  const money = useMoney(true);
  const editing = typeof opId === 'number';
  const [loaded, setLoaded] = useState(!editing);
  const [type, setType] = useState<OpType>(initialType ?? 'expense');
  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState<number | null>(null);
  const [toAccountId, setToAccountId] = useState<number | null>(null);
  const [toAmount, setToAmount] = useState('');
  const [fee, setFee] = useState('');
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [unexpected, setUnexpected] = useState(false);
  const [when, setWhen] = useState<'today' | 'yesterday' | 'custom'>('today');
  const [customAt, setCustomAt] = useState(toLocalInput(new Date().toISOString()));
  const [originalAt, setOriginalAt] = useState<string | null>(null);
  const [smart, setSmart] = useState('');
  const [smartMsg, setSmartMsg] = useState<string | null>(null);
  const [candidates, setCandidates] = useState<number[] | null>(null);
  const [showAllCats, setShowAllCats] = useState(false);
  const [busy, setBusy] = useState(false);
  const [newAccName, setNewAccName] = useState('');
  const [addingAcc, setAddingAcc] = useState(false);
  const inFlight = useRef(false); // a fast double tap must not save twice

  const accounts = useMemo(() => (data?.accounts ?? []).filter((a) => !a.archived || a.id === accountId || a.id === toAccountId), [data, accountId, toAccountId]);
  const categories = useMemo(() => (data?.categories ?? []).filter((c) => c.kind === type && (!c.hidden || c.id === categoryId)), [data, type, categoryId]);
  const account = accounts.find((a) => a.id === accountId);
  const toAccount = accounts.find((a) => a.id === toAccountId);
  const templates: Template[] = (data?.templates ?? []).filter(() => !editing);

  // Defaults: the first account in the main currency.
  useEffect(() => {
    if (!editing && accountId === null && accounts.length) setAccountId((accounts.find((a) => a.currency === me?.mainCurrency) ?? accounts[0]).id);
  }, [accounts, accountId, editing, me?.mainCurrency]);

  // Opened with a preset (e.g. "Give zakat" from the Islamic finance screen): category, amount, note.
  const preset = useRef(false);
  useEffect(() => {
    if (editing || preset.current || !data) return;
    preset.current = true;
    if (categoryKey) {
      const c = data.categories.find((x) => x.key === categoryKey);
      if (c) {
        setType(c.kind);
        setCategoryId(c.id);
      }
    }
    if (presetAmount) setAmount(minorToInput(presetAmount));
    if (presetNote) setNote(presetNote);
  }, [editing, data, categoryKey, presetAmount, presetNote]);

  // Editing: load the operation.
  useEffect(() => {
    if (!editing) return;
    get<{ operation: Operation }>(`/operations/${opId}`)
      .then(({ operation: o }) => {
        setType(o.type);
        setAmount(minorToInput(o.amountMinor));
        setAccountId(o.accountId);
        setToAccountId(o.toAccountId);
        setToAmount(o.toAmountMinor ? minorToInput(o.toAmountMinor) : '');
        setFee(o.feeMinor ? minorToInput(o.feeMinor) : '');
        setCategoryId(o.categoryId);
        setNote(o.note ?? '');
        setUnexpected(Boolean(o.unexpected));
        setWhen('custom');
        setCustomAt(toLocalInput(o.occurredAt));
        setOriginalAt(o.occurredAt);
        setLoaded(true);
      })
      .catch((err) => {
        fail(err);
        pop();
      });
  }, [editing, opId, fail, pop]);

  // Transfer: "To" can never be the same as "From"; with exactly one other account, pick it.
  const toChoices = useMemo(() => accounts.filter((a) => a.id !== accountId && (!a.archived || a.id === toAccountId)), [accounts, accountId, toAccountId]);
  useEffect(() => {
    if (type !== 'transfer') return;
    if (toAccountId !== null && toAccountId === accountId) setToAccountId(null);
    else if (toAccountId === null && toChoices.length === 1) setToAccountId(toChoices[0].id);
  }, [type, accountId, toAccountId, toChoices]);

  // Only one account: create the second one right here, so the amount and note typed so far stay.
  const addToAccount = async () => {
    const name = newAccName.trim();
    if (!name || addingAcc) return;
    setAddingAcc(true);
    try {
      const r = await post<{ account: { id: number } }>('/accounts', { name, kind: 'card', currency: account?.currency ?? me?.mainCurrency ?? 'UZS', initialMinor: 0 });
      await reloadData();
      bump();
      setToAccountId(r.account.id);
      setNewAccName('');
      haptic.success();
    } catch (err) {
      fail(err);
    } finally {
      setAddingAcc(false);
    }
  };

  // Changing the type drops a category of the other type.
  useEffect(() => {
    if (categoryId && !categories.some((c) => c.id === categoryId)) setCategoryId(null);
  }, [type, categories, categoryId]);

  const press = (k: string) => {
    haptic.tap();
    setAmount((a) => {
      if (k === 'back') return a.slice(0, -1);
      if (k === '.') return a.includes('.') ? a : (a || '0') + '.';
      const next = a === '0' && k !== '000' ? k : a + k;
      if (!a && k === '000') return a;
      const [i, d] = next.split('.');
      if (d !== undefined && d.length > 2) return a;
      if (i.length > 13) return a;
      return next;
    });
  };

  const fillFromText = async (pick?: number) => {
    const text = smart.trim();
    if (!text) return setSmartMsg(t('smart_empty'));
    try {
      const r = await post<{ parsed: any; type?: OpType; accountId?: number | null; categoryId?: number | null; currencyMismatch?: boolean }>('/parse', { text });
      const p = r.parsed;
      if (!p.ok) {
        if (p.error === 'ambiguous' && !pick) {
          setCandidates(p.candidates ?? []);
          return setSmartMsg(t('smart_ambiguous'));
        }
        const key = ({ no_amount: 'smart_no_amount', unknown_currency: 'smart_unknown_currency', zero: 'smart_zero', too_large: 'smart_too_large', empty: 'smart_empty' } as Record<string, TKey>)[p.error] ?? 'smart_no_amount';
        if (!pick) return setSmartMsg(t(key, { c: p.unknownCurrency ?? '' }));
      }
      setCandidates(null);
      setSmartMsg(r.currencyMismatch ? t('currency_mismatch', { c: p.currency }) : null);
      if (r.type) setType(r.type);
      setAmount(minorToInput(pick ?? p.amountMinor));
      if (r.accountId) setAccountId(r.accountId);
      if (r.categoryId) setCategoryId(r.categoryId);
      if (p.description) setNote(p.description);
      setWhen(p.dayOffset === -1 ? 'yesterday' : p.dayOffset < -1 ? 'custom' : 'today');
      if (p.dayOffset < -1) setCustomAt(toLocalInput(new Date(addDays(startOfDay(new Date()), p.dayOffset).getTime() + 12 * 3600000).toISOString()));
      haptic.success();
    } catch (err) {
      fail(err);
    }
  };

  const occurredAt = (): string => {
    if (when === 'today') return editing && originalAt && new Date(originalAt) >= startOfDay(new Date()) ? originalAt : new Date().toISOString();
    if (when === 'yesterday') return new Date(addDays(startOfDay(new Date()), -1).getTime() + 12 * 3600000).toISOString();
    return fromLocalInput(customAt) ?? new Date().toISOString();
  };

  const save = async () => {
    if (inFlight.current) return;
    const amountMinor = parseAmountInput(amount);
    if (!amountMinor) return toast(t('amount_required'), { error: true });
    if (!accountId) return toast(t('account_required'), { error: true });
    if (type === 'transfer' && (!toAccountId || toAccountId === accountId)) return toast(t('to_account_required'), { error: true });
    const body: Record<string, unknown> = { type, amountMinor, accountId, note: note.trim() || null, occurredAt: occurredAt() };
    if (type === 'expense' && (unexpected || me?.budgetMethod === 'kakeibo')) body.unexpected = unexpected;
    if (type === 'transfer') {
      body.toAccountId = toAccountId;
      body.categoryId = null;
      const ta = parseAmountInput(toAmount);
      if (toAccount && account && toAccount.currency !== account.currency && ta) body.toAmountMinor = ta;
      const feeText = /^[0.,\s]*$/.test(fee) ? '' : fee.trim(); // "0" = no commission
      const feeMinor = feeText ? parseAmountInput(feeText) : null;
      if (feeText && !feeMinor) return toast(t('err_invalid_amount'), { error: true });
      if (feeMinor || editing) body.feeMinor = feeMinor; // editing with the field emptied removes the commission
    } else body.categoryId = categoryId;
    inFlight.current = true;
    setBusy(true);
    try {
      if (editing) {
        await patch(`/operations/${opId}`, body);
        toast(t('saved'));
      } else {
        const r = await post<{ operation: Operation }>('/operations', body);
        const id = r.operation.id;
        toast(t('saved'), {
          action: {
            label: t('undo'),
            onClick: () => {
              del(`/operations/${id}`)
                .then(() => {
                  bump();
                  reloadData();
                })
                .catch(fail);
            },
          },
        });
      }
      haptic.success();
      await reloadData();
      bump();
      pop();
    } catch (err) {
      fail(err);
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  };

  const remove = async () => {
    const ok = await confirm({ text: t('delete_op_q'), danger: true, confirm: t('delete') });
    if (!ok) return;
    try {
      await del(`/operations/${opId}`);
      toast(t('deleted'), {
        action: {
          label: t('undo'),
          onClick: () => {
            post(`/operations/${opId}/restore`)
              .then(() => {
                bump();
                reloadData();
              })
              .catch(fail);
          },
        },
      });
      await reloadData();
      bump();
      pop();
    } catch (err) {
      fail(err);
    }
  };
  const applyTemplate = async (tpl: Template) => {
    try {
      await post(`/templates/${tpl.id}/use`);
      haptic.success();
      toast(t('tpl_used', { name: tpl.name }));
      await reloadData();
      bump();
      pop();
    } catch (err) {
      fail(err);
    }
  };

  const saveAsTemplate = async () => {
    const amountMinor = parseAmountInput(amount);
    if (!amountMinor || !accountId || type === 'transfer') return toast(t('amount_required'), { error: true });
    try {
      await post('/templates', { name: (note.trim() || categories.find((c) => c.id === categoryId)?.name || t(type)).slice(0, 30), type, amountMinor, accountId, categoryId, note: note.trim() || null });
      await reloadData();
      toast(t('template_saved'));
    } catch (err) {
      fail(err);
    }
  };

  if (!loaded || !data) return <Spinner />;
  const currency: Currency = account?.currency ?? me?.mainCurrency ?? 'UZS';
  const visibleCats = showAllCats ? categories : categories.slice(0, 7);
  const saveText = editing ? t('save_changes') : t(type === 'income' ? 'save_income' : type === 'transfer' ? 'save_transfer' : 'save_expense');
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', currency === 'UZS' ? '000' : '.', '0', 'back'];

  return (
    <div className="page page-form">
      <header className="page-head">
        <h1 className="page-title">{t(editing ? 'edit_title' : 'add_title')}</h1>
        {editing ? <Button small kind="ghost" icon="trash" onClick={remove} label={t('delete')} /> : <HelpButton screen="add" />}
      </header>
      {!editing && <Guide screen="add" />}

      <Segmented
        label={t('add_title')}
        value={type}
        onChange={setType}
        options={[
          { value: 'expense', label: t('expense') },
          { value: 'income', label: t('income') },
          { value: 'transfer', label: t('transfer') },
        ]}
      />

      <div className="amount-display" aria-live="polite">
        <span className="amount-value">{me?.hideAmounts && editing ? '•••' : showAmount(amount)}</span>
        <span className="amount-currency">{currency}</span>
      </div>

      {!editing && (
        <div className="smart">
          <div className="smart-row">
            <label className="sr-only" htmlFor="smart-input">
              {t('smart_ph')}
            </label>
            <input id="smart-input" className="input" value={smart} placeholder={t('smart_ph')} maxLength={300} onChange={(e) => setSmart(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && fillFromText()} />
            <Button small kind="secondary" onClick={() => fillFromText()}>
              {t('smart_apply')}
            </Button>
          </div>
          {smartMsg && <p className="field-hint is-warn">{smartMsg}</p>}
          {candidates && (
            <div className="chips">
              {candidates.map((c) => (
                <button key={c} type="button" className="chip" onClick={() => fillFromText(c)}>
                  {money(c, me?.mainCurrency ?? 'UZS')}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {templates.length > 0 && type !== 'transfer' && (
        <div className="chips" aria-label={t('templates')}>
          {templates.map((tpl) => (
            <button key={tpl.id} type="button" className="chip" onClick={() => applyTemplate(tpl)}>
              <Icon name="star" size={14} /> {tpl.name} · {money(tpl.amountMinor, tpl.currency)}
            </button>
          ))}
        </div>
      )}

      {type !== 'transfer' ? (
        <div className="cat-grid" role="radiogroup" aria-label={t('category')}>
          {visibleCats.map((c) => (
            <button key={c.id} type="button" role="radio" aria-checked={c.id === categoryId} className={`cat-tile${c.id === categoryId ? ' is-on' : ''}`} onClick={() => setCategoryId(c.id === categoryId ? null : c.id)}>
              <CategoryIcon icon={c.icon} color={c.color} />
              <span>{c.name}</span>
            </button>
          ))}
          {categories.length > 7 && (
            <button type="button" className="cat-tile" onClick={() => setShowAllCats((v) => !v)}>
              <CategoryIcon icon={showAllCats ? 'minus' : 'dots'} color="var(--muted)" />
              <span>{t(showAllCats ? 'less_categories' : 'more_categories')}</span>
            </button>
          )}
        </div>
      ) : null}

      <Field label={type === 'transfer' ? t('from_account') : t('account')}>
        {() => (
          <div className="chips">
            {accounts.map((a) => (
              <button key={a.id} type="button" className={`chip${a.id === accountId ? ' is-on' : ''}`} aria-pressed={a.id === accountId} onClick={() => setAccountId(a.id)}>
                {a.name} · {a.currency}
              </button>
            ))}
          </div>
        )}
      </Field>

      {type === 'transfer' && (
        <>
          <Field label={t('to_account')}>
            {(id) =>
              toChoices.length ? (
                <div className="chips">
                  {toChoices.map((a) => (
                    <button key={a.id} type="button" className={`chip${a.id === toAccountId ? ' is-on' : ''}`} aria-pressed={a.id === toAccountId} onClick={() => setToAccountId(a.id)}>
                      {a.name} · {a.currency}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="stack-sm">
                  <p className="field-hint is-warn">{t('transfer_need_account')}</p>
                  <div className="row-input">
                    <input id={id} className="input" value={newAccName} maxLength={40} placeholder={t('acc_name_ph')} onChange={(e) => setNewAccName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addToAccount()} />
                    <Button small kind="secondary" icon="plus" onClick={addToAccount} disabled={!newAccName.trim() || addingAcc}>
                      {t('transfer_add_account')}
                    </Button>
                  </div>
                </div>
              )
            }
          </Field>
          <Field label={`${t('fee_label')}, ${account?.currency ?? currency} (${t('optional')})`} hint={t('fee_hint')}>
            {(id) => <input id={id} className="input" inputMode="decimal" placeholder="0" value={fee} onChange={(e) => setFee(e.target.value.replace(/[^\d.,]/g, ''))} />}
          </Field>
          <p className="field-hint">{t('transfer_hint')}</p>
          {toAccount && account && toAccount.currency !== account.currency && (
            <Field label={`${t('to_amount_label', { c: toAccount.currency })} (${t('optional')})`}>
              {(id) => <input id={id} className="input" inputMode="decimal" value={toAmount} onChange={(e) => setToAmount(e.target.value.replace(/[^\d.,]/g, ''))} />}
            </Field>
          )}
        </>
      )}

      <Field label={t('date')}>
        {(id) => (
          <div className="stack-sm">
            <div className="chips">
              {(['today', 'yesterday', 'custom'] as const).map((w) => (
                <button key={w} type="button" className={`chip${when === w ? ' is-on' : ''}`} aria-pressed={when === w} onClick={() => setWhen(w)}>
                  {w === 'custom' ? <Icon name="calendar" size={14} /> : null} {w === 'custom' ? t('pick_date') : t(w)}
                </button>
              ))}
            </div>
            {when === 'custom' && <input id={id} type="datetime-local" className="input" value={customAt} max={toLocalInput(new Date().toISOString())} onChange={(e) => setCustomAt(e.target.value)} />}
          </div>
        )}
      </Field>

      <Field label={`${t('note')} (${t('optional')})`}>{(id) => <TextInput id={id} value={note} onChange={setNote} maxLength={200} />}</Field>
      {type === 'expense' && (me?.budgetMethod === 'kakeibo' || unexpected) && <Toggle label={t('kk_unexpected_toggle')} hint={t('kk_unexpected_hint')} checked={unexpected} onChange={setUnexpected} />}

      <div className="keypad" role="group" aria-label={t('amount')}>
        {keys.map((k) => (
          <button key={k} type="button" onClick={() => press(k)} aria-label={k === 'back' ? 'backspace' : k}>
            {k === 'back' ? <Icon name="backspace" size={22} /> : k}
          </button>
        ))}
      </div>

      {!editing && type !== 'transfer' && (
        <Button kind="ghost" icon="star" onClick={saveAsTemplate}>
          {t('save_as_template')}
        </Button>
      )}

      <MainAction text={saveText} onClick={save} busy={busy} disabled={!amount || amount === '0'} />
    </div>
  );
}
