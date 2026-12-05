'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError, del, get, patch, post } from '../api';
import { dayHeading, timeText } from '../format';
import { Icon } from '../icons';
import { useApp } from '../store';
import { IconButton, Spinner } from '../ui';
import { dayKey } from '@/lib/dates';

/**
 * Change 20: a group's chat. New messages are fetched every few seconds while the chat is on screen;
 * tap a message to reply, copy, edit (your own, within a day) or delete (your own, or anyone's with the right).
 */

export interface ChatMsg {
  id: number;
  memberId: number;
  name: string;
  text: string | null;
  deleted: boolean;
  edited: boolean;
  mine: boolean;
  source: string;
  createdAt: string;
  reply: { id: number; name: string; text: string | null } | null;
}
interface ChatState {
  messages: ChatMsg[];
  readId: number;
  muted: boolean;
  canSend: boolean;
  canDelete: boolean;
  more: boolean;
}

const POLL_MS = 4000;
const EDIT_MS = 24 * 3600000;

/** Merge a fresh page into what's on screen: newer copies replace older ones (edits, deletions), new ones are added. */
function merge(old: ChatMsg[], fresh: ChatMsg[]) {
  const map = new Map(old.map((m) => [m.id, m]));
  for (const m of fresh) map.set(m.id, m);
  return [...map.values()].sort((a, b) => a.id - b.id);
}

