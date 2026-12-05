'use client';

import { useEffect, useRef, useState } from 'react';
import { ApiError, get, patch, post } from '../api';
import { dateText } from '../format';
import { Icon } from '../icons';
import type { TKey } from '../i18n';
import { useApp } from '../store';
import { useFeature } from './Features';
import { openTelegramLink, webApp } from '../telegram';
import { Button, Done, Empty, MainAction, Row, Section, Segmented, Spinner } from '../ui';
import { APP_VERSION_CLIENT } from '../version';

/**
 * About Puldon, and feedback to the owner.
 * Feedback carries who sent it and from where (the screen, the app version, the phone's platform) so the owner can help;
 * it lands in the owner's chat with the bot, and the owner's answer comes back in the bot and under "My feedback".
 */

type Kind = 'idea' | 'problem' | 'praise' | 'question';
interface MyFeedback {
  id: number;
  kind: string;
  text: string;
  source: string;
  screen: string | null;
  status: 'new' | 'seen' | 'done';
  reply: string | null;
  repliedAt: string | null;
  hasImage: boolean;
  createdAt: string;
}
interface About {
  version: string;
  commit: string | null;
  bot: string;
  feedback: MyFeedback[];
}

const KINDS: Kind[] = ['idea', 'problem', 'praise', 'question'];
const ICON: Record<string, string> = { idea: '💡', problem: '🐞', praise: '❤️', question: '❓', other: '💬' };

