'use client';

import { useEffect, useState } from 'react';
import { api, get, post } from '../api';
import type { TKey } from '../i18n';
import { useApp } from '../store';
import { Button, Empty, Row, Section, Spinner, TextInput, Toggle } from '../ui';
import { FEATURE_KEYS, type FeatureKey, type FeatureState } from '@/lib/features';

/**
 * feature switches in the app.
 * - useFeature(k): 'on' | 'early' | 'off' for the signed-in person (the server decides; the app only hides).
 * - Early access is marked β; people with early access see a card in Settings.
 * - Owner panel → Features: switch a feature off for everyone, give it to chosen people, testers get every switched-off one.
 */

export function useFeature() {
  const { me } = useApp();
  return (k: FeatureKey): FeatureState => (me?.features?.[k] as FeatureState | undefined) ?? 'on';
}

/** A small β after a title when the person has the feature as early access. */
export function EarlyBadge({ k }: { k: FeatureKey }) {
  const { t } = useApp();
  const f = useFeature();
  if (f(k) !== 'early') return null;
  return (
    <span className="early-badge" title={t('fx_early')}>
      β
    </span>
  );
}

/** A thin bar on top of a screen that is early access for this person. */
export function EarlyRibbon({ k }: { k: FeatureKey }) {
  const { t, push } = useApp();
  const f = useFeature();
  if (f(k) !== 'early') return null;
  return (
    <div className="early-ribbon" role="note">
      <span>
        β {t('fx_early')} · {t('fx_ribbon')}
      </span>
      <button type="button" className="link small" onClick={() => push('feedback', { screen: `early:${k}` })}>
        {t('fx_tell_us')}
      </button>
    </div>
  );
}

/** A screen of a feature this person doesn't have: nothing is shown, and it closes. */
export function HiddenScreen() {
  const { pop } = useApp();
  useEffect(() => {
    pop();
  }, [pop]);
  return null;
}

/** Settings: "You have early access to …" (testers and chosen people; not the owner). */
export function EarlyAccessCard() {
  const { t, me, push } = useApp();
  const f = useFeature();
  if (!me || me.isOwner) return null;
  const early = FEATURE_KEYS.filter((k) => f(k) === 'early');
  if (!early.length) return null;
  return (
    <Section title={`🧪 ${t('fx_card_title')}`}>
      <div className="card stack-sm early-card">
        <p className="small">{me.earlyTester ? t('fx_card_tester') : t('fx_card_text')}</p>
        <ul className="early-list">
          {early.map((k) => (
            <li key={k} className="small">
              β {t(`fx_${k}` as TKey)}
            </li>
          ))}
        </ul>
        <Button small icon="send" onClick={() => push('feedback', { screen: 'early' })}>
          {t('fx_tell_us')}
        </Button>
      </div>
    </Section>
  );
}

// ───────────────────────────── Owner panel → Features ─────────────────────────────

type P = { id: number; tag: string; name: string; username: string | null };
interface Overview {
  features: { key: FeatureKey; everyone: boolean; people: P[] }[];
  testers: P[];
}

function useOverview() {
  const { fail } = useApp();
  const [o, setO] = useState<Overview | null>(null);
  useEffect(() => {
    get<Overview>('/owner/features').then(setO).catch(fail);
  }, [fail]);
  return [o, setO] as const;
}

