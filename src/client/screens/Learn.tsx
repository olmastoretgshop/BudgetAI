'use client';

import { Fragment, useCallback, useEffect, useState, type ReactNode } from 'react';
import { api, get, patch, post } from '../api';
import { Icon } from '../icons';
import type { TKey } from '../i18n';
import { useApp } from '../store';
import { useFeature } from './Features';
import type { Me } from '../types';
import { Button, Done, Empty, Field, IconButton, MainAction, Progress, Section, Spinner, Toggle, useMoney } from '../ui';
import type { Currency } from '@/lib/money';

/**
 * Stage I: Learn — courses, the lesson player (cards → quiz → result), the glossary, the monthly check-up,
 * help for each screen, first-time guides, tips on Home and "What's new".
 */

interface LessonLite {
  key: string;
  title: string;
  minutes: number;
  kids: boolean;
  done: boolean;
}
interface CourseLite {
  key: string;
  icon: string;
  title: string;
  intro: string;
  badge: string;
  official: boolean;
  lessons: LessonLite[];
}
interface Reward {
  id: number;
  lessonKey: string;
  amountMinor: number;
  currency: Currency;
  from: string;
  done: boolean;
}
export interface LearnOverview {
  courses: CourseLite[];
  done: number;
  total: number;
  badges: string[];
  streak: { current: number; best: number; today: boolean };
  next: { key: string; title: string; course: string } | null;
  rewards: Reward[];
  checkup: { score: number; course: string | null; at: string } | null;
  checkupDue: boolean;
  tips: boolean;
}
interface LessonFull {
  key: string;
  course: { key: string; title: string; official: boolean };
  title: string;
  minutes: number;
  cards: string[];
  quiz: { q: string; options: string[] }[];
  tip: string;
  tryIt: { action: string; label: string } | null;
  sources: { title: string; url: string; date?: string }[];
  kids: boolean;
  done: boolean;
  reward: Reward | null;
}
interface Graded {
  results: { correct: boolean; answer: number; why: string }[];
  passed: boolean;
  badge: string | null;
  paid: { amountMinor: number; currency: Currency }[];
}

// ───────────────────────────── Rich text: **bold** and glossary words ─────────────────────────────

let glossaryCache: Promise<{ key: string; term: string; def: string }[]> | null = null;
let glossaryLang = '';
function loadGlossary(lang: string) {
  if (!glossaryCache || glossaryLang !== lang) {
    glossaryLang = lang;
    glossaryCache = get<{ glossary: { key: string; term: string; def: string }[] }>('/learn/glossary')
      .then((r) => r.glossary)
      .catch((err) => {
        glossaryCache = null;
        throw err;
      });
  }
  return glossaryCache;
}

/** A small sheet with one glossary word. */
function TermSheet({ termKey, onClose }: { termKey: string; onClose: () => void }) {
  const { t, lang } = useApp();
  const [item, setItem] = useState<{ term: string; def: string } | null>(null);
  useEffect(() => {
    loadGlossary(lang)
      .then((g) => setItem(g.find((x) => x.key === termKey) ?? null))
      .catch(() => setItem(null));
  }, [termKey, lang]);
  return (
    <div className="dialog-backdrop" role="presentation" onClick={onClose}>
      <div className="dialog" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        {item ? (
          <>
            <strong className="term-title">{item.term}</strong>
            <p>{item.def}</p>
          </>
        ) : (
          <Spinner />
        )}
        <Button kind="secondary" onClick={onClose}>
          {t('close')}
        </Button>
      </div>
    </div>
  );
}

/** Lesson text: **bold** and [[key|word]] (tap the word for its meaning). */
export function RichText({ text }: { text: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const parts: ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|\[\[([^|\]]+)\|([^\]]+)\]\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(<Fragment key={i++}>{text.slice(last, m.index)}</Fragment>);
    if (m[1]) parts.push(<strong key={i++}>{m[1]}</strong>);
    else {
      const k = m[2];
      parts.push(
        <button key={i++} type="button" className="term-link" onClick={() => setOpen(k)}>
          {m[3]}
        </button>,
      );
    }
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(<Fragment key={i++}>{text.slice(last)}</Fragment>);
  return (
    <>
      {parts}
      {open && <TermSheet termKey={open} onClose={() => setOpen(null)} />}
    </>
  );
}

