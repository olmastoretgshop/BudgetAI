'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApiError, get, patch, post } from '../api';
import { dateText, timeText } from '../format';
import { Icon } from '../icons';
import { useApp } from '../store';
import { Button, Done, Section, Spinner } from '../ui';
import type { TKey } from '../i18n';
import { OfficialFiguresCard } from './Learn';
import { MoneyFiguresCard } from './Wealth';
import { FeedbackAdminCard } from './About';
import { FeaturesAdminCard } from './Features';

/*
 * The owner's panel (OWNER_TELEGRAM_ID only — the server refuses /owner routes to anyone else; this screen is only a view):
 *  • the bot: is it connected, and a one-tap "Connect bot";
 *  • join requests: approve / decline;
 *  • members: block / unblock, VIP on / off.
 * The owner sees names and record counts — never anyone's money.
 */

type Status = {
  settings: { total: number; ok: number; problems: { name: string; problem: string }[] };
  siteUrl: string | null;
  bot: { username: string | null; webhookUrl: string | null; pending: number; lastError: string | null; ok: boolean; error?: string };
  people: Record<string, number>;
};
type Person = { id: number; telegramId: number; name: string; username: string | null; status: string; vip: boolean; invitedByName: string | null; invited: number; operations: number; lastSeenAt: string | null };
type Req = { id: number; name: string; username: string | null; note: string | null; createdAt: string };

