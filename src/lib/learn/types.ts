/**
 * Stage I (Learn): the shape of lessons, courses and the glossary. Content lives in src/lib/learn/content/*.ts
 * and is served by the server in the person's language (it is not bundled into the app).
 *
 * WRITING RULES (every file in content/):
 *  • L3 = the same text in Uzbek, Russian and English.
 *  • Uzbek is written in the familiar Latin alphabet: oʻ and gʻ with ʻ (U+02BB), tutuq belgisi with ʼ (U+02BC),
 *    sh / ch as two letters. It is converted to the new alphabet (ö ğ ş ç) once, when loaded.
 *  • Plain text. **bold** is allowed. A glossary word is marked [[key|shown text]], e.g. [[nasiya|nasiyaga]] —
 *    the key must exist in GLOSSARY_KEYS; the shown text is in that language (any grammatical form).
 *  • No numbers that go out of date (today's deposit rates, prices). Explain how things work and where to check.
 *  • "This is education, not financial advice" is shown by the app — don't repeat it in every lesson.
 */

export interface L3 {
  uz: string;
  ru: string;
  en: string;
}

/** Where a lesson's "Try it" button goes in the app. */
export const TRY_ACTIONS = [
  'method',
  'ratio',
  'kakeibo',
  'payfirst',
  'envelopes',
  'jars',
  'bigcosts',
  'wishes',
  'challenges',
  'debtplan',
  'goal',
  'debt',
  'add',
  'calc-loan',
  'calc-deposit',
  'calc-inflation',
  'calc-save',
  'rates',
  'islamic',
  'insights',
  'settings',
  'pocket',
  'home-edit',
  'glossary',
] as const;
export type TryAction = (typeof TRY_ACTIONS)[number];

export interface Quiz {
  q: L3;
  options: L3[]; // 3 options
  answer: number; // index of the right option (never sent to the app)
  why: L3; // one sentence shown after answering
}

export interface Source {
  title: string; // e.g. "Muslim Board of Uzbekistan — 2026 zakat, fitr and fidya"
  url: string;
  date?: string; // YYYY-MM-DD when published or checked
}

export interface Lesson {
  key: string; // unique, kebab-case, e.g. "save-pay-first"
  minutes: number; // 2 or 3
  title: L3;
  cards: L3[]; // 3–5 cards, each 40–90 words
  quiz: Quiz[]; // exactly 3
  tip: L3; // one short sentence (≤ 140 characters) — used in tips and the Sunday summary
  tryIt?: { action: TryAction; label: L3 };
  sources?: Source[]; // required for facts from official bodies (and every Islamic lesson)
  kids?: boolean; // written for children (simple words)
}

export interface Course {
  key: string;
  icon: string; // an icon name from the app (e.g. "target", "piggy", "trend", "shield", "moon", "users", "star", "percent", "globe")
  title: L3;
  intro: L3; // one sentence
  badge: L3; // the badge name for finishing the course (2–3 words)
  official?: boolean; // built only from official published sources (Islamic course)
  lessons: Lesson[];
}

export interface Term {
  key: string;
  term: L3; // the word itself
  def: L3; // 1–3 sentences
}
