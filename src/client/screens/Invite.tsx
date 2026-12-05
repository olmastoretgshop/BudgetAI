'use client';

import { useEffect, useState } from 'react';
import { get } from '../api';
import { dateText } from '../format';
import { Icon } from '../icons';
import { useApp } from '../store';
import { openTelegramLink } from '../telegram';
import type { Invite, InvitedFriend } from '../types';
import { Button, Done, FriendBadge, Progress, Section, Spinner } from '../ui';
import type { TKey } from '../i18n';
import { REWARD_LEVELS } from '@/lib/rewards';

/*
 * Invite friends and the rewards for it: the link, the people you brought in and how close each one is
 * to counting, and what every level gives — with a button to try what is already unlocked.
 */

type Tier = { level: 1 | 2 | 3; at: number; title: TKey; items: TKey[]; on: boolean; open?: { label: TKey; go: () => void } };

export function InviteScreen() {
  const { t, lang, fail, toast, push, version } = useApp();
  const [inv, setInv] = useState<Invite | null>(null);
  const [friends, setFriends] = useState<InvitedFriend[]>([]);
  useEffect(() => {
    get<{ invite: Invite; friends?: InvitedFriend[] }>('/invite')
      .then((r) => {
        setInv(r.invite);
        setFriends(r.friends ?? []);
      })
      .catch(fail);
  }, [fail, version]);
  if (!inv) return <Spinner />;

  const share = () => {
    const url = `https://t.me/share/url?url=${encodeURIComponent(inv.link)}&text=${encodeURIComponent(t('share_text'))}`;
    openTelegramLink(url);
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inv.link);
      toast(t('invite_copied'));
    } catch {
      toast(inv.link);
    }
  };
  const r = inv.rewards;
  const tiers: Tier[] = [
    { level: 1, at: REWARD_LEVELS[0], title: 'reward_t1', items: ['reward_t1_a', 'reward_t1_b'], on: r.extraAccents, open: { label: 'reward_try_colours', go: () => push('settings') } },
    { level: 2, at: REWARD_LEVELS[1], title: 'reward_t2', items: ['reward_t2_a', 'reward_t2_b', 'reward_t2_c'], on: r.extraIcons, open: { label: 'reward_try_icons', go: () => push('category', { kind: 'expense' }) } },
    { level: 3, at: REWARD_LEVELS[2], title: 'reward_t3', items: ['reward_t3_a', 'reward_t3_b'], on: r.rishton, open: { label: 'reward_try_theme', go: () => push('settings') } },
  ];
  const next = r.next;
  const prevAt = next ? ([0, ...REWARD_LEVELS].filter((x) => x < next.at).pop() ?? 0) : 0;
  const pct = next ? ((r.activeFriends - prevAt) / (next.at - prevAt)) * 100 : 100;
  const waiting = friends.filter((f) => !f.active && !f.expired);
  const toNext = next ? (next.left === 1 ? t('reward_to_next_one') : t('reward_to_next', { n: next.left })) : '';

  return (
    <div className="page page-form">
      <h1 className="page-title">{t('invite_title')}</h1>
      <p className="muted">{t('invite_text')}</p>
      <div className="card stack-sm">
        <code className="invite-link">{inv.link}</code>
        <Progress pct={inv.limit ? (inv.used / inv.limit) * 100 : 100} label={t('invite_left', { left: inv.left, limit: inv.limit })} />
        <span className="muted small">{t('invite_left', { left: inv.left, limit: inv.limit })}</span>
        <div className="grid-2">
          <Button icon="share" onClick={share} disabled={inv.left <= 0}>
            {t('invite_share')}
          </Button>
          <Button kind="secondary" icon="copy" onClick={copy}>
            {t('invite_copy')}
          </Button>
        </div>
      </div>

      {/* ── Where you are ── */}
      <div className="card stack-sm reward-head">
        <div className="row-between">
          <span className="tile-value">{t('active_friends', { n: r.activeFriends })}</span>
          {r.level ? <FriendBadge level={r.level} /> : null}
        </div>
        {r.vip ? (
          <Done>{t('reward_all_open')}</Done>
        ) : next ? (
          <>
            <Progress pct={pct} label={toNext} />
            <span className="small">{toNext}</span>
          </>
        ) : (
          <Done>{t('reward_all_open')}</Done>
        )}
        <span className="muted tiny">{t('rewards_hint')}</span>
      </div>

      {/* ── The people you brought in ── */}
      <Section title={t('invited_title')}>
        {friends.length ? (
          <div className="list">
            {friends.map((f, i) => (
              <div key={i} className="row">
                <span className="row-icon">
                  <Icon name={f.active ? 'check' : 'user'} size={18} />
                </span>
                <span className="row-main">
                  <span className="row-title">{f.name}</span>
                  <span className="row-sub">
                    {f.active
                      ? t('invited_active')
                      : f.expired
                        ? t('invited_expired', { n: f.records, need: f.needed })
                        : t('invited_progress', { n: f.records, need: f.needed, days: f.daysLeft ?? 0 })}
                  </span>
                  {!f.active && !f.expired && (
                    <span className="mini-progress" aria-hidden="true">
                      <span style={{ width: `${(f.records / f.needed) * 100}%` }} />
                    </span>
                  )}
                </span>
                <span className="row-right muted small">{dateText(new Date(f.joinedAt), lang)}</span>
              </div>
            ))}
          </div>
        ) : (
          <p className="muted small">{t('invited_none')}</p>
        )}
        {waiting.length > 0 && <p className="muted tiny">{t('invited_nudge')}</p>}
      </Section>

      {/* ── What each level gives ── */}
      <Section title={t('rewards')}>
        <div className="stack-sm">
          {tiers.map((x) => (
            <div key={x.level} className={`card stack-sm reward-tier${x.on ? ' is-on' : ''}`}>
              <div className="row-between">
                <strong>{t(x.title)}</strong>
                {x.on ? <Done>{t('reward_open')}</Done> : <Icon name="lock" size={16} />}
              </div>
              <FriendBadge level={x.level} />
              <ul className="reward-items">
                {x.items.map((k) => (
                  <li key={k}>
                    <Icon name={x.on ? 'check' : 'lock'} size={14} /> {t(k)}
                  </li>
                ))}
              </ul>
              {x.on && x.open && (
                <Button kind="secondary" small onClick={x.open.go}>
                  {t(x.open.label)}
                </Button>
              )}
            </div>
          ))}
          <div className="card stack-sm reward-tier is-soon">
            <div className="row-between">
              <strong>{t('reward_ai_title')}</strong>
              <span className="chip">{t('reward_soon')}</span>
            </div>
            <span className="muted small">{t('reward_ai_text')}</span>
          </div>
        </div>
      </Section>
    </div>
  );
}