/** The list in System: each feature with "on for everyone" and how many people have it early. */
export function FeaturesAdminCard() {
  const { t, push, toast, fail } = useApp();
  const [o, setO] = useOverview();
  const [busy, setBusy] = useState<string | null>(null);
  if (!o) return <Spinner />;
  const flip = async (k: FeatureKey, on: boolean) => {
    setBusy(k);
    try {
      setO(await api<Overview>('PUT', `/owner/features/${k}`, { everyone: on }));
      toast(on ? t('fx_on_all', { name: t(`fx_${k}` as TKey) }) : t('fx_off_all', { name: t(`fx_${k}` as TKey) }));
    } catch (err) {
      fail(err);
    } finally {
      setBusy(null);
    }
  };
  const off = o.features.filter((x) => !x.everyone).length;
  return (
    <div className="stack-sm">
      <p className="muted tiny">{t('fx_admin_hint')}</p>
      <div className="list">
        <Row icon="users" title={t('fx_testers')} sub={t('fx_testers_sub', { n: o.testers.length })} onClick={() => push('sys-testers')} right="›" />
      </div>
      <p className="muted tiny">{off ? t('fx_n_off', { n: off }) : t('fx_all_on')}</p>
      <div className="list">
        {o.features.map((x) => (
          <div key={x.key} className="row fx-row">
            <span className="row-main">
              <button type="button" className="row-link" onClick={() => push('sys-feature', { key: x.key })}>
                <span className="row-title">{t(`fx_${x.key}` as TKey)} ›</span>
                <span className="row-sub">{x.everyone ? t('fx_everyone') : t('fx_hidden_people', { n: x.people.length, testers: o.testers.length })}</span>
              </button>
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={x.everyone}
              aria-label={`${t(`fx_${x.key}` as TKey)}: ${t('fx_everyone_short')}`}
              disabled={busy === x.key}
              className={`switch${x.everyone ? ' is-on' : ''}`}
              onClick={() => flip(x.key, !x.everyone)}
            >
              <span />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Pick people (active members) to give something to. */
function PeoplePicker({ exclude, onPick, busy }: { exclude: number[]; onPick: (p: P) => void; busy: boolean }) {
  const { t, fail, me } = useApp();
  const [people, setPeople] = useState<(P & { status: string })[] | null>(null);
  const [q, setQ] = useState('');
  useEffect(() => {
    // Everyone active except the owner (who always has everything).
    get<{ people: { id: number; telegramId: number; name: string; username: string | null; status: string }[] }>('/owner/people')
      .then((r) => setPeople(r.people.filter((p) => p.telegramId !== me?.telegramId).map((p) => ({ ...p, tag: `#u${String(p.id).padStart(4, '0')}` }))))
      .catch(fail);
  }, [fail, me?.telegramId]);
  if (!people) return <Spinner />;
  const s = q.trim().toLowerCase();
  const list = people.filter((p) => p.status === 'active' && !exclude.includes(p.id) && (!s || p.name.toLowerCase().includes(s) || (p.username ?? '').toLowerCase().includes(s) || p.tag.includes(s)));
  return (
    <div className="stack-sm">
      <TextInput value={q} onChange={setQ} placeholder={t('fx_search')} maxLength={40} />
      <div className="list">
        {list.slice(0, 30).map((p) => (
          <div key={p.id} className="row">
            <span className="row-main">
              <span className="row-title">{p.name}</span>
              <span className="row-sub">
                {p.username ? `@${p.username} · ` : ''}
                {p.tag}
              </span>
            </span>
            <Button small kind="secondary" icon="plus" busy={busy} onClick={() => onPick(p)}>
              {t('fx_give')}
            </Button>
          </div>
        ))}
        {list.length === 0 && <p className="muted small">{t('fx_no_one')}</p>}
      </div>
    </div>
  );
}

/** One feature: on for everyone or not; who has it early. */
export function FeatureAdminScreen({ k }: { k: FeatureKey }) {
  const { t, toast, fail, push } = useApp();
  const [o, setO] = useOverview();
  const [busy, setBusy] = useState(false);
  if (!o) return <Spinner />;
  const x = o.features.find((f) => f.key === k);
  if (!x) return <Empty icon="info" text={t('err_not_found')} />;
  const call = async (fn: () => Promise<Overview>, ok: string) => {
    setBusy(true);
    try {
      setO(await fn());
      toast(ok);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const name = t(`fx_${k}` as TKey);
  return (
    <div className="page">
      <h1 className="page-title">{name}</h1>
      <p className="muted small">{t(`fx_${k}_d` as TKey)}</p>
      <div className="card stack-sm">
        <Toggle label={t('fx_everyone_long')} hint={x.everyone ? t('fx_everyone_hint_on') : t('fx_everyone_hint_off')} checked={x.everyone} disabled={busy} onChange={(v) => call(() => api<Overview>('PUT', `/owner/features/${k}`, { everyone: v }), v ? t('fx_on_all', { name }) : t('fx_off_all', { name }))} />
      </div>
      <Section title={t('fx_who_has')}>
        <div className="stack-sm">
          <p className="muted tiny">{x.everyone ? t('fx_list_note_on') : t('fx_list_note_off')}</p>
          {x.people.length === 0 ? (
            <p className="muted small">{t('fx_none_given')}</p>
          ) : (
            <div className="list">
              {x.people.map((p) => (
                <div key={p.id} className="row">
                  <span className="row-main">
                    <span className="row-title">{p.name}</span>
                    <span className="row-sub">
                      {p.username ? `@${p.username} · ` : ''}
                      {p.tag}
                    </span>
                  </span>
                  <Button small kind="ghost" busy={busy} onClick={() => call(() => post<Overview>(`/owner/features/${k}/people`, { userId: p.id, on: false }), t('fx_taken', { name: p.name }))}>
                    {t('fx_take')}
                  </Button>
                </div>
              ))}
            </div>
          )}
          <Row icon="users" title={t('fx_testers')} sub={t('fx_testers_have', { n: o.testers.length })} onClick={() => push('sys-testers')} right="›" />
        </div>
      </Section>
      <Section title={t('fx_give_to')}>
        <PeoplePicker exclude={x.people.map((p) => p.id)} busy={busy} onPick={(p) => call(() => post<Overview>(`/owner/features/${k}/people`, { userId: p.id, on: true }), t('fx_given', { name: p.name }))} />
      </Section>
    </div>
  );
}

/** Testers: they get every feature that is switched off for everyone. */
export function TestersScreen() {
  const { t, toast, fail } = useApp();
  const [o, setO] = useOverview();
  const [busy, setBusy] = useState(false);
  if (!o) return <Spinner />;
  const call = async (userId: number, on: boolean, ok: string) => {
    setBusy(true);
    try {
      setO(await post<Overview>('/owner/testers', { userId, on }));
      toast(ok);
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const off = o.features.filter((x) => !x.everyone);
  return (
    <div className="page">
      <h1 className="page-title">{t('fx_testers')}</h1>
      <p className="muted small">{t('fx_testers_intro')}</p>
      <p className="small">{off.length ? t('fx_testers_now', { list: off.map((x) => t(`fx_${x.key}` as TKey)).join(', ') }) : t('fx_testers_nothing')}</p>
      <Section title={t('fx_testers_list', { n: o.testers.length })}>
        {o.testers.length === 0 ? (
          <p className="muted small">{t('fx_no_testers')}</p>
        ) : (
          <div className="list">
            {o.testers.map((p) => (
              <div key={p.id} className="row">
                <span className="row-main">
                  <span className="row-title">{p.name}</span>
                  <span className="row-sub">
                    {p.username ? `@${p.username} · ` : ''}
                    {p.tag}
                  </span>
                </span>
                <Button small kind="ghost" busy={busy} onClick={() => call(p.id, false, t('fx_tester_removed', { name: p.name }))}>
                  {t('fx_take')}
                </Button>
              </div>
            ))}
          </div>
        )}
      </Section>
      <Section title={t('fx_add_tester')}>
        <PeoplePicker exclude={o.testers.map((p) => p.id)} busy={busy} onPick={(p) => call(p.id, true, t('fx_tester_added', { name: p.name }))} />
      </Section>
    </div>
  );
}

/** From a person in Owner panel → People: their early access in one place. */
export function PersonEarlyScreen({ userId, name }: { userId: number; name: string }) {
  const { t, toast, fail } = useApp();
  const [o, setO] = useOverview();
  const [busy, setBusy] = useState(false);
  if (!o) return <Spinner />;
  const tester = o.testers.some((p) => p.id === userId);
  const call = async (fn: () => Promise<Overview>) => {
    setBusy(true);
    try {
      setO(await fn());
      toast(t('saved'));
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page">
      <h1 className="page-title">{name}</h1>
      <p className="muted small">{t('fx_person_intro')}</p>
      <div className="card stack-sm">
        <Toggle label={t('fx_is_tester')} hint={t('fx_is_tester_hint')} checked={tester} disabled={busy} onChange={(v) => call(() => post<Overview>('/owner/testers', { userId, on: v }))} />
      </div>
      <Section title={t('fx_features')}>
        <div className="list">
          {o.features.map((x) => {
            const given = x.people.some((p) => p.id === userId);
            return (
              <Toggle
                key={x.key}
                label={t(`fx_${x.key}` as TKey)}
                hint={tester ? t('fx_via_tester') : x.everyone ? (given ? t('fx_kept_if_off') : t('fx_everyone')) : given ? t('fx_given_short') : t('fx_hidden_for_them')}
                checked={given || tester}
                disabled={busy || tester}
                onChange={(v) => call(() => post<Overview>(`/owner/features/${x.key}/people`, { userId, on: v }))}
              />
            );
          })}
        </div>
      </Section>
    </div>
  );
}