export function AboutScreen() {
  const { t, lang, push, stack, tab, version } = useApp();
  const feat = useFeature();
  const [a, setA] = useState<About | null>(null);
  const { fail } = useApp();
  useEffect(() => {
    get<About>('/about').then(setA).catch(fail);
  }, [fail, version]);
  // Where the person was before opening About: sent with the feedback ("feedback about this screen").
  const from = stack.length >= 2 ? stack[stack.length - 2].name : `tab:${tab}`;
  if (!a) return <Spinner />;
  return (
    <div className="page">
      <section className="about-head">
        <span className="about-logo" aria-hidden="true">
          🏺
        </span>
        <h1 className="page-title">Puldon</h1>
        <p className="muted small">{t('ab_line')}</p>
        <p className="tiny muted">
          {t('ab_version', { version: a.version || APP_VERSION_CLIENT })}
          {a.commit ? ` · ${a.commit}` : ''}
        </p>
      </section>

      <Section title={t('ab_what')}>
        <div className="card stack-xs">
          <p className="small">{t('ab_what_1')}</p>
          <p className="small">{t('ab_what_2')}</p>
        </div>
      </Section>

      <Section title={t('ab_promises')}>
        <div className="card stack-xs">
          <p className="small">🔒 {t('ab_private')}</p>
          <p className="small">🆓 {t('ab_free')}</p>
          <p className="small">📦 {t('ab_yours')}</p>
        </div>
      </Section>

      <Section title={t('ab_feedback')}>
        <div className="card stack-sm">
          <p className="small">{t('ab_feedback_text')}</p>
          <Button icon="send" full onClick={() => push('feedback', { screen: from })}>
            {t('ab_feedback_btn')}
          </Button>
          <span className="muted tiny">{t('ab_feedback_bot', { bot: a.bot })}</span>
        </div>
      </Section>

      {a.feedback.length > 0 && (
        <Section title={t('ab_my_feedback')}>
          <div className="stack-sm">
            {a.feedback.map((f) => (
              <div key={f.id} className="card stack-xs">
                <div className="row-line">
                  <span className="small">
                    {ICON[f.kind] ?? '💬'} {dateText(new Date(f.createdAt), lang)}
                  </span>
                  {f.status === 'done' ? <Done>{t(f.reply ? 'ab_st_answered' : 'ab_st_done')}</Done> : <span className="muted tiny">{t(f.status === 'seen' ? 'ab_st_seen' : 'ab_st_sent')}</span>}
                </div>
                <p className="small fb-text">{f.text}</p>
                {f.reply && (
                  <div className="fb-reply">
                    <span className="tiny muted">{t('ab_reply_from')}</span>
                    <p className="small fb-text">{f.reply}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </Section>
      )}

      <Section title={t('ab_more')}>
        <div className="list">
          <Row icon="sparkle" title={t('ab_news')} onClick={() => push('news')} right="›" />
          {feat('learn') !== 'off' && <Row icon="book" title={t('learn_title')} onClick={() => push('learn')} right="›" />}
          <Row icon="info" title={t('ab_help')} onClick={() => push('help', { screen: 'home' })} right="›" />
          <Row icon="users" title={t('ab_invite')} onClick={() => push('invite')} right="›" />
          {a.bot && <Row icon="send" title={t('ab_bot', { bot: a.bot })} onClick={() => openTelegramLink(`https://t.me/${a.bot}`)} right="›" />}
        </div>
      </Section>

      <p className="muted tiny center">{t('ab_footer')}</p>
    </div>
  );
}

/** Makes a screenshot small enough to send: a JPEG at most 1600 px on its longer side. */
async function shrink(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const scale = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function FeedbackScreen({ screen }: { screen?: string }) {
  const { t, pop, toast, fail, me } = useApp();
  const [kind, setKind] = useState<Kind>('idea');
  const [text, setText] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const wa = webApp();
  const view = false; // the owner edition has no "See as"
  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (!/^image\//.test(f.type)) return toast(t('err_invalid'), { error: true });
    try {
      setImage(await shrink(f));
    } catch {
      toast(t('err_invalid'), { error: true });
    }
  };
  const send = async () => {
    if (text.trim().length < 2 || busy) return;
    setBusy(true);
    try {
      await post('/feedback', { kind, text: text.trim(), screen: screen ?? null, version: APP_VERSION_CLIENT, platform: wa?.platform ?? 'web', tgVersion: wa?.version ?? null, image });
      toast(t('fb_thanks'));
      pop();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'too_many') toast(t('fb_too_many'), { error: true });
      else fail(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('ab_feedback_btn')}</h1>
      <p className="muted small">{t('fb_intro')}</p>
      <Segmented label={t('fb_kind')} value={kind} onChange={setKind} options={KINDS.map((k) => ({ value: k, label: t(`fb_k_${k}` as TKey) }))} />
      <textarea className="input textarea" rows={6} maxLength={1500} value={text} placeholder={t(`fb_ph_${kind}` as TKey)} aria-label={t('fb_kind')} onChange={(e) => setText(e.target.value)} />
      <span className="muted tiny">{text.length}/1500</span>
      <div className="stack-xs">
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => pick(e.target.files?.[0])} />
        {image ? (
          <div className="fb-shot">
            <img src={image} alt={t('fb_screenshot')} />
            <button type="button" className="link small" onClick={() => setImage(null)}>
              {t('delete')}
            </button>
          </div>
        ) : (
          <Button kind="secondary" icon="plus" small onClick={() => fileRef.current?.click()}>
            {t('fb_add_shot')}
          </Button>
        )}
      </div>
      <p className="muted tiny">
        <Icon name="info" size={12} /> {t('fb_sent_with', { screen: screen ? screen.replace(/^tab:/, '') : '—' })}
      </p>
      {view && <p className="muted small">{t('fb_view_only')}</p>}
      <MainAction text={t('fb_send')} onClick={send} busy={busy} disabled={text.trim().length < 2 || view} />
    </div>
  );
}

// ───────────────────────────── Owner panel → Feedback ─────────────────────────────

interface AdminFeedback extends MyFeedback {
  appVersion: string | null;
  platform: string | null;
  tgVersion: string | null;
  lang: string | null;
  user: { id: number; tag: string; name: string; username: string | null } | null;
}

export function FeedbackAdminCard() {
  const { t, lang, fail, toast } = useApp();
  const [filter, setFilter] = useState<'new' | 'all'>('new');
  const [data, setData] = useState<{ newCount: number; items: AdminFeedback[] } | null>(null);
  const [replyFor, setReplyFor] = useState<number | null>(null);
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const load = () =>
    get<{ newCount: number; items: AdminFeedback[] }>(`/owner/feedback?status=${filter}`)
      .then(setData)
      .catch(fail);
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filter]);
  const status = async (id: number, s: 'seen' | 'done' | 'new') => {
    try {
      await patch(`/owner/feedback/${id}`, { status: s });
      await load();
    } catch (err) {
      fail(err);
    }
  };
  const send = async (id: number) => {
    if (!reply.trim() || busy) return;
    setBusy(true);
    try {
      const r = await post<{ sent: boolean; name: string }>(`/owner/feedback/${id}/reply`, { reply: reply.trim() });
      toast(r.sent ? t('fbx_sent', { name: r.name }) : t('fbx_not_sent', { name: r.name }), r.sent ? undefined : { error: true });
      setReply('');
      setReplyFor(null);
      await load();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  if (!data) return <Spinner />;
  return (
    <div className="stack-sm">
      <Segmented label={t('fbx_title')} value={filter} onChange={setFilter} options={[{ value: 'new', label: `${t('fbx_new')} · ${data.newCount}` }, { value: 'all', label: t('all') }]} />
      <p className="muted tiny">{t('fbx_hint')}</p>
      {data.items.length === 0 ? (
        <Empty icon="send" text={t('fbx_empty')} />
      ) : (
        data.items.map((f) => (
          <div key={f.id} className="card stack-xs">
            <div className="row-line">
              <strong className="small">
                {ICON[f.kind] ?? '💬'} {f.user ? `${f.user.name}${f.user.username ? ` (@${f.user.username})` : ''} · ${f.user.tag}` : '—'}
              </strong>
              <span className="muted tiny">{dateText(new Date(f.createdAt), lang)}</span>
            </div>
            <p className="small fb-text">{f.text}</p>
            <span className="muted tiny">
              📍 {[f.source === 'bot' ? t('fbx_from_bot') : `${t('fbx_screen')}: ${!f.screen ? '—' : f.screen.startsWith('tab:') ? `${f.screen.slice(4)} (tab)` : f.screen}`, f.appVersion && `v${f.appVersion}`, f.platform, f.lang, f.hasImage ? `📷 ${t('fbx_photo_in_group')}` : null].filter(Boolean).join(' · ')}
            </span>
            {f.reply && (
              <div className="fb-reply">
                <span className="tiny muted">{t('fbx_your_reply')}</span>
                <p className="small fb-text">{f.reply}</p>
              </div>
            )}
            {replyFor === f.id ? (
              <div className="stack-xs">
                <textarea className="input textarea" rows={3} maxLength={1500} value={reply} placeholder={t('fbx_reply_ph')} aria-label={t('fbx_reply')} onChange={(e) => setReply(e.target.value)} />
                <div className="row-actions">
                  <Button small icon="send" busy={busy} disabled={!reply.trim()} onClick={() => send(f.id)}>
                    {t('fbx_send')}
                  </Button>
                  <Button small kind="ghost" onClick={() => setReplyFor(null)}>
                    {t('cancel')}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="row-actions">
                <Button small kind="secondary" onClick={() => { setReplyFor(f.id); setReply(''); }}>
                  {t('fbx_reply')}
                </Button>
                {f.status === 'new' && (
                  <Button small kind="ghost" onClick={() => status(f.id, 'seen')}>
                    {t('fbx_mark_seen')}
                  </Button>
                )}
                {f.status !== 'done' ? (
                  <Button small kind="ghost" onClick={() => status(f.id, 'done')}>
                    {t('fbx_mark_done')}
                  </Button>
                ) : (
                  <Done>{t('fbx_done')}</Done>
                )}
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
