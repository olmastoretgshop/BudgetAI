'use client';

import { useEffect, useState } from 'react';
import { del, patch, post } from '../api';
import { useApp } from '../store';
import { AmountField, Button, Empty, Field, MainAction, Row, Segmented, Select, Spinner, TextInput, useMoney } from '../ui';
import { CategoryIcon } from './parts';
import { minorToInput, parseAmountInput } from '@/lib/money';
import type { Template } from '../types';

export function TemplatesScreen() {
  const { t, data, push } = useApp();
  const money = useMoney(true);
  if (!data) return <Spinner />;
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('templates_manage')}</h1>
      {data.templates.length === 0 ? (
        <Empty icon="star" text={t('tpl_empty')} />
      ) : (
        <div className="list">
          {data.templates.map((tpl) => {
            const c = data.categories.find((x) => x.id === tpl.categoryId);
            return (
              <Row
                key={tpl.id}
                title={tpl.name}
                sub={`${t(tpl.type)} · ${data.accounts.find((a) => a.id === tpl.accountId)?.name ?? '—'}`}
                right={
                  <span className="row-right-inline">
                    {c && <CategoryIcon icon={c.icon} color={c.color} size={16} />} {money(tpl.amountMinor, tpl.currency)}
                  </span>
                }
                onClick={() => push('template', { id: tpl.id })}
              />
            );
          })}
        </div>
      )}
      <Button kind="secondary" full icon="plus" onClick={() => push('template')}>
        {t('tpl_new')}
      </Button>
    </div>
  );
}

export function TemplateEdit({ id }: { id?: number }) {
  const { t, data, pop, toast, fail, reloadData, bump } = useApp();
  const existing: Template | undefined = data?.templates.find((x) => x.id === id);
  const [type, setType] = useState<'expense' | 'income'>(existing?.type ?? 'expense');
  const [name, setName] = useState(existing?.name ?? '');
  const [amount, setAmount] = useState(existing ? minorToInput(existing.amountMinor) : '');
  const [accountId, setAccountId] = useState(existing?.accountId ?? data?.accounts.find((a) => !a.archived)?.id ?? 0);
  const [categoryId, setCategoryId] = useState(existing?.categoryId ?? 0);
  const [note, setNote] = useState(existing?.note ?? '');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (id && data && !existing) pop();
  }, [id, data, existing, pop]);
  if (!data) return <Spinner />;
  const cats = data.categories.filter((c) => c.kind === type && (!c.hidden || c.id === categoryId));

  const save = async () => {
    const amountMinor = parseAmountInput(amount);
    if (!name.trim() || !amountMinor || !accountId) return toast(t('err_invalid'), { error: true });
    setBusy(true);
    try {
      const body = { name: name.trim(), type, amountMinor, accountId, categoryId: categoryId || null, note: note.trim() || null };
      if (existing) await patch(`/templates/${existing.id}`, body);
      else await post('/templates', body);
      toast(t('saved'));
      await reloadData();
      bump();
      pop();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    if (!existing) return;
    try {
      await del(`/templates/${existing.id}`);
      toast(t('deleted'));
      await reloadData();
      pop();
    } catch (err) {
      fail(err);
    }
  };

  return (
    <div className="page page-form">
      <h1 className="page-title">{existing ? existing.name : t('tpl_new')}</h1>
      <Segmented label={t('templates')} value={type} onChange={(v) => { setType(v); setCategoryId(0); }} options={[{ value: 'expense', label: t('expense') }, { value: 'income', label: t('income') }]} />
      <Field label={t('template_name')}>{(fid) => <TextInput id={fid} value={name} onChange={setName} maxLength={30} />}</Field>
      <Field label={t('amount')}>{(fid) => <AmountField id={fid} value={amount} onChange={setAmount} />}</Field>
      <Field label={t('account')}>{(fid) => <Select id={fid} value={accountId} onChange={setAccountId} options={data.accounts.filter((a) => !a.archived || a.id === accountId).map((a) => ({ value: a.id, label: `${a.name} · ${a.currency}` }))} />}</Field>
      <Field label={t('category')}>{(fid) => <Select id={fid} value={categoryId} onChange={setCategoryId} options={[{ value: 0, label: t('no_category') }, ...cats.map((c) => ({ value: c.id, label: c.name }))]} />}</Field>
      <Field label={`${t('note')} (${t('optional')})`}>{(fid) => <TextInput id={fid} value={note} onChange={setNote} maxLength={200} />}</Field>
      {existing && (
        <Button kind="danger" full icon="trash" onClick={remove}>
          {t('delete')}
        </Button>
      )}
      <MainAction text={t('save')} onClick={save} busy={busy} />
    </div>
  );
}
