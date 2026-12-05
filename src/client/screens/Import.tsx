'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, get, post } from '../api';
import { dateText, timeText } from '../format';
import { Icon } from '../icons';
import { useApp } from '../store';
import { openTelegramLink } from '../telegram';
import { Button, Done, Section, Spinner } from '../ui';

/*
 * Import my data: the person's own Puldon export (.json.gz from "Export my data").
 * Adds what is new, skips what is already here, and every import can be undone.
 * The same works by forwarding the file to the bot.
 */

type Counts = { operations: number; skipped: number; invalid: number; accounts: number; categories: number; budgets: number; recurring: number; goals: number; debts: number; templates: number };
type Imp = { id: number; fileName: string | null; counts: Counts; createdAt: string; undoneAt: string | null };

const MAX_BYTES = 3 * 1024 * 1024; // base64 grows by a third; the server takes 4 MB

function toBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

export function ImportScreen() {
  const { t, lang, me, fail, toast, reloadData, bump, confirm } = useApp();
  const [list, setList] = useState<Imp[] | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [last, setLast] = useState<Imp | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try {
      setList((await get<{ imports: Imp[] }>('/me/imports')).imports);
    } catch (err) {
      fail(err);
    }
  }, [fail]);
  useEffect(() => {
    load();
  }, [load]);

  const pick = async (file: File | undefined) => {
    if (!file || busy) return;
    if (file.size > MAX_BYTES) return toast(t('import_too_big_app'), { error: true });
    setBusy('import');
    try {
      const file64 = toBase64(await file.arrayBuffer());
      const r = await post<{ import: { id: number; counts: Counts } }>('/me/import', { file: file64, name: file.name });
      await Promise.all([reloadData(), load()]);
      bump();
      setLast({ id: r.import.id, fileName: file.name, counts: r.import.counts, createdAt: new Date().toISOString(), undoneAt: null });
      toast(t('import_done_toast', { n: r.import.counts.operations, skipped: r.import.counts.skipped }));
    } catch (err) {
      if (err instanceof ApiError && (err.code === 'import_unreadable' || err.code === 'too_large' || err.code === 'import_too_big')) toast(t(err.code === 'import_unreadable' ? 'import_unreadable' : 'import_too_big_app'), { error: true });
      else fail(err);
    } finally {
      setBusy(null);
      if (input.current) input.current.value = '';
    }
  };

  const undo = async (imp: Imp) => {
    if (busy) return;
    if (!(await confirm({ text: t('import_undo_q', { n: imp.counts.operations }), danger: true, confirm: t('import_undo') }))) return;
    setBusy(`u${imp.id}`);
    try {
      await post(`/me/imports/${imp.id}/undo`);
      await Promise.all([reloadData(), load()]);
      bump();
      if (last?.id === imp.id) setLast({ ...last, undoneAt: new Date().toISOString() });
      toast(t('import_undone_toast'));
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };

  const summary = (c: Counts) => {
    const plan = c.budgets + c.recurring + c.goals + c.debts + c.templates;
    return [
      t('import_ops', { n: c.operations }),
      c.skipped ? t('import_skipped', { n: c.skipped }) : null,
      c.accounts ? t('import_accounts', { n: c.accounts }) : null,
      c.categories ? t('import_categories', { n: c.categories }) : null,
      plan ? t('import_plan', { n: plan }) : null,
    ]
      .filter(Boolean)
      .join(' · ');
  };

  const row = (imp: Imp) => (
    <div key={imp.id} className="row">
      <span className="row-main">
        <span className="row-title">{summary(imp.counts)}</span>
        <span className="row-sub">
          {dateText(new Date(imp.createdAt), lang)} {timeText(new Date(imp.createdAt))}
          {imp.fileName ? ` · ${imp.fileName}` : ''}
        </span>
      </span>
      <span className="row-right">
        {imp.undoneAt ? (
          <span className="muted small">{t('import_was_undone')}</span>
        ) : (
          <Button small kind="secondary" icon="undo" busy={busy === `u${imp.id}`} onClick={() => undo(imp)}>
            {t('undo')}
          </Button>
        )}
      </span>
    </div>
  );

  if (!me) return <Spinner />;
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('import_title')}</h1>
      <p className="muted">{t('import_intro')}</p>

      {last && !last.undoneAt && (
        <div className="card stack-sm">
          <Done>{t('import_done_badge')}</Done>
          <strong>{summary(last.counts)}</strong>
          {last.counts.invalid > 0 && <span className="muted small">{t('import_invalid', { n: last.counts.invalid })}</span>}
        </div>
      )}

      <input ref={input} type="file" accept=".gz,.json,application/gzip,application/json,application/x-gzip" className="sr-only" aria-hidden="true" tabIndex={-1} onChange={(e) => pick(e.target.files?.[0])} />
      <Button full icon="upload" busy={busy === 'import'} onClick={() => input.current?.click()}>
        {t('import_choose')}
      </Button>
      <p className="muted small">{t('import_how')}</p>
      {me.botUsername && (
        <Button kind="secondary" full icon="send" onClick={() => openTelegramLink(`https://t.me/${me.botUsername}`)}>
          {t('import_via_bot', { bot: me.botUsername })}
        </Button>
      )}

      <Section title={t('import_history')}>{list === null ? <Spinner /> : list.length === 0 ? <p className="muted small">{t('import_none')}</p> : <div className="list">{list.map(row)}</div>}</Section>
    </div>
  );
}