export function ChatTab({ circleId, onSeen }: { circleId: number; onSeen?: () => void }) {
  const { t, lang, fail, toast, confirm, me } = useApp();
  const [st, setSt] = useState<ChatState | null>(null);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMsg | null>(null);
  const [editing, setEditing] = useState<ChatMsg | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [sending, setSending] = useState(false);
  const listRef = useRef<HTMLDivElement | null>(null);
  const readRef = useRef(0);
  const stRef = useRef<ChatState | null>(null);
  // Where "New messages" starts: what was read when the chat was opened (it stays while the chat is open).
  const [openedAt, setOpenedAt] = useState<number | null>(null);
  const view = false; // the owner edition has no "See as"

  const nearBottom = () => {
    const el = listRef.current;
    return !el || el.scrollHeight - el.scrollTop - el.clientHeight < 120;
  };
  const toBottom = () => requestAnimationFrame(() => listRef.current && (listRef.current.scrollTop = listRef.current.scrollHeight));

  const markRead = useCallback(
    async (messages: ChatMsg[]) => {
      const last = messages.at(-1)?.id ?? 0;
      if (view || last <= readRef.current || document.visibilityState !== 'visible') return;
      readRef.current = last;
      try {
        await post(`/circles/${circleId}/chat-read`, { id: last });
        onSeen?.();
      } catch {
        /* next poll tries again */
      }
    },
    [circleId, onSeen, view],
  );

  const load = useCallback(
    async (first = false) => {
      try {
        const r = await get<ChatState>(`/circles/${circleId}/chat`);
        const stick = first || nearBottom();
        const prev = stRef.current;
        const added = !prev || r.messages.some((m) => !prev.messages.some((x) => x.id === m.id));
        const next = prev ? { ...r, messages: merge(prev.messages, r.messages), more: prev.more } : r;
        stRef.current = next;
        setSt(next);
        if (first) {
          readRef.current = r.readId;
          setOpenedAt(r.readId);
        }
        if (first || (added && stick)) toBottom();
        markRead(r.messages);
      } catch (err) {
        if (first) fail(err);
      }
    },
    [circleId, fail, markRead],
  );

  useEffect(() => {
    load(true);
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [load]);

  if (!st) return <Spinner />;

  const earlier = async () => {
    const first = st.messages[0]?.id;
    if (!first) return;
    try {
      const r = await get<ChatState>(`/circles/${circleId}/chat?before=${first}`);
      const next = { ...st, messages: merge(r.messages, st.messages), more: r.more };
      stRef.current = next;
      setSt(next);
    } catch (err) {
      fail(err);
    }
  };

  const send = async () => {
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      if (editing) await patch(`/circles/${circleId}/chat/${editing.id}`, { text: body });
      else await post(`/circles/${circleId}/chat`, { text: body, replyTo: replyTo?.id ?? null });
      setText('');
      setReplyTo(null);
      setEditing(null);
      await load();
      toBottom();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'too_fast') toast(t('chat_too_fast'), { error: true });
      else fail(err);
    } finally {
      setSending(false);
    }
  };

  const remove = async (m: ChatMsg) => {
    if (!(await confirm({ text: t('chat_delete_q'), danger: true, confirm: t('delete') }))) return;
    try {
      await del(`/circles/${circleId}/chat/${m.id}`);
      setSelected(null);
      await load();
    } catch (err) {
      fail(err);
    }
  };

  const copy = async (m: ChatMsg) => {
    try {
      await navigator.clipboard.writeText(m.text ?? '');
      toast(t('ln_copied'));
    } catch {
      /* nothing to do */
    }
    setSelected(null);
  };

  const mute = async () => {
    try {
      const r = await patch<{ muted: boolean }>(`/circles/${circleId}/chat-mute`, { muted: !st.muted });
      const next = { ...st, muted: r.muted };
      stRef.current = next;
      setSt(next);
      toast(r.muted ? t('chat_muted') : t('chat_unmuted'));
    } catch (err) {
      fail(err);
    }
  };

  let lastDay = '';
  const firstUnread = st.messages.find((m) => !m.mine && m.id > (openedAt ?? st.readId) && !m.deleted)?.id;
  return (
    <div className="chat">
      <div className="chat-bar">
        <span className="muted tiny">{t('chat_hint')}</span>
        {!view && <IconButton icon="bell" label={st.muted ? t('chat_unmute') : t('chat_mute')} active={!st.muted} onClick={mute} />}
      </div>
      <div className="chat-list" ref={listRef} role="log" aria-live="polite" aria-label={t('chat_tab')}>
        {st.more && (
          <button type="button" className="link small chat-earlier" onClick={earlier}>
            {t('chat_earlier')}
          </button>
        )}
        {st.messages.length === 0 && <p className="muted small chat-empty">{t('chat_empty')}</p>}
        {st.messages.map((m) => {
          const day = dayKey(new Date(m.createdAt));
          const sep = day !== lastDay;
          lastDay = day;
          const canEdit = m.mine && !m.deleted && Date.now() - Date.parse(m.createdAt) < EDIT_MS;
          const canDel = !m.deleted && (m.mine || st.canDelete);
          return (
            <div key={m.id}>
              {sep && <div className="chat-day">{dayHeading(day, lang, t)}</div>}
              {m.id === firstUnread && <div className="chat-new">{t('chat_new_line')}</div>}
              <div className={`msg${m.mine ? ' is-mine' : ''}${m.deleted ? ' is-deleted' : ''}`}>
                <button type="button" className="msg-bubble" onClick={() => !m.deleted && setSelected(selected === m.id ? null : m.id)} aria-expanded={selected === m.id}>
                  {!m.mine && <span className="msg-name">{m.name}</span>}
                  {m.reply && (
                    <span className="msg-quote">
                      <b>{m.reply.name}</b> {m.reply.text ?? t('chat_deleted')}
                    </span>
                  )}
                  <span className="msg-text">{m.deleted ? t('chat_deleted') : m.text}</span>
                  <span className="msg-meta">
                    {m.edited && !m.deleted ? `${t('chat_edited')} · ` : ''}
                    {timeText(new Date(m.createdAt))}
                  </span>
                </button>
                {selected === m.id && !view && (
                  <div className="msg-actions">
                    {st.canSend && (
                      <button type="button" className="link small" onClick={() => { setReplyTo(m); setEditing(null); setSelected(null); }}>
                        {t('chat_reply')}
                      </button>
                    )}
                    <button type="button" className="link small" onClick={() => copy(m)}>
                      {t('chat_copy')}
                    </button>
                    {canEdit && (
                      <button type="button" className="link small" onClick={() => { setEditing(m); setReplyTo(null); setText(m.text ?? ''); setSelected(null); }}>
                        {t('edit')}
                      </button>
                    )}
                    {canDel && (
                      <button type="button" className="link small is-danger" onClick={() => remove(m)}>
                        {t('delete')}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {view ? null : st.canSend ? (
        <div className="chat-compose">
          {(replyTo || editing) && (
            <div className="chat-replying">
              <span className="small">
                <b>{editing ? t('chat_editing') : t('chat_replying', { name: replyTo!.name })}</b> {(editing ?? replyTo)!.text?.slice(0, 80)}
              </span>
              <button type="button" className="link" aria-label={t('cancel')} onClick={() => { setReplyTo(null); if (editing) setText(''); setEditing(null); }}>
                ×
              </button>
            </div>
          )}
          <div className="chat-input-row">
            <textarea
              className="input chat-input"
              rows={Math.min(4, Math.max(1, text.split('\n').length))}
              maxLength={1000}
              value={text}
              placeholder={t('chat_placeholder')}
              aria-label={t('chat_placeholder')}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) send();
              }}
            />
            <button type="button" className="chat-send" aria-label={t('chat_send')} disabled={!text.trim() || sending} onClick={send}>
              <Icon name="send" size={20} />
            </button>
          </div>
        </div>
      ) : (
        <p className="muted small chat-locked">{t('chat_cant_write')}</p>
      )}
    </div>
  );
}
