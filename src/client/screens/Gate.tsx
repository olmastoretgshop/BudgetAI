'use client';

import { useEffect, useState } from 'react';
import { patch, post } from '../api';
import { Icon } from '../icons';
import { useApp } from '../store';
import { openTelegramLink } from '../telegram';
import type { Lang } from '../types';
import { BRAND } from '@/lib/brand';
import { CURRENCIES, parseAmountInput, type Currency } from '@/lib/money';
import { AmountField, Button, Done, Field, MainAction, Segmented, TextInput } from '../ui';
import { JoinCircleCard, type InvitePreview } from './Together';

/** Outside Telegram: explain, link to the bot, show whether the server works. */
export function Outside() {
  const { t, lang } = useApp();
  const [health, setHealth] = useState<{ ok: boolean; bot: string; database: string; settings: { ok: number; total: number } } | null>(null);
  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then(setHealth)
      .catch(() => setHealth(null));
  }, []);
  const bot = health?.bot ?? '';
  return (
    <div className="gate">
      <div className="brand-mark" aria-hidden="true">
        <Icon name="wallet" size={28} />
      </div>
      <h1 className="gate-title">{BRAND[lang].appName}</h1>
      <p className="gate-sub">{BRAND[lang].tagline}</p>
      <p className="gate-text">{t('outside_title')}. {t('outside_text')}</p>
      {bot && (
        <a className="btn btn-primary btn-full" href={`https://t.me/${bot}`}>
          {t('outside_open')}
        </a>
      )}
      {health && (
        <p className="gate-foot">
          <span className={`dot ${health.database !== 'error' ? 'is-ok' : 'is-bad'}`} aria-hidden="true" /> {health.settings.ok}/{health.settings.total}
        </p>
      )}
    </div>
  );
}

export function Blocked() {
  const { t } = useApp();
  return (
    <div className="gate">
      <div className="gate-icon">
        <Icon name="lock" size={28} />
      </div>
      <h1 className="gate-title">{t('blocked_title')}</h1>
      <p className="gate-text">{t('blocked_text')}</p>
    </div>
  );
}

