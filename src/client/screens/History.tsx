'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { get } from '../api';
import { dayHeading } from '../format';
import { Icon } from '../icons';
import { useApp } from '../store';
import type { Operation } from '../types';
import { Button, DisplayNote, Empty, Segmented, Select, Spinner } from '../ui';
import { OperationRow } from './parts';
import { dayKey } from '@/lib/dates';
import { Guide, HelpButton } from './Learn';

type TypeFilter = 'all' | 'expense' | 'income' | 'transfer';

export function History() {
  const { t, lang, version, fail, data } = useApp();
  const [items, setItems] = useState<Operation[] | null>(null);
  const [more, setMore] = useState(false);
  const [q, setQ] = useState('');
  const [type, setType] = useState<TypeFilter>('all');
  const [accountId, setAccountId] = useState(0);
  const [categoryId, setCategoryId] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const reqId = useRef(0);

  const query = useCallback(
    (before?: Operation) => {
      const p = new URLSearchParams();
      if (q.trim()) p.set('q', q.trim());
      if (type !== 'all') p.set('type', type);
      if (accountId) p.set('accountId', String(accountId));
      if (categoryId) p.set('categoryId', String(categoryId));
      if (before) {
        p.set('beforeAt', before.occurredAt);
        p.set('beforeId', String(before.id));
      }
      return `/operations?${p.toString()}`;
    },
    [q, type, accountId, categoryId],
  );

  // Reload when filters change (search waits for typing to pause).
  useEffect(() => {
    const id = ++reqId.current;
    const timer = setTimeout(
      () => {
        get<{ items: Operation[]; more: boolean }>(query())
          .then((r) => {
            if (id !== reqId.current) return;
            setItems(r.items);
            setMore(r.more);
          })
          .catch(fail);
      },
      q ? 350 : 0,
    );
    return () => clearTimeout(timer);
  }, [query, version, fail, q]);

  const loadMore = async () => {
    if (!items?.length) return;
    setLoadingMore(true);
    try {
      const r = await get<{ items: Operation[]; more: boolean }>(query(items[items.length - 1]));
      setItems([...items, ...r.items]);
      setMore(r.more);
    } catch (err) {
      fail(err);
    } finally {
      setLoadingMore(false);
    }
  };

  const groups = useMemo(() => {
    const out: { key: string; ops: Operation[] }[] = [];
    for (const op of items ?? []) {
      const k = dayKey(new Date(op.occurredAt));
      const last = out[out.length - 1];
      if (last?.key === k) last.ops.push(op);
      else out.push({ key: k, ops: [op] });
    }
    return out;
  }, [items]);

  const filtered = Boolean(q || type !== 'all' || accountId || categoryId);

  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{t('history_title')}</h1>
        <button type="button" className={`icon-btn${showFilters || accountId || categoryId ? ' is-active' : ''}`} aria-expanded={showFilters} aria-label={t('filters')} onClick={() => setShowFilters((v) => !v)}>
          <Icon name="tag" size={20} />
        </button>
        <HelpButton screen="history" />
      </header>
      <DisplayNote />
      <Guide screen="history" />

      <div className="search">
        <Icon name="search" size={18} />
        <label className="sr-only" htmlFor="history-search">
          {t('search')}
        </label>
        <input id="history-search" type="search" value={q} placeholder={t('search_ph')} maxLength={60} onChange={(e) => setQ(e.target.value)} />
      </div>

      <Segmented
        label={t('filters')}
        value={type}
        onChange={setType}
        options={[
          { value: 'all', label: t('all') },
          { value: 'expense', label: t('expense') },
          { value: 'income', label: t('income') },
          { value: 'transfer', label: t('transfer') },
        ]}
      />

      {showFilters && (
        <div className="card stack-sm">
          <Select
            value={accountId}
            onChange={setAccountId}
            options={[{ value: 0, label: `${t('account')}: ${t('all')}` }, ...(data?.accounts ?? []).map((a) => ({ value: a.id, label: a.name }))]}
          />
          <Select
            value={categoryId}
            onChange={setCategoryId}
            options={[
              { value: 0, label: `${t('category')}: ${t('all')}` },
              ...(data?.categories ?? []).filter((c) => type === 'all' || c.kind === type).map((c) => ({ value: c.id, label: `${c.name}${c.hidden ? ` (${t('hidden')})` : ''}` })),
            ]}
          />
          {filtered && (
            <Button small kind="ghost" onClick={() => { setQ(''); setType('all'); setAccountId(0); setCategoryId(0); }}>
              {t('clear_filters')}
            </Button>
          )}
        </div>
      )}

      {items === null ? (
        <Spinner />
      ) : items.length === 0 ? (
        <Empty icon={filtered ? 'search' : 'list'} title={filtered ? undefined : t('no_ops_title')} text={filtered ? t('no_results') : t('no_ops_text')} />
      ) : (
        <>
          {groups.map((g) => (
            <section key={g.key} className="day-group">
              <h2 className="day-head">{dayHeading(g.key, lang, t)}</h2>
              <div className="list">
                {g.ops.map((op) => (
                  <OperationRow key={op.id} op={op} />
                ))}
              </div>
            </section>
          ))}
          {more && (
            <Button kind="secondary" full onClick={loadMore} busy={loadingMore}>
              {t('load_more')}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
