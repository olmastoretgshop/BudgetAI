'use client';

import { useEffect, useState } from 'react';
import { del, get, patch, post } from '../api';
import { dateText } from '../format';
import { Icon } from '../icons';
import { useApp } from '../store';
import { Button, Done, Field, MainAction, Progress, Section, Segmented, Select, Spinner, TextInput, useMoney } from '../ui';
import { defaultCategoryName } from '@/lib/categories';
import { HIJRI_MONTHS } from '@/lib/hijri';
import { ISLAMIC_CATEGORIES } from '@/lib/islamic';
import { minorToInput, parseAmountInput, type Currency } from '@/lib/money';
import { CategoryIcon } from './parts';
import type { Member, Rights } from './Together';

/*
 * Islamic finance inside a group (switched on by the owner in the group's settings):
 * the Hijri calendar, a shared sadaqa fund, the family's zakat al-fitr and giving, qurbani shares with friends.
 * Zakat itself stays private — it is worked out from each person's own money in their own Islamic section.
 */

type Animal = 'sheep' | 'cow' | 'camel';
const SHARES: Record<Animal, number> = { sheep: 1, cow: 7, camel: 7 };
type FundEntry = { id: number; kind: 'in' | 'out'; memberId: number; amountMinor: number; note: string | null; createdBy: number; createdAt: string };
type Base = {
  currency: Currency;
  settings: { fitrPerPersonMinor: number | null; fitrPeople: number | null; fundGoalMinor: number | null; fundName: string | null };
  rights: Rights;
  hijri: { year: number; month: number; day: number };
  upcoming: Record<'ramadan' | 'eidFitr' | 'eidAdha', { date: string; days: number } | null>;
  yearStart: string;
  fund: { in: number; out: number; balance: number; goalMinor: number | null; name: string | null; entries: FundEntry[]; givers: { memberId: number; amountMinor: number }[] };
};
type FriendsIslamic = Base & { kind: 'friends'; qurbani: { id: number; animal: Animal; note: string; amountMinor: number; occurredAt: string; shares: number; people: number[] }[] };
type FamilyIslamic = Base & {
  kind: 'family';
  fitr: { people: number; members: number; perPerson: number | null; total: number | null; paid: number; left: number | null; since: string | null };
  giving: { byKey: Record<string, number>; total: number } | null;
};
type GI = FriendsIslamic | FamilyIslamic;

