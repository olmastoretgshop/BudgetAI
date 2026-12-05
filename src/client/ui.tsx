'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { formatMoney, type Currency } from '@/lib/money';
import { makeConverter } from '@/lib/rates';
import { dayKeyText } from './format';
import { patch } from './api';
import type { Me } from './types';
import { Icon } from './icons';
import { claimMainButton, hasMainButton, haptic } from './telegram';
import { useApp } from './store';

/** Small shared building blocks. Real <button>/<input>/<label> everywhere (keyboard and screen readers). */

export function Button({
  children,
  onClick,
  kind = 'primary',
  disabled,
  busy,
  type = 'button',
  full,
  small,
  icon,
  label,
}: {
  children?: ReactNode;
  onClick?: () => void;
  kind?: 'primary' | 'secondary' | 'danger' | 'ghost';
  disabled?: boolean;
  busy?: boolean;
  type?: 'button' | 'submit';
  full?: boolean;
  small?: boolean;
  icon?: string;
  label?: string;
}) {
  return (
    <button
      type={type}
      className={`btn btn-${kind}${full ? ' btn-full' : ''}${small ? ' btn-small' : ''}`}
      onClick={() => {
        haptic.tap();
        onClick?.();
      }}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      aria-label={label}
    >
      {busy ? <span className="spinner" aria-hidden="true" /> : icon ? <Icon name={icon} size={18} /> : null}
      {children}
    </button>
  );
}

export function IconButton({ icon, label, onClick, active }: { icon: string; label: string; onClick: () => void; active?: boolean }) {
  return (
    <button type="button" className={`icon-btn${active ? ' is-active' : ''}`} aria-label={label} title={label} onClick={onClick}>
      <Icon name={icon} size={20} />
    </button>
  );
}

/**
 * The main action of a screen. Inside Telegram it uses Telegram's own bottom button (shared, counted);
 * in a normal browser (local testing) it is drawn in the page.
 */
