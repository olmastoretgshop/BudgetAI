'use client';

import { useEffect, useState } from 'react';
import { del, patch, post } from '../api';
import { Icon } from '../icons';
import { useApp } from '../store';
import { Button, Field, MainAction, Row, Section, Segmented, Spinner, TextInput } from '../ui';
import { CategoryIcon } from './parts';
import { COLORS, ICONS, REWARD_COLORS, REWARD_ICONS } from '@/lib/categories';

const REWARD_COLOR_SET = new Set<string>(REWARD_COLORS);
import type { Category } from '../types';

export function CategoriesScreen() {
  const { t, data, push } = useApp();
  if (!data) return <Spinner />;
  const group = (kind: 'expense' | 'income') => data.categories.filter((c) => c.kind === kind);
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('categories_manage')}</h1>
      {(['expense', 'income'] as const).map((kind) => (
        <Section
          key={kind}
          title={t(kind === 'expense' ? 'expense_categories' : 'income_categories')}
          action={
            <button type="button" className="link" onClick={() => push('category', { kind })}>
              + {t('add')}
            </button>
          }
        >
          <div className="list">
            {group(kind).map((c) => (
              <Row
                key={c.id}
                title={c.name}
                sub={c.hidden ? t('hidden') : undefined}
                right={<CategoryIcon icon={c.icon} color={c.hidden ? 'var(--muted)' : c.color} size={18} />}
                onClick={() => push('category', { id: c.id, kind })}
              />
            ))}
          </div>
        </Section>
      ))}
    </div>
  );
}

export function CategoryEdit({ id, kind: initialKind }: { id?: number; kind: 'expense' | 'income' }) {
  const { t, data, me, pop, push, toast, fail, reloadData, bump, confirm } = useApp();
  const existing: Category | undefined = data?.categories.find((c) => c.id === id);
  const [kind, setKind] = useState<'expense' | 'income'>(existing?.kind ?? initialKind);
  const [name, setName] = useState(existing?.name ?? '');
  const [icon, setIcon] = useState(existing?.icon ?? 'dots');
  const [color, setColor] = useState(existing?.color ?? COLORS[0]);
  const [busy, setBusy] = useState(false);
  const unlocked = Boolean(me?.invite?.rewards.extraIcons);
  useEffect(() => {
    if (id && data && !existing) pop();
  }, [id, data, existing, pop]);

  const save = async () => {
    if (!name.trim()) return toast(t('err_invalid'), { error: true });
    setBusy(true);
    try {
      if (existing) await patch(`/categories/${existing.id}`, { name: name.trim(), icon, color });
      else await post('/categories', { kind, name: name.trim(), icon, color });
      toast(t('saved'));
      await reloadData();
      bump();
      pop();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const toggleHidden = async () => {
    if (!existing) return;
    try {
      await patch(`/categories/${existing.id}`, { hidden: !existing.hidden });
      toast(t(existing.hidden ? 'cat_shown_done' : 'cat_hidden_done', { name: existing.name }));
      await reloadData();
      bump();
      pop();
    } catch (err) {
      fail(err);
    }
  };
  const remove = async () => {
    if (!existing || !(await confirm({ text: `${t('delete')} «${existing.name}»?`, danger: true, confirm: t('delete') }))) return;
    try {
      const r = await del<{ hidden?: boolean }>(`/categories/${existing.id}`);
      toast(r.hidden ? t('cat_hidden_note') : t('deleted'));
      await reloadData();
      bump();
      pop();
    } catch (err) {
      fail(err);
    }
  };

  const lockedTap = () => toast(t('reward_needs', { n: 3 }), { action: { label: t('reward_how'), onClick: () => push('invite') } });
  const icons = ICONS;
  const colors = [...COLORS, ...REWARD_COLORS];
  const isLocked = (x: string, set: { has: (v: string) => boolean }) => !unlocked && set.has(x) && x !== icon && x !== color;

  return (
    <div className="page page-form">
      <h1 className="page-title">{existing ? t('cat_edit') : t('cat_new')}</h1>
      <div className="cat-preview">
        <CategoryIcon icon={icon} color={color} size={28} />
        <span>{name || '—'}</span>
      </div>
      {!existing && (
        <Segmented label={t('category')} value={kind} onChange={setKind} options={[{ value: 'expense', label: t('expense') }, { value: 'income', label: t('income') }]} />
      )}
      <Field label={t('name')}>{(fid) => <TextInput id={fid} value={name} onChange={setName} maxLength={40} />}</Field>
      <Field label={t('cat_icon')} hint={unlocked ? undefined : t('reward_locked_icons')}>
        {() => (
          <div className="icon-grid" role="radiogroup" aria-label={t('cat_icon')}>
            {icons.map((i) => (
              <button key={i} type="button" role="radio" aria-checked={i === icon} aria-label={i} className={`icon-pick${i === icon ? ' is-on' : ''}${isLocked(i, REWARD_ICONS) ? ' is-locked' : ''}`} onClick={() => (isLocked(i, REWARD_ICONS) ? lockedTap() : setIcon(i))}>
                <Icon name={i} size={20} />
                {isLocked(i, REWARD_ICONS) && <span className="lock-mini"><Icon name="lock" size={10} /></span>}
              </button>
            ))}
          </div>
        )}
      </Field>
      <Field label={t('cat_color')}>
        {() => (
          <div className="swatches" role="radiogroup" aria-label={t('cat_color')}>
            {colors.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={c === color} aria-label={c} className={`swatch${c === color ? ' is-on' : ''}${isLocked(c, REWARD_COLOR_SET) ? ' is-locked' : ''}`} style={{ background: c }} onClick={() => (isLocked(c, REWARD_COLOR_SET) ? lockedTap() : setColor(c))}>
                {isLocked(c, REWARD_COLOR_SET) && <Icon name="lock" size={14} />}
              </button>
            ))}
          </div>
        )}
      </Field>
      {existing && (
        <div className="stack-sm">
          <Button kind="secondary" full onClick={toggleHidden}>
            {existing.hidden ? t('cat_show') : t('cat_hide')}
          </Button>
          <Button kind="danger" full icon="trash" onClick={remove}>
            {t('delete')}
          </Button>
        </div>
      )}
      <MainAction text={t('save')} onClick={save} busy={busy} />
    </div>
  );
}