// ───────────────────────────── Help, guides, tips, news ─────────────────────────────

export function HelpButton({ screen }: { screen: string }) {
  const { t, push } = useApp();
  return <IconButton icon="info" label={t('help_a')} onClick={() => push('help', { screen })} />;
}

export function HelpScreen({ screen }: { screen: string }) {
  const { t, fail, push } = useApp();
  const feat = useFeature();
  const [h, setH] = useState<{ title: string; guide: string[]; body: string } | null | undefined>(undefined);
  useEffect(() => {
    get<{ help: { title: string; guide: string[]; body: string } | null }>(`/learn/help/${screen}`)
      .then((r) => setH(r.help))
      .catch(fail);
  }, [screen, fail]);
  if (h === undefined) return <Spinner />;
  if (!h) return <Empty icon="info" text={t('w_empty')} />;
  return (
    <div className="page">
      <h1 className="page-title">{h.title}</h1>
      <div className="card stack-sm">
        <p>{h.body}</p>
        {h.guide.length > 0 && (
          <ul className="guide-list">
            {h.guide.map((g, i) => (
              <li key={i}>{g}</li>
            ))}
          </ul>
        )}
      </div>
      {feat('learn') !== 'off' && (
        <Button kind="ghost" full icon="book" onClick={() => push('learn')}>
          {t('learn_title')}
        </Button>
      )}
      <Button kind="ghost" full icon="send" onClick={() => push('feedback', { screen })}>
        {t('fb_about_screen')}
      </Button>
    </div>
  );
}

/** First-time pointers for a main screen (once per person, on every device). */
export function Guide({ screen }: { screen: string }) {
  const { t, me, setMe } = useApp();
  const [h, setH] = useState<{ title: string; guide: string[] } | null>(null);
  const seen = !me || (me.learn?.guides ?? []).includes(screen);
  useEffect(() => {
    if (seen) return;
    get<{ help: { title: string; guide: string[] } | null }>(`/learn/help/${screen}`)
      .then((r) => setH(r.help))
      .catch(() => setH(null));
  }, [screen, seen]);
  if (seen || !h || !h.guide.length) return null;
  const ok = async () => {
    setH(null);
    try {
      const r = await post<{ learn: Me['learn'] }>(`/learn/guides/${screen}`);
      if (me) setMe({ ...me, learn: r.learn });
    } catch {
      /* shown again next time */
    }
  };
  return (
    <div className="card guide-card stack-sm" role="note">
      <strong className="small">
        <Icon name="sparkle" size={14} /> {t('guide_title')}
      </strong>
      <ul className="guide-list">
        {h.guide.map((g, i) => (
          <li key={i}>{g}</li>
        ))}
      </ul>
      <Button small kind="secondary" onClick={ok}>
        {t('guide_ok')}
      </Button>
    </div>
  );
}

/** Home: today's tip (from what just happened), linking to a 2-minute lesson. */
export function TipCard({ tip }: { tip: { text: string; lesson: string; lessonTitle: string } }) {
  const { t, push, fail } = useApp();
  const [gone, setGone] = useState(false);
  if (gone) return null;
  const close = async () => {
    setGone(true);
    try {
      await post('/learn/tip/dismiss');
    } catch (err) {
      fail(err);
    }
  };
  return (
    <div className="card tip-card stack-xs" role="note">
      <div className="row-line">
        <strong className="small">💡 {t('tip_title')}</strong>
        <button type="button" className="icon-btn icon-btn-sm" aria-label={t('close')} onClick={close}>
          <Icon name="close" size={14} />
        </button>
      </div>
      <span className="small">{tip.text}</span>
      <button type="button" className="link small" onClick={() => push('lesson', { key: tip.lesson })}>
        {t('tip_read', { title: tip.lessonTitle })} ›
      </button>
    </div>
  );
}