export function MainAction({ text, onClick, disabled, busy }: { text: string; onClick: () => void; disabled?: boolean; busy?: boolean }) {
  const ref = useRef<ReturnType<typeof claimMainButton> | null>(null);
  const clickRef = useRef(onClick);
  clickRef.current = onClick;
  const telegram = typeof window !== 'undefined' && hasMainButton();
  useEffect(() => {
    if (!telegram) return;
    ref.current = claimMainButton(text, () => clickRef.current());
    return () => {
      ref.current?.release();
      ref.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [telegram]);
  useEffect(() => {
    ref.current?.update({ text, enabled: !disabled && !busy, progress: Boolean(busy) });
  }, [text, disabled, busy]);
  if (telegram) return null;
  return (
    <div className="main-action">
      <Button full onClick={onClick} disabled={disabled} busy={busy}>
        {text}
      </Button>
    </div>
  );
}

export function Segmented<T extends string>({ options, value, onChange, label }: { options: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={o.value === value ? 'is-on' : ''}
          onClick={() => {
            haptic.select();
            onChange(o.value);
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ checked, onChange, label, hint, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; hint?: string; disabled?: boolean }) {
  const id = useId();
  return (
    <div className="row row-toggle">
      <label htmlFor={id} className="row-main">
        <span className="row-title">{label}</span>
        {hint && <span className="row-sub">{hint}</span>}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        className={`switch${checked ? ' is-on' : ''}`}
        onClick={() => {
          haptic.select();
          onChange(!checked);
        }}
      >
        <span />
      </button>
    </div>
  );
}

export function Field({ label, children, hint }: { label: string; children: (id: string) => ReactNode; hint?: string }) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      {children(id)}
      {hint && <p className="field-hint">{hint}</p>}
    </div>
  );
}

export function TextInput({ id, value, onChange, placeholder, maxLength = 120, inputMode, autoFocus }: { id?: string; value: string; onChange: (v: string) => void; placeholder?: string; maxLength?: number; inputMode?: 'text' | 'decimal' | 'numeric' | 'search'; autoFocus?: boolean }) {
  return <input id={id} className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} maxLength={maxLength} inputMode={inputMode} autoFocus={autoFocus} autoComplete="off" />;
}

export function Select<T extends string | number>({ id, value, onChange, options }: { id?: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  return (
    <select id={id} className="input" value={String(value)} onChange={(e) => onChange((typeof value === 'number' ? Number(e.target.value) : e.target.value) as T)}>
      {options.map((o) => (
        <option key={String(o.value)} value={String(o.value)}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

/** Money with the person's "hide amounts" switch respected. */
export function Money({ minor, currency, sign, className, raw }: { minor: number; currency: Currency; sign?: boolean; className?: string; raw?: boolean }) {
  const money = useMoney(raw);
  return <span className={className}>{money(minor, currency, sign)}</span>;
}

/** Converts between currencies with the Central Bank rates the app loaded (null = no rate yet). */
export function useConvert() {
  const { data } = useApp();
  const table = data?.rates?.table;
  return table ? makeConverter(table) : null;
}

/**
 * Formats an amount. With "Show amounts in" set, the amount is shown converted into that currency
 * (Central Bank rate). raw = always as recorded: forms, favourites and the account's own balance.
 */
export function useMoney(raw = false) {
  const { me, lang } = useApp();
  const convert = useConvert();
  const target = raw ? null : (me?.displayCurrency ?? null);
  return (minor: number, currency: Currency, sign?: boolean) => {
    if (me?.hideAmounts) return '•••';
    if (target && target !== currency && convert) {
      const c = convert(minor, currency, target);
      if (c !== null) return formatMoney(c, target, lang, { sign });
    }
    return formatMoney(minor, currency, lang, { sign });
  };
}

/** "Already done" mark: ✓ + text, for things that are on, connected, in use, paid… */
export function Done({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span className={`badge badge-ok${className ? ' ' + className : ''}`}>
      <Icon name="check" size={14} />
      {children}
    </span>
  );
}

/** The line that says amounts are converted, with a way back. Shown on the overview screens. */
export function DisplayNote() {
  const { me, data, t, lang, setMe } = useApp();
  if (!me?.displayCurrency) return null;
  const back = async () => {
    try {
      const r = await patch<{ me: Me }>('/me/settings', { displayCurrency: null });
      setMe(r.me);
    } catch {
      /* stays as it is */
    }
  };
  return (
    <p className="display-note">
      <Icon name="globe" size={14} />
      <span>
        {t('display_note', { c: me.displayCurrency })} · {t(data?.rates?.source === 'global' ? 'rate_global' : data?.rates?.source === 'mine' ? 'rate_mine' : 'rate_cbu')}
        {data?.rates?.day && data.rates.source !== 'mine' ? `, ${dayKeyText(data.rates.day, lang)}` : ''}
      </span>
      <button type="button" className="link" onClick={back}>
        {t('display_back')}
      </button>
    </p>
  );
}

export function Progress({ pct, warn, label }: { pct: number; warn?: boolean; label: string }) {
  const w = Math.max(0, Math.min(100, pct));
  return (
    <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(w)}>
      <div className={`progress-fill${warn ? ' is-warn' : ''}`} style={{ width: `${w}%` }} />
    </div>
  );
}

export function Empty({ icon, title, text, action }: { icon: string; title?: string; text: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Icon name={icon} size={24} />
      </div>
      {title && <p className="empty-title">{title}</p>}
      <p className="empty-text">{text}</p>
      {action}
    </div>
  );
}

export function Spinner() {
  return (
    <div className="center-pad" role="status">
      <span className="spinner spinner-lg" aria-hidden="true" />
    </div>
  );
}

export function Section({ title, action, children }: { title?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="section">
      {(title || action) && (
        <div className="section-head">
          {title && <h2>{title}</h2>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function Row({ icon, iconColor, title, sub, right, onClick, danger }: { icon?: string; iconColor?: string; title: ReactNode; sub?: ReactNode; right?: ReactNode; onClick?: () => void; danger?: boolean }) {
  const inner = (
    <>
      {icon && (
        <span className="row-icon" style={iconColor ? { color: iconColor } : undefined}>
          <Icon name={icon} size={20} />
        </span>
      )}
      <span className="row-main">
        <span className={`row-title${danger ? ' is-danger' : ''}`}>{title}</span>
        {sub && <span className="row-sub">{sub}</span>}
      </span>
      {right !== undefined && <span className="row-right">{right}</span>}
    </>
  );
  return onClick ? (
    <button type="button" className="row row-btn" onClick={onClick}>
      {inner}
    </button>
  ) : (
    <div className="row">{inner}</div>
  );
}

/** A numeric amount field (keyboard with decimals). */
export function AmountField({ id, value, onChange, placeholder }: { id?: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <input
      id={id}
      className="input"
      inputMode="decimal"
      value={value}
      placeholder={placeholder ?? '0'}
      onChange={(e) => onChange(e.target.value.replace(/[^\d.,\s]/g, '').slice(0, 18))}
      autoComplete="off"
    />
  );
}

/** Confirmation text box: the person must type the word. */
export function useConfirmWord(word: string) {
  const [typed, setTyped] = useState('');
  return { typed, setTyped, ok: typed.trim().toUpperCase() === word.toUpperCase() };
}

/** The invite badge next to a name: 1 Döst, 2 Yaqin döst, 3 Oltin döst (golden). Same words in every language — it's a title. */
export function FriendBadge({ level }: { level: number }) {
  if (!level) return null;
  const label = level >= 3 ? 'Oltin döst' : level === 2 ? 'Yaqin döst' : 'Döst';
  return (
    <span className={`friend-badge lv-${Math.min(3, level)}`} title={label}>
      {level >= 3 ? '★' : '◆'} {label}
    </span>
  );
}
