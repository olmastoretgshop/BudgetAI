import { toNewUz } from '../uz';
import { COURSES_A } from './content/courses-a';
import { COURSES_B } from './content/courses-b';
import { COURSES_C } from './content/courses-c';
import { GLOSSARY } from './content/glossary';
import { CHECKUP, HELP, TIPS, WHATS_NEW, type TipTrigger } from './content/app';
import type { Course, L3, Lesson } from './types';

/**
 * Stage I content in one place, served in one language at a time. Uzbek is converted to the new alphabet here,
 * leaving glossary keys inside [[key|text]] untouched. Quiz answers never leave the server (see publicLesson).
 */
export type Lang = 'uz' | 'ru' | 'en';
export const COURSES: Course[] = [...COURSES_A, ...COURSES_B, ...COURSES_C];
export const LESSONS: Lesson[] = COURSES.flatMap((c) => c.lessons);
export const lessonByKey = new Map(LESSONS.map((l) => [l.key, l]));
export const courseOfLesson = new Map(COURSES.flatMap((c) => c.lessons.map((l) => [l.key, c] as const)));

const cache = new Map<string, string>();
/** One text in one language (Uzbek converted, markers kept). */
export function tx(x: L3, lang: Lang): string {
  if (lang !== 'uz') return x[lang];
  const hit = cache.get(x.uz);
  if (hit !== undefined) return hit;
  const out = x.uz
    .split(/(\[\[[^|\]]+\|[^\]]+\]\])/g)
    .map((part) => {
      const m = /^\[\[([^|\]]+)\|([^\]]+)\]\]$/.exec(part);
      return m ? `[[${m[1]}|${toNewUz(m[2])}]]` : toNewUz(part);
    })
    .join('');
  cache.set(x.uz, out);
  return out;
}

export function courseList(lang: Lang) {
  return COURSES.map((c) => ({
    key: c.key,
    icon: c.icon,
    title: tx(c.title, lang),
    intro: tx(c.intro, lang),
    badge: tx(c.badge, lang),
    official: Boolean(c.official),
    lessons: c.lessons.map((l) => ({ key: l.key, title: tx(l.title, lang), minutes: l.minutes, kids: Boolean(l.kids) })),
  }));
}

/** A lesson for the app: cards, quiz questions and options — but not the answers. */
export function publicLesson(key: string, lang: Lang) {
  const l = lessonByKey.get(key);
  if (!l) return null;
  const c = courseOfLesson.get(key)!;
  return {
    key: l.key,
    course: { key: c.key, title: tx(c.title, lang), official: Boolean(c.official) },
    title: tx(l.title, lang),
    minutes: l.minutes,
    cards: l.cards.map((x) => tx(x, lang)),
    quiz: l.quiz.map((q) => ({ q: tx(q.q, lang), options: q.options.map((o) => tx(o, lang)) })),
    tip: tx(l.tip, lang),
    tryIt: l.tryIt ? { action: l.tryIt.action, label: tx(l.tryIt.label, lang) } : null,
    sources: l.sources ?? [],
    kids: Boolean(l.kids),
  };
}

/** Grades the quiz: every answer must be right to finish the lesson. */
export function gradeLesson(key: string, answers: number[], lang: Lang) {
  const l = lessonByKey.get(key);
  if (!l) return null;
  const results = l.quiz.map((q, i) => ({ correct: answers[i] === q.answer, answer: q.answer, why: tx(q.why, lang) }));
  return { results, passed: results.every((r) => r.correct) };
}

export function glossary(lang: Lang) {
  return GLOSSARY.map((g) => ({ key: g.key, term: tx(g.term, lang), def: tx(g.def, lang) }));
}

export function help(screen: string, lang: Lang) {
  const h = HELP[screen];
  if (!h) return null;
  return { screen, title: tx(h.title, lang), guide: (h.guide ?? []).map((x) => tx(x, lang)), body: tx(h.body, lang) };
}

export function tipText(trigger: TipTrigger, lang: Lang) {
  const t = TIPS[trigger];
  const l = lessonByKey.get(t.lesson);
  return { trigger, text: tx(t.text, lang), lesson: t.lesson, lessonTitle: l ? tx(l.title, lang) : '' };
}

export function checkupQuestions(lang: Lang) {
  return CHECKUP.map((q) => ({ key: q.key, q: tx(q.q, lang), options: q.options.map((o) => tx(o, lang)) }));
}

/** Score 0–100 and the course to suggest: the one with the fewest points (first in course order on a tie). */
export function scoreCheckup(answers: Record<string, number>) {
  let got = 0;
  const byCourse = new Map<string, { got: number; max: number }>();
  for (const q of CHECKUP) {
    const a = answers[q.key];
    const pts = a === 0 ? 2 : a === 1 ? 1 : 0;
    got += pts;
    const c = byCourse.get(q.course) ?? { got: 0, max: 0 };
    c.got += pts;
    c.max += 2;
    byCourse.set(q.course, c);
  }
  const score = Math.round((got / (CHECKUP.length * 2)) * 100);
  let course: string | null = null;
  let worst = 1.01;
  for (const c of COURSES) {
    const x = byCourse.get(c.key);
    if (!x) continue;
    const share = x.got / x.max;
    if (share < worst && share < 1) {
      worst = share;
      course = c.key;
    }
  }
  return { score, course };
}

export function newsFor(seen: string | undefined, joinedAt: Date | null, lang: Lang) {
  const joined = joinedAt ? joinedAt.toISOString().slice(0, 10) : '0000-00-00';
  return WHATS_NEW.filter((n) => (!seen || n.id > seen) && joined < n.before).map((n) => ({ id: n.id, items: n.items.map((x) => tx(x, lang)) }));
}
export const LATEST_NEWS = WHATS_NEW[WHATS_NEW.length - 1]?.id ?? '';

/** The Sunday summary's tip: a different lesson's tip each week. */
export function weeklyTip(weekIndex: number, lang: Lang) {
  const pool = LESSONS.filter((l) => !l.kids);
  const l = pool[((weekIndex % pool.length) + pool.length) % pool.length];
  return l ? tx(l.tip, lang) : '';
}
