import { GLOSSARY_KEYS } from './glossaryKeys';
import { TRY_ACTIONS, type Course, type L3, type Term } from './types';

/**
 * Checks lesson content: shapes, counts, glossary markers, sources, the Uzbek alphabet rule.
 * Returns a list of problems (empty = fine). Used by the tests and by whoever writes content.
 */
const LANGS = ['uz', 'ru', 'en'] as const;
const MARK = /\[\[([^|\]]+)\|([^\]]+)\]\]/g;

function checkL3(where: string, x: L3 | undefined, errs: string[], opts: { max?: number; minWords?: number; maxWords?: number } = {}) {
  if (!x || typeof x !== 'object') return void errs.push(`${where}: missing`);
  for (const l of LANGS) {
    const s = x[l];
    if (typeof s !== 'string' || !s.trim()) {
      errs.push(`${where}.${l}: empty`);
      continue;
    }
    if (opts.max && s.length > opts.max) errs.push(`${where}.${l}: longer than ${opts.max} characters (${s.length})`);
    const words = s.replace(MARK, '$2').split(/\s+/).filter(Boolean).length;
    if (opts.minWords && words < opts.minWords) errs.push(`${where}.${l}: only ${words} words (min ${opts.minWords})`);
    if (opts.maxWords && words > opts.maxWords) errs.push(`${where}.${l}: ${words} words (max ${opts.maxWords})`);
    for (const m of s.matchAll(MARK)) if (!(GLOSSARY_KEYS as readonly string[]).includes(m[1])) errs.push(`${where}.${l}: unknown glossary key [[${m[1]}|…]]`);
    if (l === 'uz') {
      if (/[а-яё]/i.test(s)) errs.push(`${where}.uz: Cyrillic letters`);
      if (/[öğşçÖĞŞÇ]/.test(s)) errs.push(`${where}.uz: write the familiar alphabet (oʻ gʻ sh ch), not ö ğ ş ç`);
      if (/[og]['‘’`]/i.test(s.replace(/https?:\/\/\S+/g, ''))) errs.push(`${where}.uz: use ʻ (U+02BB) after o / g, not an apostrophe`);
    }
    if (/\[\[|\]\]/.test(s.replace(MARK, ''))) errs.push(`${where}.${l}: broken [[…]] marker`);
  }
}

export function validateCourses(courses: Course[]): string[] {
  const errs: string[] = [];
  const keys = new Set<string>();
  for (const c of courses) {
    const cw = `course ${c.key}`;
    if (!/^[a-z0-9-]+$/.test(c.key)) errs.push(`${cw}: bad key`);
    checkL3(`${cw}.title`, c.title, errs, { max: 60 });
    checkL3(`${cw}.intro`, c.intro, errs, { max: 200 });
    checkL3(`${cw}.badge`, c.badge, errs, { max: 40 });
    if (!c.lessons?.length) errs.push(`${cw}: no lessons`);
    for (const ls of c.lessons ?? []) {
      const w = `lesson ${ls.key}`;
      if (!/^[a-z0-9-]+$/.test(ls.key)) errs.push(`${w}: bad key`);
      if (keys.has(ls.key)) errs.push(`${w}: duplicate key`);
      keys.add(ls.key);
      if (![2, 3].includes(ls.minutes)) errs.push(`${w}: minutes must be 2 or 3`);
      checkL3(`${w}.title`, ls.title, errs, { max: 70 });
      if (!Array.isArray(ls.cards) || ls.cards.length < 3 || ls.cards.length > 5) errs.push(`${w}: needs 3–5 cards`);
      (ls.cards ?? []).forEach((card, i) => checkL3(`${w}.card${i + 1}`, card, errs, { minWords: 20, maxWords: 110 }));
      if (!Array.isArray(ls.quiz) || ls.quiz.length !== 3) errs.push(`${w}: needs exactly 3 quiz questions`);
      (ls.quiz ?? []).forEach((q, i) => {
        checkL3(`${w}.quiz${i + 1}.q`, q.q, errs, { max: 200 });
        if (!Array.isArray(q.options) || q.options.length !== 3) errs.push(`${w}.quiz${i + 1}: needs 3 options`);
        (q.options ?? []).forEach((o, j) => checkL3(`${w}.quiz${i + 1}.option${j + 1}`, o, errs, { max: 120 }));
        if (!Number.isInteger(q.answer) || q.answer < 0 || q.answer > 2) errs.push(`${w}.quiz${i + 1}: answer must be 0, 1 or 2`);
        checkL3(`${w}.quiz${i + 1}.why`, q.why, errs, { max: 260 });
      });
      checkL3(`${w}.tip`, ls.tip, errs, { max: 160 });
      if (ls.tryIt) {
        if (!(TRY_ACTIONS as readonly string[]).includes(ls.tryIt.action)) errs.push(`${w}: unknown tryIt action ${ls.tryIt.action}`);
        checkL3(`${w}.tryIt.label`, ls.tryIt.label, errs, { max: 40 });
      }
      if (c.official && !ls.sources?.length) errs.push(`${w}: an official-sources course needs sources on every lesson`);
      for (const s of ls.sources ?? []) if (!/^https:\/\//.test(s.url) || !s.title) errs.push(`${w}: bad source`);
    }
  }
  return errs;
}

export function validateGlossary(terms: Term[]): string[] {
  const errs: string[] = [];
  const seen = new Set<string>();
  for (const t of terms) {
    if (!(GLOSSARY_KEYS as readonly string[]).includes(t.key)) errs.push(`term ${t.key}: not in GLOSSARY_KEYS`);
    if (seen.has(t.key)) errs.push(`term ${t.key}: duplicate`);
    seen.add(t.key);
    checkL3(`term ${t.key}.term`, t.term, errs, { max: 50 });
    checkL3(`term ${t.key}.def`, t.def, errs, { max: 400 });
  }
  for (const k of GLOSSARY_KEYS) if (!seen.has(k)) errs.push(`term ${k}: missing`);
  return errs;
}