export function NewsScreen() {
  const { t, pop, fail, refreshMe } = useApp();
  const [news, setNews] = useState<{ id: string; items: string[] }[] | null>(null);
  useEffect(() => {
    get<{ news: { id: string; items: string[] }[] }>('/learn/news')
      .then((r) => setNews(r.news))
      .catch(fail);
  }, [fail]);
  const done = async () => {
    try {
      await post('/learn/news/seen');
      await refreshMe();
    } catch (err) {
      fail(err);
    }
    pop();
  };
  if (!news) return <Spinner />;
  return (
    <div className="page page-form">
      <h1 className="page-title">✨ {t('news_title')}</h1>
      <div className="stack-sm">
        {news.flatMap((n) => n.items).map((x, i) => (
          <div key={i} className="card">
            <div className="news-item">
              <Icon name="check" size={18} />
              <span className="small">{x}</span>
            </div>
          </div>
        ))}
      </div>
      <MainAction text={t('news_ok')} onClick={done} />
    </div>
  );
}

// ───────────────────────────── Learn, courses, lessons ─────────────────────────────

function useLearn() {
  const { fail, version } = useApp();
  const [o, setO] = useState<LearnOverview | null>(null);
  const load = useCallback(() => get<{ learn: LearnOverview }>('/learn').then((r) => setO(r.learn)).catch(fail), [fail]);
  useEffect(() => {
    load();
  }, [load, version]);
  return { o, load };
}

