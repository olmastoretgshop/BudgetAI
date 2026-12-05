'use client';

import { useEffect, useState } from 'react';
import { del, patch, post } from '../api';
import { useApp } from '../store';
import { Button, Field, MainAction, Money, Row, Segmented, Select, Spinner, TextInput, useConvert, useMoney } from '../ui';
import { ACCOUNT_ICON } from './parts';
import { CURRENCIES, minorToInput, type Currency } from '@/lib/money';
import type { Account } from '../types';

export function AccountsScreen() {
  const { t, data, push } = useApp();
  if (!data) return <Spinner />;
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('accounts_manage')}</h1>
      <div className="list">
        {data.accounts.map((a) => (
          <Row
            key={a.id}
            icon={ACCOUNT_ICON[a.kind] ?? 'wallet'}
            title={a.name}
            sub={`${a.currency}${a.archived ? ` · ${t('acc_archived')}` : ''}`}
            right={<Money minor={a.balanceMinor} currency={a.currency} />}
            onClick={() => push('account', { id: a.id })}
          />
        ))}
      </div>
      <Button kind="secondary" full icon="plus" onClick={() => push('account')}>
        {t('acc_new')}
      </Button>
    </div>
  );
}

/** Signed amount input for the starting balance ("-150000" allowed). */
function parseSigned(s: string): number | null {
  const v = s.replace(/[\s ]/g, '').replace(',', '.');
  if (!v) return 0;
  if (!/^-?\d+(\.\d{1,2})?$/.test(v)) return null;
  return Math.round(Number(v) * 100);
}

export function AccountEdit({ id }: { id?: number }) {
  const { t, data, me, pop, toast, fail, reloadData, bump, confirm } = useApp();
  const existing: Account | undefined = data?.accounts.find((a) => a.id === id);
  const [name, setName] = useState(existing?.name ?? '');
  const [kind, setKind] = useState<Account['kind']>(existing?.kind ?? 'card');
  const [currency, setCurrency] = useState<Currency>(existing?.currency ?? me?.mainCurrency ?? 'UZS');
  const [initial, setInitial] = useState(existing ? (existing.initialMinor < 0 ? '-' : '') + minorToInput(Math.abs(existing.initialMinor)) : '');
  const [busy, setBusy] = useState(false);
  const convert = useConvert();
  const raw = useMoney(true);
  const others = existing && convert
    ? CURRENCIES.filter((c) => c !== existing.currency)
        .map((c) => ({ c, v: convert(existing.balanceMinor, existing.currency, c) }))
        .filter((x): x is { c: Currency; v: number } => x.v !== null)
    : [];
  useEffect(() => {
    if (id && data && !existing) pop();
  }, [id, data, existing, pop]);

  const save = async () => {
    const initialMinor = parseSigned(initial);
    if (!name.trim() || initialMinor === null) return toast(t('err_invalid'), { error: true });
    setBusy(true);
    try {
      const body = { name: name.trim(), kind, currency, initialMinor };
      if (existing) await patch(`/accounts/${existing.id}`, body);
      else await post('/accounts', body);
      await reloadData();
      bump();
      toast(t('saved'));
      pop();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const archive = async (archived: boolean) => {
    if (!existing) return;
    try {
      await patch(`/accounts/${existing.id}`, { archived });
      toast(t(archived ? 'acc_hidden_done' : 'acc_shown_done', { name: existing.name }));
      await reloadData();
      bump();
      pop();
    } catch (err) {
      fail(err);
    }
  };
  const remove = async () => {
    if (!existing || !(await confirm({ text: `${t('delete')} «${existing.name}»?`, danger: true, confirm: t('delete') }))) return;
    try {
      const r = await del<{ archived?: boolean }>(`/accounts/${existing.id}`);
      toast(r.archived ? t('acc_archived_note') : t('deleted'));
      await reloadData();
      bump();
      pop();
    } catch (err) {
      fail(err);
    }
  };

  return (
    <div className="page page-form">
      <h1 className="page-title">{existing ? t('acc_edit') : t('acc_new')}</h1>
      {existing && (
        <>
          <p className="hero-amount">
            <Money minor={existing.balanceMinor} currency={existing.currency} raw />
          </p>
          {others.length > 0 && (
            <div className="conv-list" aria-label={t('in_other_currencies')}>
              {others.map((x) => (
                <span key={x.c} className="conv-chip">
                  ≈ {raw(x.v, x.c)}
                </span>
              ))}
            </div>
          )}
        </>
      )}
      <Field label={t('name')}>{(fid) => <TextInput id={fid} value={name} onChange={setName} maxLength={40} placeholder={t('acc_name_ph')} />}</Field>
      <Field label={t('acc_kind')}>
        {(fid) => (
          <Select
            id={fid}
            value={kind}
            onChange={setKind}
            options={(['cash', 'card', 'bank', 'savings', 'other'] as const).map((k) => ({ value: k, label: t(`kind_${k}` as 'kind_cash') }))}
          />
        )}
      </Field>
      <Field label={t('currency')} hint={existing ? t('acc_currency_locked') : undefined}>
        {() => <Segmented label={t('currency')} value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />}
      </Field>
      <Field label={t('acc_initial')}>
        {(fid) => <input id={fid} className="input" inputMode="text" value={initial} placeholder="0" onChange={(e) => setInitial(e.target.value.replace(/[^\d.,\s-]/g, '').slice(0, 18))} />}
      </Field>
      {existing && (
        <div className="stack-sm">
          <Button kind="secondary" full onClick={() => archive(!existing.archived)}>
            {existing.archived ? t('acc_unarchive') : t('acc_archive')}
          </Button>
          <Button kind="danger" full icon="trash" onClick={remove}>
            {t('delete')}
          </Button>
        </div>
      )}
      <MainAction text={t('save')} onClick={save} busy={busy} />
    </div>
  );
}
