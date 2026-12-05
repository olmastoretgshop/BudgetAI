'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ApiError, get, patch } from '../api';
import { dateText, dayKeyText } from '../format';
import { Icon } from '../icons';
import { useApp } from '../store';
import type { Me } from '../types';
import { Button, Done, Spinner } from '../ui';
import { groupDigits, type Currency } from '@/lib/money';

/*
 * Exchange rate: which rates Puldon uses everywhere (totals, analytics, "Show amounts in").
 * A scrolling list of the sources, each showing today's USD / EUR / RUB, so they can be compared.
 * Central Bank is the default. "My rate" fills itself from the person's own exchanges.
 */

type Source = 'cbu' | 'global' | 'mine';
type Table = Partial<Record<Currency, number>>;
type MyRate = { uzsPerUnit: number; at: string; from: 'auto' | 'manual' };
type Rates = { source: Source; cbu: { table: Table; day: string | null }; global: { table: Table; day: string | null; ok: boolean }; mine: Partial<Record<Currency, MyRate>> };

const FOREIGN: Currency[] = ['USD', 'EUR', 'RUB'];

/** 12014.37 → "12 014.37" */
export function rateText(r: number | undefined): string {
  if (!r) return '—';
  const whole = Math.floor(r);
  const cents = Math.round((r - whole) * 100);
  return `${groupDigits(whole)}${cents ? '.' + String(cents).padStart(2, '0') : ''}`;
}

export function RatesScreen() {
  const { t, lang, me, setMe, fail, toast, reloadData, bump } = useApp();
  const [r, setR] = useState<Rates | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [typed, setTyped] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      setR(await get<Rates>('/rates'));
    } catch (err) {
      fail(err);
    }
  }, [fail]);
  useEffect(() => {
    load();
  }, [load]);

  const save = async (key: string, body: Record<string, unknown>, okText: string) => {
    if (busy) return;
    setBusy(key);
    try {
      const res = await patch<{ me: Me }>('/me/settings', body);
      setMe(res.me);
      await Promise.all([load(), reloadData()]);
      bump();
      toast(okText);
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.code === 'rate_unlikely') toast(t('rate_unlikely', { c: String(err.extra.field ?? '') }), { error: true });
      else fail(err);
      return false;
    } finally {
      setBusy(null);
    }
  };

  if (!r || !me) return <Spinner />;
  const name = (s: Source) => t(s === 'cbu' ? 'rate_cbu' : s === 'global' ? 'rate_global' : 'rate_mine');
  const mineTable: Table = Object.fromEntries(FOREIGN.map((c) => [c, r.mine[c]?.uzsPerUnit])) as Table;

  const card = (s: Source, table: Table, sub: string, extra?: ReactNode) => {
    const on = r.source === s;
    return (
      <section key={s} className={`card rate-card${on ? ' is-on' : ''}`} aria-label={name(s)}>
        <div className="row-between">
          <strong>{name(s)}</strong>
          {on ? (
            <Done>{t('rate_in_use')}</Done>
          ) : (
            <Button small kind="secondary" busy={busy === s} onClick={() => save(s, { rateSource: s }, t('rate_now_using', { name: name(s) }))}>
              {t('rate_use')}
            </Button>
          )}
        </div>
        <span className="muted small">{sub}</span>
        <div className="rate-grid">
          {FOREIGN.map((c) => (
            <div key={c} className="rate-cell">
              <span className="muted tiny">1 {c}</span>
              <span className={`num${table[c] ? '' : ' muted'}`}>{table[c] ? rateText(table[c]) : rateText(r.cbu.table[c])}</span>
              <span className="muted tiny">{table[c] ? 'UZS' : t('rate_cb_used')}</span>
            </div>
          ))}
        </div>
        {extra}
      </section>
    );
  };

  const mineLines = FOREIGN.filter((c) => r.mine[c]).map((c) => {
    const m = r.mine[c]!;
    return (
      <li key={c}>
        <Icon name={m.from === 'auto' ? 'repeat' : 'edit'} size={14} />
        <span>
          {c}: {m.from === 'auto' ? t('rate_from_exchange', { date: dateText(new Date(m.at), lang) }) : t('rate_typed', { date: dateText(new Date(m.at), lang) })}
        </span>
      </li>
    );
  });

  const saveTyped = async () => {
    const body: Record<string, number | null> = {};
    for (const c of FOREIGN) {
      const v = (typed[c] ?? '').trim();
      if (v === '' && r.mine[c]?.from === 'manual') body[c] = null;
      else if (v !== '') body[c] = Number(v.replace(/\s/g, '').replace(',', '.'));
    }
    if (!Object.keys(body).length) return setEditing(false);
    if (await save('typed', { myRates: body }, t('saved'))) setEditing(false);
  };

  return (
    <div className="page page-form">
      <h1 className="page-title">{t('rate_title')}</h1>
      <p className="muted">{t('rate_intro')}</p>

      {card('cbu', r.cbu.table, r.cbu.day ? `${t('rate_cbu_sub')} · ${t('rate_as_of', { date: dayKeyText(r.cbu.day, lang) })}` : t('rates_missing'))}
      {card('global', r.global.ok ? r.global.table : {}, r.global.ok && r.global.day ? `${t('rate_global_sub')} · ${t('rate_as_of', { date: dayKeyText(r.global.day, lang) })}` : t('rate_global_down'))}
      {card(
        'mine',
        mineTable,
        t('rate_mine_sub'),
        <div className="stack-sm">
          {mineLines.length > 0 ? <ul className="rate-notes">{mineLines}</ul> : <p className="muted small">{t('rate_mine_empty')}</p>}
          {editing ? (
            <div className="stack-sm">
              {FOREIGN.map((c) => (
                <div key={c} className="row-input">
                  <label className="rate-label" htmlFor={`my-${c}`}>
                    1 {c} =
                  </label>
                  <input
                    id={`my-${c}`}
                    className="input"
                    inputMode="decimal"
                    placeholder={rateText(r.mine[c]?.uzsPerUnit ?? r.cbu.table[c])}
                    value={typed[c] ?? ''}
                    onChange={(e) => setTyped({ ...typed, [c]: e.target.value.replace(/[^\d.,\s]/g, '') })}
                  />
                  <span className="muted small">UZS</span>
                </div>
              ))}
              <div className="grid-2">
                <Button small kind="secondary" onClick={() => setEditing(false)}>
                  {t('cancel')}
                </Button>
                <Button small busy={busy === 'typed'} onClick={saveTyped}>
                  {t('save')}
                </Button>
              </div>
            </div>
          ) : (
            <Button small kind="ghost" icon="edit" onClick={() => setEditing(true)}>
              {t('rate_type_own')}
            </Button>
          )}
        </div>,
      )}
    </div>
  );
}