export function LearnScreen() {
  const { t, push, me, setMe, fail } = useApp();
  const money = useMoney();
  const { o, load } = useLearn();
  if (!o || !me) return <Spinner />;
  const setTips = async (on: boolean) => {
    try {
      const r = await patch<{ learn: Me['learn'] }>('/learn/prefs', { tips: on });
      setMe({ ...me, learn: r.learn });
      await load();
    } catch (err) {
      fail(err);
    }
  };
  const lessonTitle = (key: string) => o.courses.flatMap((c) => c.lessons).find((l) => l.key === key)?.title ?? key;
  return (
    <div className="page">
      <header className="page-head">
        <h1 className="page-title">{t('learn_title')}</h1>
        <HelpButton screen="learn" />
      </header>
      <Guide screen="learn" />
      <div className="card stack-sm">
        <div className="tiles tiles-3">
          <div className="tile">
            <span className="tile-label">{t('learn_lessons')}</span>
            <span className="tile-value">
              {o.done}/{o.total}
            </span>
          </div>
          <div className="tile">
            <span className="tile-label">{t('learn_streak')}</span>
            <span className="tile-value">🔥 {o.streak.current}</span>
          </div>
          <div className="tile">
            <span className="tile-label">{t('learn_badges')}</span>
            <span className="tile-value">🏅 {o.badges.length}</span>
          </div>
        </div>
        <Progress pct={o.total ? (o.done / o.total) * 100 : 0} label={t('learn_lessons')} />
        <span className="muted tiny">{t('learn_streak_hint', { best: o.streak.best })}</span>
        {o.next && (
          <Button icon="book" onClick={() => push('lesson', { key: o.next!.key })}>
            {t('learn_next', { title: o.next.title })}
          </Button>
        )}
      </div>
      {o.rewards.length > 0 && (
        <Section title={t('learn_rewards')}>
          <div className="stack-sm">
            {o.rewards.map((r) => (
              <button key={r.id} type="button" className="card card-btn row-line" onClick={() => push('lesson', { key: r.lessonKey })}>
                <span className="row-line-main">🎁 {lessonTitle(r.lessonKey)}</span>
                <span className="num is-income">+{money(r.amountMinor, r.currency)}</span>
              </button>
            ))}
          </div>
        </Section>
      )}
      <button type="button" className="card card-btn stack-xs checkup-card" onClick={() => push('checkup')}>
        <strong>📋 {t('checkup_title')}</strong>
        <span className="small muted">{o.checkup ? t('checkup_last', { score: o.checkup.score }) : t('checkup_intro')}</span>
        {o.checkupDue && <span className="small link">{t('checkup_start')} ›</span>}
      </button>
      <Section title={t('learn_courses')}>
        <div className="stack-sm">
          {o.courses.map((c) => {
            const done = c.lessons.filter((l) => l.done).length;
            const finished = done === c.lessons.length;
            return (
              <button key={c.key} type="button" className="card card-btn stack-xs" onClick={() => push('course', { key: c.key })}>
                <div className="row-line">
                  <span className="row-line-main">
                    <Icon name={c.icon} size={18} /> <strong>{c.title}</strong>
                  </span>
                  {finished ? <span className="badge-pill">🏅 {c.badge}</span> : <span className="muted small">{done}/{c.lessons.length}</span>}
                </div>
                <span className="small muted">{c.intro}</span>
                <Progress pct={(done / c.lessons.length) * 100} label={c.title} />
              </button>
            );
          })}
        </div>
      </Section>
      <Section title={t('calc_title')}>
        <div className="list">
          {(['loan', 'deposit', 'inflation', 'save'] as const).map((k) => (
            <button key={k} type="button" className="row row-link" onClick={() => push('calc', { kind: k })}>
              <span className="row-icon">
                <Icon name={k === 'loan' ? 'percent' : k === 'deposit' ? 'trend' : k === 'inflation' ? 'chart' : 'flag'} size={18} />
              </span>
              <span className="row-main">
                <span className="row-title">{t(`calc_${k}` as TKey)}</span>
                <span className="row-sub">{t(`calc_${k}_d` as TKey)}</span>
              </span>
              <span className="row-right">›</span>
            </button>
          ))}
          <button type="button" className="row row-link" onClick={() => push('glossary')}>
            <span className="row-icon">
              <Icon name="list" size={18} />
            </span>
            <span className="row-main">
              <span className="row-title">{t('glossary_title')}</span>
              <span className="row-sub">{t('glossary_d')}</span>
            </span>
            <span className="row-right">›</span>
          </button>
        </div>
      </Section>
      <div className="card">
        <Toggle label={t('tips_toggle')} hint={t('tips_toggle_hint')} checked={o.tips} onChange={setTips} />
      </div>
      <p className="muted tiny center-pad">{t('learn_disclaimer')}</p>
    </div>
  );
}