export function OwnerPanel() {
  const { t, lang, fail, toast, me, push } = useApp();
  const [st, setSt] = useState<Status | null>(null);
  const [people, setPeople] = useState<Person[]>([]);
  const [requests, setRequests] = useState<Req[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [open, setOpen] = useState<number | null>(null);

  const when = (iso?: string | null) => (iso ? `${dateText(new Date(iso), lang)} ${timeText(new Date(iso))}` : t('never'));

  const load = useCallback(async () => {
    try {
      const [s, p] = await Promise.all([get<{ status: Status }>('/owner/status'), get<{ people: Person[]; requests: Req[] }>('/owner/people')]);
      setSt(s.status);
      setPeople(p.people);
      setRequests(p.requests);
    } catch (err) {
      fail(err);
    }
  }, [fail]);
  useEffect(() => {
    load();
  }, [load]);

  /** Runs an owner action: a spinner on its button while working, a confirmation when done (false = the action shows its own). */
  const act = async (key: string, fn: () => Promise<unknown>, okText: string | false = t('done')) => {
    if (busy) return;
    setBusy(key);
    try {
      await fn();
      if (okText) toast(okText);
      await load();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'telegram') toast(t('err_telegram', { d: String(err.extra.description ?? '') }), { error: true });
      else fail(err);
    } finally {
      setBusy(null);
    }
  };

  if (!st || !me?.isOwner) return <Spinner />;
  const botConnected = Boolean(st.bot.ok && st.bot.username);
  const count = (s: string) => st.people[s] ?? 0;

  return (
    <div className="page page-form system">
      <h1 className="page-title">{t('owner_panel')}</h1>
      <p className="muted small">{t('owner_intro')}</p>

      {/* ── The bot ── */}
      <Section title={t('sys_bot')}>
        <div className="list">
          <StatusRow label={t('sys_bot_name')} value={st.bot.username ? `@${st.bot.username}` : (st.bot.error ?? '—')} ok={Boolean(st.bot.username)} />
          <StatusRow label={t('sys_site')} value={st.siteUrl ?? '—'} ok={Boolean(st.siteUrl)} />
          <StatusRow label={t('sys_settings')} value={`${st.settings.ok} / ${st.settings.total}`} ok={st.settings.problems.length === 0} />
          {st.settings.problems.map((p) => (
            <StatusRow key={p.name} label={p.name} value={t(`pr_${p.problem}` as TKey)} ok={false} mono />
          ))}
          {st.bot.lastError && <StatusRow label={t('sys_last_error', { e: '' })} value={st.bot.lastError} ok={false} />}
        </div>
        {botConnected && <Done>{t('sys_connect_done')}</Done>}
        <Button
          full={!botConnected}
          small={botConnected}
          kind={botConnected ? 'secondary' : 'primary'}
          icon={botConnected ? 'refresh' : 'send'}
          busy={busy === 'connect'}
          onClick={() =>
            act(
              'connect',
              async () => {
                const r = await post<{ ok: boolean; steps: { ok: boolean }[] }>('/owner/connect-bot');
                toast(r.ok && r.steps.every((s) => s.ok) ? t('sys_connect_done') : t('sys_connect_partly'), { error: !r.ok });
              },
              false,
            )
          }
        >
          {botConnected ? t('sys_reconnect') : t('sys_connect')}
        </Button>
        <p className="muted tiny">{t('owner_connect_hint')}</p>
      </Section>

      {/* ── Join requests ── */}
      <Section title={`${t('sys_requests')}${requests.length ? ` · ${requests.length}` : ''}`}>
        {requests.length === 0 ? (
          <p className="muted small">{t('sys_no_requests')}</p>
        ) : (
          requests.map((r) => (
            <div key={r.id} className="card stack-sm">
              <strong>
                {r.name} {r.username ? <span className="muted">@{r.username}</span> : null}
              </strong>
              {r.note && <span className="small">«{r.note}»</span>}
              <span className="muted tiny">{when(r.createdAt)}</span>
              <div className="grid-2">
                <Button small busy={busy === `a${r.id}`} onClick={() => act(`a${r.id}`, () => post(`/owner/requests/${r.id}`, { approve: true }), t('sys_approved', { name: r.name }))}>
                  {t('sys_approve')}
                </Button>
                <Button small kind="secondary" busy={busy === `d${r.id}`} onClick={() => act(`d${r.id}`, () => post(`/owner/requests/${r.id}`, { approve: false }), t('sys_declined', { name: r.name }))}>
                  {t('sys_decline')}
                </Button>
              </div>
            </div>
          ))
        )}
      </Section>

      {/* ── Members ── */}
      <Section title={`${t('sys_people')} · ${count('active')}`}>
        <p className="muted tiny">{t('owner_people_hint', { blocked: count('blocked'), waiting: count('pending') })}</p>
        <div className="list">
          {people.map((p) => (
            <div key={p.id} className="person">
              <button type="button" className="row row-btn" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)}>
                <span className="row-main">
                  <span className="row-title">
                    {p.name} {p.username ? <span className="muted">@{p.username}</span> : null}
                  </span>
                  <span className="row-sub">
                    {p.vip ? '⭐ VIP · ' : ''}
                    {t(`st_${p.status}` as TKey)} · {t('sys_ops', { n: p.operations })}
                    {p.invitedByName ? ` · ${t('sys_invited_by', { name: p.invitedByName })}` : ''}
                  </span>
                </span>
                <span className={`dot ${p.status === 'active' ? 'is-ok' : p.status === 'blocked' ? 'is-bad' : ''}`} aria-hidden="true" />
                <Icon name="chevron-down" size={18} className={`chev${open === p.id ? ' is-open' : ''}`} />
              </button>
              {open === p.id && (
                <div className="person-actions">
                  <span className="muted tiny">{t('owner_last_seen', { when: when(p.lastSeenAt) })}</span>
                  {p.telegramId === me.telegramId ? (
                    <span className="muted small">{t('owner_you')}</span>
                  ) : (
                    <>
                      {p.vip && <Done>{t('sys_is_vip')}</Done>}
                      <Button small kind={p.vip ? 'secondary' : 'primary'} icon="star" busy={busy === `vip${p.id}`} onClick={() => act(`vip${p.id}`, () => patch(`/owner/people/${p.id}`, { vip: !p.vip }), p.vip ? t('sys_vip_removed', { name: p.name }) : t('sys_vip_given', { name: p.name }))}>
                        {p.vip ? t('sys_vip_off') : t('sys_vip_on')}
                      </Button>
                      <span className="muted tiny">{t('sys_vip_hint')}</span>
                      <Button small kind="secondary" busy={busy === `b${p.id}`} onClick={() => act(`b${p.id}`, () => patch(`/owner/people/${p.id}`, { blocked: p.status !== 'blocked' }), p.status === 'blocked' ? t('sys_unblocked', { name: p.name }) : t('sys_blocked', { name: p.name }))}>
                        {p.status === 'blocked' ? t('sys_unblock') : t('sys_block')}
                      </Button>
                      <Button small kind="secondary" icon="sparkle" onClick={() => push('sys-early', { userId: p.id, name: p.name })}>
                        🧪 {t('fx_person_btn')}
                      </Button>
                    </>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </Section>

      <Section title={`💬 ${t('fbx_title')}`}>
        <FeedbackAdminCard />
      </Section>

      <Section title={`🧪 ${t('fx_title')}`}>
        <FeaturesAdminCard />
      </Section>

      <Section title={`🌙 ${t('off_title')}`}>
        <OfficialFiguresCard />
      </Section>

      <Section title={`📈 ${t('sys_money_figures')}`}>
        <MoneyFiguresCard />
      </Section>
    </div>
  );
}

function StatusRow({ label, value, ok, mono }: { label: string; value: string; ok: boolean; mono?: boolean }) {
  return (
    <div className="row">
      <span className={`dot ${ok ? 'is-ok' : 'is-bad'}`} aria-hidden="true" />
      <span className="row-main">
        <span className={`row-title${mono ? ' mono' : ''}`}>{label}</span>
        {value && <span className={`row-sub${mono ? ' mono' : ''}`}>{value}</span>}
      </span>
    </div>
  );
}