export function GroupIslamicTab({ circleId, me, members }: { circleId: number; me: Member; members: Member[] }) {
  const { t, lang, fail, version, push, confirm, toast, bump } = useApp();
  const money = useMoney(true);
  const [o, setO] = useState<GI | null>(null);
  useEffect(() => {
    get<{ islamic: GI }>(`/circles/${circleId}/islamic`)
      .then((r) => setO(r.islamic))
      .catch(fail);
  }, [circleId, fail, version]);
  if (!o) return <Spinner />;
  const cur = o.currency;
  const r = o.rights;
  const months = HIJRI_MONTHS[lang as 'uz' | 'ru' | 'en'] ?? HIJRI_MONTHS.en;
  const nameOf = (id: number) => members.find((m) => m.id === id)?.name ?? '—';
  const f = o.fund;
  const goalPct = f.goalMinor ? Math.min(100, (f.balance / f.goalMinor) * 100) : 0;
  const removeEntry = async (e: FundEntry) => {
    if (!(await confirm({ text: t('gi_entry_delete_q'), danger: true, confirm: t('delete') }))) return;
    try {
      await del(`/circles/${circleId}/fund/${e.id}`);
      toast(t('deleted'));
      bump();
    } catch (err) {
      fail(err);
    }
  };

  return (
    <div className="stack">
      {/* ── Calendar ── */}
      <div className="card stack-sm isl-head">
        <span className="muted small">{t('isl_today_hijri')}</span>
        <strong className="tile-value">
          {o.hijri.day} {months[o.hijri.month - 1]} {o.hijri.year}
        </strong>
        <div className="chips">
          {(['ramadan', 'eidFitr', 'eidAdha'] as const).map((k) => {
            const u = o.upcoming[k];
            if (!u) return null;
            return (
              <span key={k} className="chip">
                <Icon name="moon" size={14} /> {t(`isl_${k}` as never)}: {u.days === 0 ? t('isl_today') : t('isl_in_days', { n: u.days })}
              </span>
            );
          })}
        </div>
      </div>

      {/* ── Sadaqa fund ── */}
      <Section title={f.name || t('gi_fund')}>
        <div className="card stack-sm">
          <span className="muted small">{t('gi_fund_balance')}</span>
          <strong className="tile-value">{money(f.balance, cur)}</strong>
          {f.goalMinor ? (
            <>
              <Progress pct={goalPct} label={t('gi_fund_goal')} />
              <span className="small">{goalPct >= 100 ? <Done>{t('gi_goal_done')}</Done> : t('gi_goal_line', { amount: money(f.goalMinor, cur), pct: Math.round(goalPct) })}</span>
            </>
          ) : null}
          <span className="muted small">{t('gi_fund_totals', { in: money(f.in, cur), out: money(f.out, cur) })}</span>
          <div className="row-actions">
            <Button icon="plus" onClick={() => push('fund', { circleId, kind: 'in' })}>
              {t('gi_put_in')}
            </Button>
            {r.manage_fund && f.balance > 0 && (
              <Button kind="secondary" icon="heart" onClick={() => push('fund', { circleId, kind: 'out' })}>
                {t('gi_give_out')}
              </Button>
            )}
          </div>
          <span className="muted tiny">{t('gi_fund_hint')}</span>
        </div>
        {f.givers.length > 0 && (
          <>
            <p className="muted small">{t('gi_givers', { date: dateText(new Date(`${o.yearStart}T12:00:00+05:00`), lang, { withYear: true }) })}</p>
            <ul className="mini-ops">
              {f.givers.map((g) => (
                <li key={g.memberId}>
                  <span>{nameOf(g.memberId)}</span>
                  <span className="num">{money(g.amountMinor, cur)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
        {f.entries.length > 0 && (
          <div className="list">
            {f.entries.map((e) => (
              <div key={e.id} className="row">
                <span className={`op-sign${e.kind === 'in' ? ' is-income' : ''}`}>{e.kind === 'in' ? '+' : '−'}</span>
                <span className="row-main">
                  <span className="row-title">{e.kind === 'in' ? t('gi_in_from', { name: nameOf(e.memberId) }) : e.note || t('gi_given_out')}</span>
                  <span className="row-sub">
                    {dateText(new Date(e.createdAt), lang)}
                    {e.kind === 'in' && e.note ? ` · ${e.note}` : ''}
                    {e.kind === 'out' ? ` · ${nameOf(e.memberId)}` : ''}
                  </span>
                </span>
                <span className={`row-right num${e.kind === 'in' ? ' is-income' : ''}`}>{money(e.amountMinor, cur)}</span>
                {(e.createdBy === me.userId || r.manage_fund) && (
                  <button type="button" className="icon-btn" aria-label={t('delete')} onClick={() => removeEntry(e)}>
                    <Icon name="trash" size={16} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </Section>

      {o.kind === 'family' ? <FamilyPart o={o} circleId={circleId} adult={me.role === 'adult'} /> : <FriendsPart o={o} circleId={circleId} nameOf={nameOf} />}

      {/* ── Zakat is personal ── */}
      <div className="card stack-sm">
        <strong>{t('gi_zakat_personal_title')}</strong>
        <span className="small">{t('gi_zakat_personal')}</span>
        <Button kind="secondary" icon="moon" onClick={() => push('islamic')}>
          {t('gi_open_my_islamic')}
        </Button>
      </div>

      {r.edit_group && <IslamicSettings circleId={circleId} o={o} />}
    </div>
  );
}

function FamilyPart({ o, circleId, adult }: { o: FamilyIslamic; circleId: number; adult: boolean }) {
  const { t, lang, push } = useApp();
  const money = useMoney(true);
  const cur = o.currency;
  const fi = o.fitr;
  const pct = fi.total ? Math.min(100, (fi.paid / fi.total) * 100) : 0;
  const cats = ISLAMIC_CATEGORIES.filter((c) => o.giving?.byKey[c.key]);
  return (
    <>
      <Section title={t('gi_fitr')}>
        <div className="card stack-sm">
          {fi.perPerson ? (
            <>
              <span className="small">{t('gi_fitr_line', { n: fi.people, per: money(fi.perPerson, cur) })}</span>
              <strong className="tile-value">{money(fi.total ?? 0, cur)}</strong>
              {adult && (
                <>
                  <Progress pct={pct} label={t('gi_fitr')} />
                  <span className="small">{fi.left === 0 ? <Done>{t('gi_fitr_done')}</Done> : t('gi_fitr_paid', { paid: money(fi.paid, cur), left: money(fi.left ?? 0, cur) })}</span>
                </>
              )}
            </>
          ) : (
            <span className="small">{o.rights.edit_group ? t('gi_fitr_set') : t('gi_fitr_ask')}</span>
          )}
          <span className="muted tiny">{t('gi_fitr_hint', { n: fi.members })}</span>
          {adult && o.rights.manage_money && (
            <Button icon="plus" onClick={() => push('fam-op', { circleId, categoryKey: 'fitr' })}>
              {t('gi_fitr_record')}
            </Button>
          )}
        </div>
      </Section>
      {o.giving && (
        <Section title={t('gi_family_giving')}>
          {cats.length ? (
            <div className="list">
              {cats.map((c) => (
                <div key={c.key} className="row">
                  <CategoryIcon icon={c.icon} color={c.color} />
                  <span className="row-main">
                    <span className="row-title">{defaultCategoryName(c, lang)}</span>
                  </span>
                  <span className="row-right num">{money(o.giving!.byKey[c.key], cur)}</span>
                </div>
              ))}
              <div className="row">
                <span className="row-main">
                  <strong>{t('gi_total')}</strong>
                </span>
                <strong className="row-right num">{money(o.giving.total, cur)}</strong>
              </div>
            </div>
          ) : (
            <p className="muted small">{t('gi_giving_empty')}</p>
          )}
          <p className="muted tiny">{t('gi_giving_hint', { date: dateText(new Date(`${o.yearStart}T12:00:00+05:00`), lang, { withYear: true }) })}</p>
        </Section>
      )}
    </>
  );
}

function FriendsPart({ o, circleId, nameOf }: { o: FriendsIslamic; circleId: number; nameOf: (id: number) => string }) {
  const { t, lang, push } = useApp();
  const money = useMoney(true);
  const cur = o.currency;
  const [animal, setAnimal] = useState<Animal>('cow');
  const [price, setPrice] = useState('');
  const priceMinor = parseAmountInput(price) ?? 0;
  const per = priceMinor ? Math.round(priceMinor / SHARES[animal]) : 0;
  const plan = () =>
    push('split', { circleId, prefill: { note: `${t('gi_qurbani')}: ${t(`gi_animal_${animal}`)}`, amountMinor: priceMinor || undefined, qurbani: animal, mode: animal === 'sheep' ? 'equal' : 'shares' } });
  return (
    <>
      <Section title={t('gi_qurbani_title')}>
        <div className="card stack-sm">
          <span className="small">{t('gi_qurbani_intro')}</span>
          <Segmented label={t('gi_qurbani')} value={animal} onChange={setAnimal} options={(['sheep', 'cow', 'camel'] as Animal[]).map((a) => ({ value: a, label: t(`gi_animal_${a}`) }))} />
          <Field label={`${t('gi_price')} (${cur})`}>
            {(fid) => <input id={fid} className="input" inputMode="decimal" value={price} placeholder="0" onChange={(e) => setPrice(e.target.value.replace(/[^\d.,\s]/g, ''))} />}
          </Field>
          <span className="small">{animal === 'sheep' ? t('gi_sheep_one') : per ? t('gi_per_share', { amount: money(per, cur), n: SHARES[animal] }) : t('gi_up_to', { n: SHARES[animal] })}</span>
          <Button full icon="users" onClick={plan}>
            {t('gi_qurbani_split')}
          </Button>
        </div>
        {o.qurbani.length > 0 && (
          <div className="list">
            {o.qurbani.map((q) => (
              <div key={q.id} className="row">
                <span className="row-main">
                  <span className="row-title">{q.note}</span>
                  <span className="row-sub">
                    {dateText(new Date(q.occurredAt), lang)} · {t('gi_shares_of', { n: q.shares, max: SHARES[q.animal] })} · {q.people.map(nameOf).join(', ')}
                  </span>
                </span>
                <span className="row-right num">{money(q.amountMinor, cur)}</span>
              </div>
            ))}
          </div>
        )}
        <p className="muted tiny">{t('gi_qurbani_rule')}</p>
      </Section>
      <div className="card stack-sm">
        <Done>{t('gi_gap_riba_free')}</Done>
        <span className="muted small">{t('gi_gap_riba_hint')}</span>
      </div>
    </>
  );
}

function IslamicSettings({ circleId, o }: { circleId: number; o: GI }) {
  const { t, toast, fail, bump } = useApp();
  const s = o.settings;
  const [open, setOpen] = useState(false);
  const [fitr, setFitr] = useState(s.fitrPerPersonMinor ? minorToInput(s.fitrPerPersonMinor) : '');
  const [people, setPeople] = useState(s.fitrPeople ? String(s.fitrPeople) : '');
  const [goal, setGoal] = useState(s.fundGoalMinor ? minorToInput(s.fundGoalMinor) : '');
  const [name, setName] = useState(s.fundName ?? '');
  const [busy, setBusy] = useState(false);
  if (!open)
    return (
      <Button kind="secondary" icon="settings" onClick={() => setOpen(true)}>
        {t('gi_settings')}
      </Button>
    );
  const save = async () => {
    setBusy(true);
    try {
      const body: Record<string, unknown> = { fundGoalMinor: parseAmountInput(goal) || null, fundName: name.trim() || null };
      if (o.kind === 'family') {
        body.fitrPerPersonMinor = parseAmountInput(fitr) || null;
        body.fitrPeople = Number(people) > 0 ? Number(people) : null;
      }
      await patch(`/circles/${circleId}/islamic`, body);
      toast(t('saved'));
      setOpen(false);
      bump();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Section title={t('gi_settings')}>
      <div className="card stack-sm">
        <Field label={`${t('gi_fund_name')} (${t('optional')})`}>{(fid) => <TextInput id={fid} value={name} onChange={setName} maxLength={60} placeholder={t('gi_fund')} />}</Field>
        <Field label={`${t('gi_fund_goal')} (${t('optional')})`}>{(fid) => <input id={fid} className="input" inputMode="decimal" value={goal} placeholder="0" onChange={(e) => setGoal(e.target.value.replace(/[^\d.,\s]/g, ''))} />}</Field>
        {o.kind === 'family' && (
          <>
            <Field label={t('gi_fitr_per_person')} hint={t('gi_fitr_per_person_hint')}>
              {(fid) => <input id={fid} className="input" inputMode="decimal" value={fitr} placeholder="0" onChange={(e) => setFitr(e.target.value.replace(/[^\d.,\s]/g, ''))} />}
            </Field>
            <Field label={`${t('gi_fitr_people')} (${t('optional')})`} hint={t('gi_fitr_people_hint', { n: o.fitr.members })}>
              {(fid) => <input id={fid} className="input input-narrow" inputMode="numeric" value={people} placeholder={String(o.fitr.members)} onChange={(e) => setPeople(e.target.value.replace(/\D/g, '').slice(0, 2))} />}
            </Field>
          </>
        )}
        <Button full busy={busy} onClick={save}>
          {t('save')}
        </Button>
      </div>
    </Section>
  );
}

/** Put money into the fund, or record what was given out. */
export function FundEntryScreen({ circleId, kind }: { circleId: number; kind: 'in' | 'out' }) {
  const { t, toast, fail, bump, pop } = useApp();
  const money = useMoney(true);
  const [g, setG] = useState<{ me: Member; members: Member[]; rights: Rights; circle: { currency: Currency } } | null>(null);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [memberId, setMemberId] = useState(0);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    get<{ group: { me: Member; members: Member[]; rights: Rights; circle: { currency: Currency } } }>(`/circles/${circleId}`)
      .then((r) => {
        setG(r.group);
        setMemberId(r.group.me.id);
      })
      .catch((err) => {
        fail(err);
        pop();
      });
  }, [circleId, fail, pop]);
  if (!g) return <Spinner />;
  const amountMinor = parseAmountInput(amount) ?? 0;
  const cur = g.circle.currency;
  const save = async () => {
    setBusy(true);
    try {
      await post(`/circles/${circleId}/fund`, { kind, amountMinor, note: note.trim() || null, memberId });
      toast(kind === 'in' ? t('gi_put_in_done', { amount: money(amountMinor, cur) }) : t('gi_given_done', { amount: money(amountMinor, cur) }));
      bump();
      pop();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const active = g.members.filter((m) => !m.leftAt);
  return (
    <div className="page page-form">
      <h1 className="page-title">{kind === 'in' ? t('gi_put_in') : t('gi_give_out')}</h1>
      <Field label={`${t('amount')} (${cur})`}>{(fid) => <input id={fid} className="input input-big" inputMode="decimal" value={amount} placeholder="0" autoFocus onChange={(e) => setAmount(e.target.value.replace(/[^\d.,\s]/g, ''))} />}</Field>
      {g.rights.manage_fund && (
        <Field label={kind === 'in' ? t('gi_from_whom') : t('gi_handed_by')}>
          {(fid) => <Select id={fid} value={memberId} onChange={setMemberId} options={active.map((m) => ({ value: m.id, label: m.id === g.me.id ? `${m.name} (${t('tg_you')})` : m.name }))} />}
        </Field>
      )}
      <Field label={kind === 'in' ? `${t('note')} (${t('optional')})` : t('gi_to_whom')} hint={kind === 'out' ? t('gi_to_whom_hint') : undefined}>
        {(fid) => <TextInput id={fid} value={note} onChange={setNote} maxLength={200} placeholder={kind === 'out' ? t('gi_to_whom_ph') : ''} />}
      </Field>
      <MainAction text={kind === 'in' ? t('gi_put_in') : t('gi_give_out')} onClick={save} busy={busy} disabled={!amountMinor || (kind === 'out' && !note.trim())} />
    </div>
  );
}
