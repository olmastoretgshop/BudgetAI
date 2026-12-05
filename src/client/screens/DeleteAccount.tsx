'use client';

import { useState } from 'react';
import { post, setToken } from '../api';
import { Icon } from '../icons';
import { useApp } from '../store';
import { Button, Field, useConfirmWord } from '../ui';

/** Delete my account: a typed confirmation; the server sends the person their own data files first. */
export function DeleteAccount() {
  const { t, fail } = useApp();
  const word = t('delete_word');
  const { typed, setTyped, ok } = useConfirmWord(word);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const run = async () => {
    setBusy(true);
    try {
      await post('/me/delete', { confirm: true });
      setToken(null);
      setDone(true);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };

  if (done)
    return (
      <div className="gate">
        <div className="gate-icon">
          <Icon name="check" size={28} />
        </div>
        <p className="gate-text">{t('deleted')}</p>
      </div>
    );

  return (
    <div className="page page-form">
      <h1 className="page-title">{t('delete_title')}</h1>
      <p className="notice is-warn">{t('delete_text')}</p>
      <Field label={t('delete_type', { word })}>{(id) => <input id={id} className="input" value={typed} autoComplete="off" autoCapitalize="characters" onChange={(e) => setTyped(e.target.value)} />}</Field>
      <Button kind="danger" full icon="trash" disabled={!ok} busy={busy} onClick={run}>
        {t('delete_account')}
      </Button>
    </div>
  );
}