/** Not a member yet: ask the owner, or use an invite code. */
export function Join({ startParam, circleInvite, onJoined }: { startParam: string | null; circleInvite?: InvitePreview | null; onJoined: (circleId?: number) => Promise<void> }) {
  const [skipCircle, setSkipCircle] = useState(false);
  const { t, me, refreshMe, fail, toast, lang, setMe } = useApp();
  const [note, setNote] = useState('');
  const [code, setCode] = useState(startParam?.startsWith('inv_') ? startParam.slice(4) : '');
  const [busy, setBusy] = useState(false);
  const [declined, setDeclined] = useState(false);
  const pending = me?.status === 'pending' || me?.pendingRequest;

  const send = async () => {
    setBusy(true);
    try {
      const r = await post<{ result: string }>('/me/join', { note: note.trim() || null });
      if (r.result === 'declined_recently') setDeclined(true);
      await refreshMe();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const useCode = async () => {
    if (!code.trim()) return;
    setBusy(true);
    try {
      const r = await post<{ result: string }>('/me/invite', { code: code.trim() });
      if (r.result === 'ok' || r.result === 'already') await onJoined();
      else toast(t(r.result === 'full' ? 'invite_full' : 'invite_bad'), { error: true });
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const changeLang = async (l: Lang) => {
    try {
      const r = await patch<{ me: typeof me }>('/me/settings', { lang: l });
      if (r.me) setMe(r.me);
    } catch (err) {
      fail(err);
    }
  };

  return (
    <div className="gate gate-top">
      <LangPicker value={lang} onChange={changeLang} />
      <div className="brand-mark" aria-hidden="true">
        <Icon name="wallet" size={28} />
      </div>
      {circleInvite && !skipCircle ? (
        <JoinCircleCard
          invite={circleInvite}
          onDone={(id) => {
            if (id) onJoined(id);
            else setSkipCircle(true);
          }}
        />
      ) : pending ? (
        <>
          <Done>{t('join_sent_badge')}</Done>
          <h1 className="gate-title">{t('join_sent_title')}</h1>
          <p className="gate-text">{t('join_sent_text')}</p>
          <Button
            kind="secondary"
            icon="refresh"
            busy={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await refreshMe();
                toast(t('join_still_waiting'));
              } catch (err) {
                fail(err);
              } finally {
                setBusy(false);
              }
            }}
          >
            {t('join_check')}
          </Button>
        </>
      ) : (
        <>
          <h1 className="gate-title">{t('join_title')}</h1>
          <p className="gate-text">{t('join_text')}</p>
          {declined && <p className="notice is-warn">{t('join_declined_recently')}</p>}
          <div className="card stack">
            <Field label={`${t('join_note_label')} (${t('optional')})`}>
              {(id) => <textarea id={id} className="input" rows={3} maxLength={300} value={note} placeholder={t('join_note_ph')} onChange={(e) => setNote(e.target.value)} />}
            </Field>
            <Button full onClick={send} busy={busy}>
              {t('join_send')}
            </Button>
          </div>
          <div className="card stack">
            <Field label={t('join_have_invite')}>{(id) => <TextInput id={id} value={code} onChange={setCode} placeholder={t('join_invite_ph')} maxLength={40} />}</Field>
            <Button full kind="secondary" onClick={useCode} disabled={!code.trim()} busy={busy}>
              {t('join_invite_use')}
            </Button>
          </div>
          {me?.botUsername && (
            <button type="button" className="link" onClick={() => openTelegramLink(`https://t.me/${me.botUsername}`)}>
              @{me.botUsername}
            </button>
          )}
        </>
      )}
    </div>
  );
}

export function LangPicker({ value, onChange }: { value: Lang; onChange: (l: Lang) => void }) {
  const { t } = useApp();
  return (
    <Segmented
      label={t('language')}
      value={value}
      onChange={onChange}
      options={[
        { value: 'uz', label: 'Özbekça' },
        { value: 'ru', label: 'Русский' },
        { value: 'en', label: 'English' },
      ]}
    />
  );
}

/** First time in: language, two plan questions, main currency. Everything can be skipped. */
export function Onboarding() {
  const { t, me, setMe, fail, lang, data, reloadData } = useApp();
  const [income, setIncome] = useState('');
  const [savings, setSavings] = useState(String(me?.savingsPct ?? 10));
  const [currency, setCurrency] = useState<Currency>(me?.mainCurrency ?? 'UZS');
  const [busy, setBusy] = useState(false);

  const finish = async (skip: boolean) => {
    setBusy(true);
    try {
      const body: Record<string, unknown> = { onboarded: true, mainCurrency: currency };
      if (!skip) {
        const minor = parseAmountInput(income);
        if (minor) body.monthlyIncomeMinor = minor;
        const pct = Number(savings);
        if (Number.isInteger(pct) && pct >= 0 && pct <= 90) body.savingsPct = pct;
      }
      // The first cash account follows the chosen currency while it is still empty.
      const first = data?.accounts[0];
      if (first && first.currency !== currency && first.balanceMinor === first.initialMinor) {
        await patch(`/accounts/${first.id}`, { currency }).catch(() => null);
      }
      const r = await patch<{ me: NonNullable<typeof me> }>('/me/settings', body);
      setMe(r.me);
      await reloadData();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const changeLang = async (l: Lang) => {
    try {
      const r = await patch<{ me: NonNullable<typeof me> }>('/me/settings', { lang: l });
      setMe(r.me);
      await reloadData();
    } catch (err) {
      fail(err);
    }
  };

  return (
    <div className="gate gate-top">
      <LangPicker value={lang} onChange={changeLang} />
      <h1 className="gate-title">{t('ob_welcome_title')}</h1>
      <p className="gate-text">{t('ob_welcome_text')}</p>
      <div className="card stack">
        <Field label={t('ob_income_q')} hint={t('ob_income_hint', { currency })}>
          {(id) => <AmountField id={id} value={income} onChange={setIncome} placeholder="8 500 000" />}
        </Field>
        <Field label={t('ob_savings_q')} hint={t('ob_savings_hint')}>
          {(id) => (
            <div className="input-suffix">
              <input id={id} className="input" inputMode="numeric" value={savings} maxLength={2} onChange={(e) => setSavings(e.target.value.replace(/\D/g, ''))} />
              <span>%</span>
            </div>
          )}
        </Field>
        <Field label={t('ob_currency_q')}>
          {() => <Segmented label={t('ob_currency_q')} value={currency} onChange={setCurrency} options={CURRENCIES.map((c) => ({ value: c, label: c }))} />}
        </Field>
      </div>
      <Button kind="ghost" onClick={() => finish(true)} disabled={busy}>
        {t('skip')}
      </Button>
      <MainAction text={t('ob_start')} onClick={() => finish(false)} busy={busy} />
    </div>
  );
}

