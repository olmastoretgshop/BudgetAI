'use client';

import { Icon } from '../icons';
import { useApp, useLookups } from '../store';
import type { Operation } from '../types';
import { timeText } from '../format';
import { useMoney } from '../ui';

/** One operation in a list (Home, History). Tapping opens it for editing. */
export function OperationRow({ op, showTime = true }: { op: Operation; showTime?: boolean }) {
  const { t, push } = useApp();
  const { account, category } = useLookups();
  const money = useMoney();
  const cat = category(op.categoryId);
  const acc = account(op.accountId);
  const to = account(op.toAccountId);
  const isTransfer = op.type === 'transfer';
  const title = op.note || (isTransfer ? t('transfer') : (cat?.name ?? t('no_category')));
  const parts = [isTransfer ? `${acc?.name ?? '—'} ${t('transfer_to', { to: to?.name ?? '—' })}` : cat && op.note ? cat.name : null, !isTransfer ? acc?.name : null, showTime ? timeText(new Date(op.occurredAt)) : null].filter(Boolean);
  const amount = money(op.amountMinor, op.currency, op.type === 'income');
  return (
    <button type="button" className="op-row" onClick={() => push('add', { opId: op.id })}>
      <span className="op-icon" style={{ color: isTransfer ? 'var(--muted)' : (cat?.color ?? 'var(--muted)') }}>
        <Icon name={isTransfer ? 'swap' : (cat?.icon ?? 'dots')} size={20} />
      </span>
      <span className="op-main">
        <span className="op-title">{title}</span>
        <span className="op-sub">{parts.join(' · ')}</span>
      </span>
      <span className={`op-amount${op.type === 'income' ? ' is-income' : ''}`}>{op.type === 'expense' ? `−${amount}` : amount}</span>
    </button>
  );
}

export function CategoryIcon({ icon, color, size = 20 }: { icon: string; color: string; size?: number }) {
  return (
    <span className="cat-icon" style={{ color }}>
      <Icon name={icon} size={size} />
    </span>
  );
}

export const ACCOUNT_ICON: Record<string, string> = { cash: 'cash', card: 'card', bank: 'bank', savings: 'piggy', other: 'wallet' };