export function CourseScreen({ courseKey }: { courseKey: string }) {
  const { t, push } = useApp();
  const { o } = useLearn();
  if (!o) return <Spinner />;
  const c = o.courses.find((x) => x.key === courseKey);
  if (!c) return <Empty icon="book" text={t('w_empty')} />;
  const done = c.lessons.filter((l) => l.done).length;
  return (
    <div className="page">
      <h1 className="page-title">
        <Icon name={c.icon} size={22} /> {c.title}
      </h1>
      <p className="muted small">{c.intro}</p>
      {c.official && <p className="notice small">{t('learn_official_note')}</p>}
      <div className="card">
        <div className="row-line">
          <span className="small">{t('learn_badge_for', { badge: c.badge })}</span>
          <span className="muted small">
            {done}/{c.lessons.length}
          </span>
        </div>
      </div>
      <div className="list">
        {c.lessons.map((l, i) => (
          <button key={l.key} type="button" className="row row-link" onClick={() => push('lesson', { key: l.key })}>
            <span className={`row-icon lesson-no${l.done ? ' is-done' : ''}`}>{l.done ? <Icon name="check" size={16} /> : i + 1}</span>
            <span className="row-main">
              <span className="row-title">{l.title}</span>
              <span className="row-sub">{t('learn_minutes', { n: l.minutes })}</span>
            </span>
            <span className="row-right">›</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Where "Try it" goes. */
export function tryItTarget(action: string): [string, Record<string, unknown>?] | ['tab', { tab: string }] {
  switch (action) {
    case 'jars':
      return ['envelopes', { mode: 'jars' }];
    case 'envelopes':
      return ['envelopes', { mode: 'envelopes' }];
    case 'calc-loan':
    case 'calc-deposit':
    case 'calc-inflation':
    case 'calc-save':
      return ['calc', { kind: action.slice(5) }];
    case 'pocket':
      return ['tab', { tab: 'home' }];
    default:
      return [action];
  }
}

export function LessonScreen({ lessonKey }: { lessonKey: string }) {
  const { t, fail, push, pop, setTab, bump } = useApp();
  const money = useMoney();
  const [l, setL] = useState<LessonFull | null>(null);
  const [step, setStep] = useState(0); // 0..cards-1 = cards, cards = the quiz
  const [answers, setAnswers] = useState<(number | null)[]>([null, null, null]);
  const [graded, setGraded] = useState<Graded | null>(null);
  const [busy, setBusy] = useState(false);
  const [next, setNext] = useState<string | null>(null);
  useEffect(() => {
    setL(null);
    setStep(0);
    setAnswers([null, null, null]);
    setGraded(null);
    get<{ lesson: LessonFull }>(`/learn/lessons/${lessonKey}`)
      .then((r) => setL(r.lesson))
      .catch((err) => {
        fail(err);
        pop();
      });
    get<{ learn: LearnOverview }>('/learn')
      .then((r) => {
        const all = r.learn.courses.flatMap((c) => c.lessons);
        const i = all.findIndex((x) => x.key === lessonKey);
        setNext(all.slice(i + 1).find((x) => !x.done)?.key ?? null);
      })
      .catch(() => setNext(null));
  }, [lessonKey, fail, pop]);
  if (!l) return <Spinner />;
  const quizStep = l.cards.length;
  const check = async () => {
    if (answers.some((a) => a === null) || busy) return;
    setBusy(true);
    try {
      const r = await post<Graded>(`/learn/lessons/${l.key}/answers`, { answers });
      setGraded(r);
      if (r.passed) bump();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const retry = () => {
    setAnswers(answers.map((a, i) => (graded?.results[i]?.correct ? a : null)));
    setGraded(null);
  };
  const go = () => {
    if (!l.tryIt) return;
    const [name, params] = tryItTarget(l.tryIt.action);
    if (name === 'tab') setTab((params as { tab: string }).tab);
    else push(name, params as Record<string, unknown> | undefined);
  };
  return (
    <div className="page lesson">
      <span className="muted tiny">{l.course.title}</span>
      <h1 className="page-title">{l.title}</h1>
      {l.reward && !l.done && <p className="notice small">🎁 {t('learn_reward_note', { amount: money(l.reward.amountMinor, l.reward.currency), name: l.reward.from })}</p>}
      <div className="lesson-dots" aria-hidden="true">
        {Array.from({ length: quizStep + 1 }, (_, i) => (
          <span key={i} className={i === step ? 'is-on' : i < step ? 'is-past' : ''} />
        ))}
      </div>
      {step < quizStep ? (
        <>
          <div className="card lesson-card">
            <p>
              <RichText text={l.cards[step]} />
            </p>
          </div>
          <div className="grid-2">
            <Button kind="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
              {t('back')}
            </Button>
            <Button onClick={() => setStep(step + 1)}>{step === quizStep - 1 ? t('learn_to_quiz') : t('next')}</Button>
          </div>
        </>
      ) : (
        <>
          <h2 className="sub-head">{t('learn_quiz')}</h2>
          {l.quiz.map((q, i) => {
            const res = graded?.results[i];
            return (
              <div key={i} role="group" aria-label={q.q} className="card stack-sm quiz-q">
                <p className="small quiz-text">
                  <strong>
                    {i + 1}. {q.q}
                  </strong>
                </p>
                {q.options.map((o, j) => {
                  const chosen = answers[i] === j;
                  const cls = res ? (j === res.answer && (res.correct || chosen) ? ' is-right' : chosen && !res.correct ? ' is-wrong' : '') : chosen ? ' is-on' : '';
                  return (
                    <button
                      key={j}
                      type="button"
                      className={`quiz-option${cls}`}
                      aria-pressed={chosen}
                      disabled={Boolean(graded)}
                      onClick={() => setAnswers(answers.map((a, k) => (k === i ? j : a)))}
                    >
                      {o}
                    </button>
                  );
                })}
                {res && <span className={`small${res.correct ? '' : ' is-warn-text'}`}>{res.correct ? '✓ ' : '✗ '}{res.why}</span>}
              </div>
            );
          })}
          {!graded && <MainAction text={t('learn_check')} onClick={check} busy={busy} disabled={answers.some((a) => a === null)} />}
          {graded && !graded.passed && (
            <Button full onClick={retry}>
              {t('learn_retry')}
            </Button>
          )}
          {graded?.passed && (
            <div className="card stack-sm lesson-done">
              <Done>{t('learn_done')}</Done>
              {graded.badge && <span className="badge-pill">🏅 {t('learn_new_badge')}</span>}
              {graded.paid.map((p, i) => (
                <span key={i} className="small is-income">
                  🎁 {t('learn_reward_paid', { amount: money(p.amountMinor, p.currency) })}
                </span>
              ))}
              <span className="small muted">💡 {l.tip}</span>
              {l.tryIt && (
                <Button icon="target" onClick={go}>
                  {l.tryIt.label}
                </Button>
              )}
              {next && (
                <Button kind="secondary" onClick={() => push('lesson', { key: next })}>
                  {t('learn_next_lesson')}
                </Button>
              )}
            </div>
          )}
        </>
      )}
      {l.sources.length > 0 && (
        <Section title={t('learn_sources')}>
          <ul className="sources">
            {l.sources.map((s, i) => (
              <li key={i}>
                <a href={s.url} target="_blank" rel="noreferrer">
                  {s.title}
                </a>
                {s.date ? <span className="muted"> · {s.date}</span> : null}
              </li>
            ))}
          </ul>
        </Section>
      )}
      <p className="muted tiny center-pad">{t('learn_disclaimer')}</p>
    </div>
  );
}

export function GlossaryScreen() {
  const { t, lang, fail } = useApp();
  const [list, setList] = useState<{ key: string; term: string; def: string }[] | null>(null);
  const [q, setQ] = useState('');
  useEffect(() => {
    loadGlossary(lang).then(setList).catch(fail);
  }, [lang, fail]);
  if (!list) return <Spinner />;
  const s = q.trim().toLowerCase();
  const shown = list.filter((x) => !s || x.term.toLowerCase().includes(s) || x.def.toLowerCase().includes(s)).sort((a, b) => a.term.localeCompare(b.term, lang));
  return (
    <div className="page">
      <h1 className="page-title">{t('glossary_title')}</h1>
      <input className="input search" placeholder={t('search')} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="stack-sm">
        {shown.map((x) => (
          <div key={x.key} className="card stack-xs">
            <strong>{x.term}</strong>
            <span className="small">{x.def}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CheckupScreen() {
  const { t, fail, push, bump } = useApp();
  const [qs, setQs] = useState<{ key: string; q: string; options: string[] }[] | null>(null);
  const [a, setA] = useState<Record<string, number>>({});
  const [result, setResult] = useState<{ score: number; course: { key: string; title: string; intro: string } | null } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    get<{ questions: { key: string; q: string; options: string[] }[] }>('/learn/checkup')
      .then((r) => setQs(r.questions))
      .catch(fail);
  }, [fail]);
  if (!qs) return <Spinner />;
  const send = async () => {
    setBusy(true);
    try {
      const r = await post<{ result: NonNullable<typeof result> }>('/learn/checkup', { answers: a });
      setResult(r.result);
      bump();
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  if (result) {
    return (
      <div className="page">
        <h1 className="page-title">{t('checkup_title')}</h1>
        <div className="card stack-sm center">
          <span className="tile-value">{t('checkup_score', { score: result.score })}</span>
          <Progress pct={result.score} warn={result.score < 50} label={t('checkup_title')} />
          <span className="small">{t(result.score >= 75 ? 'checkup_good' : result.score >= 50 ? 'checkup_ok' : 'checkup_low')}</span>
        </div>
        {result.course && (
          <div className="card stack-sm">
            <span className="muted small">{t('checkup_suggest')}</span>
            <strong>{result.course.title}</strong>
            <span className="small">{result.course.intro}</span>
            <Button icon="book" onClick={() => push('course', { key: result.course!.key })}>
              {t('method_open')}
            </Button>
          </div>
        )}
      </div>
    );
  }
  return (
    <div className="page page-form">
      <h1 className="page-title">{t('checkup_title')}</h1>
      <p className="muted small">{t('checkup_intro')}</p>
      {qs.map((q, i) => (
        <div key={q.key} role="group" aria-label={q.q} className="card stack-sm quiz-q">
          <p className="small quiz-text">
            <strong>
              {i + 1}. {q.q}
            </strong>
          </p>
          {q.options.map((o, j) => (
            <button key={j} type="button" className={`quiz-option${a[q.key] === j ? ' is-on' : ''}`} aria-pressed={a[q.key] === j} onClick={() => setA({ ...a, [q.key]: j })}>
              {o}
            </button>
          ))}
        </div>
      ))}
      <MainAction text={t('checkup_send')} onClick={send} busy={busy} disabled={Object.keys(a).length < qs.length} />
    </div>
  );
}

/** Owner panel: the Muslim Board of Uzbekistan's figures for the year. */
export function OfficialFiguresCard() {
  const { t, fail, toast } = useApp();
  const [f, setF] = useState({ year: String(new Date().getFullYear() + 1), nisab: '', fitr: '', fidya: '', url: 'https://muslim.uz', date: '' });
  const [saved, setSaved] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    get<{ official: { year: number; nisabMinor: number; fitrMinor: number; fidyaMinor: number; url: string; date: string } | null }>('/islamic/official')
      .then((r) => {
        if (!r.official) return;
        const o = r.official;
        setF({ year: String(o.year), nisab: String(o.nisabMinor / 100), fitr: String(o.fitrMinor / 100), fidya: String(o.fidyaMinor / 100), url: o.url, date: o.date });
        setSaved(`${o.year}`);
      })
      .catch(fail);
  }, [fail]);
  const num = (s: string) => Math.round(Number(s.replace(/[\s,]/g, '')) * 100);
  const save = async () => {
    setBusy(true);
    try {
      await api('PUT', '/owner/islamic-official', { year: Number(f.year), nisabMinor: num(f.nisab), fitrMinor: num(f.fitr), fidyaMinor: num(f.fidya), url: f.url.trim(), date: f.date });
      setSaved(f.year);
      toast(t('saved'));
    } catch (err) {
      fail(err);
    } finally {
      setBusy(false);
    }
  };
  const input = (k: keyof typeof f, label: string, mode: 'numeric' | 'text' = 'numeric', type = 'text') => (
    <Field label={label}>{(id) => <input id={id} type={type} className="input" inputMode={mode} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />}</Field>
  );
  return (
    <div className="card stack-sm">
      <p className="muted small">{t('off_intro')}</p>
      {saved && <Done>{t('off_saved', { year: saved })}</Done>}
      {input('year', t('off_year'))}
      {input('nisab', t('off_nisab'))}
      {input('fitr', t('off_fitr'))}
      {input('fidya', t('off_fidya'))}
      {input('url', t('off_url'), 'text')}
      {input('date', t('off_date'), 'text', 'date')}
      <Button onClick={save} busy={busy} disabled={!f.nisab || !f.fitr || !f.fidya || !f.date || !/^https:\/\//.test(f.url)}>
        {t('save')}
      </Button>
    </div>
  );
}

