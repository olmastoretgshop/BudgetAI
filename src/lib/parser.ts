/**
 * Free-text money entry parser for Puldon (Russian, Uzbek, English).
 *
 * Turns short messages like "кофе 25к", "taksi 20 ming naqd", "salary $1,200.50"
 * or "вчера обед в ресторане 120 000 сум" into a structured operation.
 *
 * Pure functions only: no I/O, no dependencies, no global state.
 *
 * How a message is processed (see `parseOperation` at the bottom):
 *   1. Normalise whitespace and make a same-length lowercase copy, so every
 *      position found in the lowercase copy is also valid in the original text.
 *   2. Find the account the text refers to (if `accountNames` are given) and
 *      hide it, so digits or currency codes in an account name ("Visa USD")
 *      are not read as the amount.
 *   3. Hide numbers that are never money: phone numbers, card fragments,
 *      times and dates.
 *   4. Scan the remaining numbers and annotate each with its context:
 *      multiplier, currency, sign, quantity unit, percent sign, price preposition.
 *   5. Pick the amount (or report `ambiguous` with the candidates).
 *   6. Resolve the currency, day offset, operation type and category.
 *   7. Build the description from what is left of the original text.
 */

// ============================================================================
// Public types
// ============================================================================

export type Currency = 'UZS' | 'USD' | 'EUR' | 'RUB';

export type ExpenseKey =
  | 'food'
  | 'cafe'
  | 'transport'
  | 'shopping'
  | 'bills'
  | 'health'
  | 'entertainment'
  | 'education'
  | 'home'
  | 'gifts'
  | 'other_expense';

export type IncomeKey =
  | 'salary'
  | 'freelance'
  | 'business'
  | 'bonus'
  | 'gift_income'
  | 'refund'
  | 'investment'
  | 'other_income';

export type CategoryKey = ExpenseKey | IncomeKey;

export interface ParseOk {
  ok: true;
  /** Integer amount in minor units (tiyin / cents): amount × 100, rounded. */
  amountMinor: number;
  currency: Currency;
  /** True if the text named a currency. */
  currencyExplicit: boolean;
  /** Hint only: income words or a leading "+" → 'income'; expense verbs or a leading "-" → 'expense'. */
  type: 'expense' | 'income' | null;
  categoryKey: CategoryKey | null;
  /** Cleaned text, original casing preserved, single spaces; null if nothing is left. */
  description: string | null;
  /** 0 today, -1 yesterday, -2 the day before yesterday. */
  dayOffset: number;
  /** One of `opts.accountNames` if the text refers to it, else null. */
  accountName: string | null;
}

export interface ParseErr {
  ok: false;
  error: 'empty' | 'no_amount' | 'zero' | 'unknown_currency' | 'ambiguous' | 'too_large';
  /** For 'ambiguous': candidate amounts in minor units, sorted descending, unique. */
  candidates?: number[];
  /** For 'unknown_currency': the currency that was named, e.g. 'GBP'. */
  unknownCurrency?: string;
}

export type ParseResult = ParseOk | ParseErr;

export interface ParseOptions {
  /** Currency used when the text names none. Default 'UZS'. */
  defaultCurrency?: Currency;
  /** The user's account names, e.g. ["Naqd pul", "Uzcard", "Humo"]. */
  accountNames?: string[];
}

// ============================================================================
// Limits
// ============================================================================

/** Largest accepted amount, in major units (so'm, dollars, ...). */
const MAX_MAJOR_AMOUNT = 1e12;

/** Numbers at or above this (in major units) look like prices rather than quantities. */
const PRICE_THRESHOLD = 100;

// ============================================================================
// Keyword tables
// ============================================================================
//
// Keyword syntax (used by CATEGORY_KEYWORDS and the internal tables below):
//   - "такси"      matches the whole word only.
//   - "аптек*"     is a stem: matches any word that starts with it
//                  (аптека, аптеке, аптеку, ...). Used for Russian case endings
//                  and Uzbek suffixes.
//   - "oziq ovqat" (with a space) is a phrase: consecutive words, each part
//                  following the two rules above.
// Matching is done on `normalizeUz` output with apostrophes removed, so Uzbek
// is written once in old-Latin form ("sovg'a") and also matches "sovgʻa",
// "sovga" and the new alphabet ("ö" → "o'", "ş" → "sh", "ç" → "ch", "ğ" → "g'").

/** Category keywords in Russian, Uzbek (Latin and Cyrillic) and English. */
export const CATEGORY_KEYWORDS: Record<CategoryKey, string[]> = {
  // ---- Income -------------------------------------------------------------
  salary: [
    'зарплат*', 'зп', 'аванс*', 'оклад*', 'получк*',
    'maosh*', 'oylik*', "ish haqi*",
    'маош*', 'ойлик*', 'иш ҳақи*',
    'salary', 'salaries', 'paycheck*', 'payroll', 'wage', 'wages',
  ],
  freelance: [
    'фриланс*', 'подработк*', 'халтур*',
    'frilans*', 'фрилансер*',
    'freelanc*', 'upwork', 'fiverr', 'kwork',
  ],
  business: [
    'бизнес*', 'продал', 'продала', 'продали', 'продажа', 'продажи', 'продаж', 'выручк*',
    'sotdim', 'sotdik', 'sotildi', 'savdo*', 'tushum*',
    'сотдим', 'савдо*', 'тушум*',
    'business*', 'sold', 'sales', 'revenue',
  ],
  bonus: [
    'бонус*', 'премия', 'премию', 'премии', 'премией',
    'mukofot*', 'мукофот*',
    'bonus*',
  ],
  gift_income: [
    'подарили', 'подарено',
    "sovg'a qilishdi", "sovg'a berishdi", 'hadya qilishdi',
    'совға қилишди',
    'gifted to me',
  ],
  refund: [
    'возврат*', 'вернули', 'вернул', 'кэшбэк*', 'кешбэк*', 'кэшбек*', 'кешбек*', 'компенсац*',
    'qaytarildi', 'qaytarishdi', 'keshbek*',
    'қайтарилди', 'кешбек*',
    'refund*', 'cashback*', 'reimburs*',
  ],
  investment: [
    'дивиденд*', 'инвестиц*',
    'investitsiya*', 'dividend*', 'divident*',
    'инвестиция*',
    'invest*',
  ],
  other_income: [
    'доход*', 'прибыл*',
    'daromad*', 'foyda',
    'даромад*',
    'income', 'profit',
  ],

  // ---- Expense ------------------------------------------------------------
  food: [
    'продукт*', 'еда', 'еды', 'хлеб*', 'молок*', 'мяс*', 'овощ*', 'фрукт*', 'яблок*',
    'яйц*', 'сыр', 'рис', 'сахар*', 'картошк*', 'картофел*', 'супермаркет*', 'корзинк*',
    'oziq-ovqat*', 'oziq ovqat*', 'ovqat*', 'non', 'nonlar', 'sut', "go'sht*", 'sabzavot*',
    'meva*', 'bozor*', 'korzinka*', 'makro',
    'озиқ-овқат*', 'овқат*', 'нон', 'сут', 'гўшт*', 'сабзавот*', 'мева*', 'бозор*',
    'groceries', 'grocery', 'food', 'bread', 'milk', 'meat', 'vegetable*', 'fruit*', 'supermarket*',
  ],
  cafe: [
    'кафе*', 'кофе*', 'кофейн*', 'ресторан*', 'обед*', 'ужин*', 'завтрак*', 'ланч*',
    'бизнес-ланч*', 'бизнес ланч*', 'пицц*', 'бургер*', 'шаурм*', 'суши', 'фастфуд*',
    'столов*', 'чайхан*', 'макдональдс*',
    'kafe*', 'kofe*', 'qahva*', 'restoran*', 'tushlik*', 'nonushta*', 'kechki ovqat*', 'choyxona*',
    'obed*', 'evos', 'kfc',
    'қаҳва*', 'тушлик*', 'нонушта*', 'кечки овқат*', 'чойхона*',
    'cafe*', 'café*', 'coffee*', 'restaurant*', 'lunch*', 'dinner*', 'breakfast*', 'pizza*',
    'burger*', 'starbucks', 'mcdonalds',
  ],
  transport: [
    'такси*', 'метро*', 'автобус*', 'маршрутк*', 'трамва*', 'троллейбус*', 'бензин*',
    'топлив*', 'заправк*', 'метан*', 'пропан*', 'парковк*', 'поезд*', 'электричк*',
    'самолет*', 'самолёт*', 'авиабилет*', 'проезд*', 'каршеринг*', 'самокат*', 'транспорт*',
    'taksi*', 'avtobus*', 'benzin*', 'metan*', 'propan*', 'parkovka*', 'poyezd*', 'samolyot*',
    "yo'l kira*", 'transport*', 'mytaxi',
    'йўл кира*', 'поезд',
    'taxi*', 'metro*', 'bus', 'buses', 'fuel*', 'petrol*', 'parking*', 'train*', 'flight*',
    'uber*', 'yandex go', 'scooter*',
  ],
  shopping: [
    'одежд*', 'обув*', 'магазин*', 'шопинг*', 'покупк*', 'куртк*', 'рубашк*', 'джинс*',
    'кроссовк*', 'платье', 'платья',
    'kiyim*', 'poyabzal*', 'poyafzal*', "do'kon*", 'savdo markaz*', 'uzum market',
    'кийим*', 'пойабзал*', 'пойафзал*', 'дўкон*',
    'clothes', 'clothing', 'shoes', 'shopping', 'store*', 'shop', 'mall*', 'amazon',
    'aliexpress*', 'wildberries', 'ozon',
  ],
  bills: [
    'интернет*', 'свет', 'газ', 'газа', 'электричеств*', 'коммунал*', 'квартплат*', 'жкх',
    'телефон*', 'мобильн*', 'связь', 'сотов*', 'подписк*', 'телевиден*',
    'internet*', 'svet', 'gaz', 'elektr*', 'kommunal*', 'telefon*', 'aloqa', 'suv puli',
    'obuna*', 'beeline', 'ucell', 'uzmobile', 'mobiuz',
    'коммунал*', 'алоқа', 'сув пули', 'обуна*', 'билайн*',
    'electricity', 'utilities', 'utility', 'mobile*', 'phone bill*', 'water bill*',
    'subscription*',
  ],
  health: [
    'аптек*', 'лекарств*', 'таблетк*', 'врач*', 'доктор*', 'больниц*', 'клиник*',
    'поликлиник*', 'стоматолог*', 'зубн*', 'анализ*', 'медицин*', 'витамин*',
    'dorixona*', 'dori', 'dorilar', 'shifokor*', 'kasalxona*', 'klinika*', 'stomatolog*',
    'дорихона*', 'дори', 'шифокор*', 'касалхона*',
    'pharmacy*', 'medicine*', 'doctor*', 'hospital*', 'clinic*', 'dentist*', 'pills',
  ],
  entertainment: [
    'кино*', 'фильм*', 'концерт*', 'театр*', 'игра', 'игры', 'игру', 'развлечен*',
    'боулинг*', 'бильярд*', 'караоке*', 'музе*', 'парк',
    'kino*', 'konsert*', 'teatr*', "o'yin*", 'film*', 'muzey*',
    'ўйин*',
    'movie*', 'cinema*', 'concert*', 'theater*', 'theatre*', 'game', 'games', 'netflix',
    'spotify', 'steam', 'playstation', 'bowling*',
  ],
  education: [
    'курс*', 'книг*', 'учеб*', 'обучен*', 'университет*', 'контракт*', 'школ*',
    'репетитор*', 'урок*', 'тренинг*', 'семинар*',
    'kitob*', 'kurs*', "o'qish*", "ta'lim*", 'maktab*', 'universitet*', 'kontrakt*',
    'repetitor*', 'dars*',
    'китоб*', 'ўқиш*', 'таълим*', 'мактаб*', 'дарс*',
    'book', 'books', 'course*', 'tuition*', 'school*', 'university*', 'lesson*', 'tutor*',
    'udemy', 'coursera',
  ],
  home: [
    'аренд*', 'квартир*', 'мебел*', 'ремонт*', 'хозтовар*', 'посуд*', 'сантехник*',
    'ijara*', 'kvartira*', 'mebel*', "ta'mir*", 'uy',
    'ижара*', 'квартира*', 'мебель*', 'таъмир*', 'уй',
    'rent', 'rental*', 'furniture*', 'apartment*', 'household', 'repair*', 'ikea', 'plumber*',
  ],
  gifts: [
    'подар*', 'цветы', 'цветов', 'букет*', 'день рождения',
    "sovg'a*", 'hadya*', 'gul', 'gullar', "tug'ilgan kun*",
    'совға*', 'ҳадя*', 'гул', 'гуллар', 'туғилган кун*',
    'gift*', 'present', 'presents', 'flowers', 'birthday*',
  ],
  other_expense: ['прочее', 'разное', 'другое', 'boshqa', 'бошқа', 'misc', 'other'],
};

/**
 * Order in which categories win when several match.
 * Income categories come first: "зарплата" must win over anything else.
 * Ties at the same word are first resolved by the longest keyword
 * (so "бизнес-ланч" is cafe, not business).
 */
const CATEGORY_PRIORITY: readonly CategoryKey[] = [
  'salary', 'freelance', 'bonus', 'refund', 'investment', 'gift_income', 'business',
  'health', 'bills', 'education', 'transport', 'cafe', 'food', 'entertainment', 'home',
  'shopping', 'gifts',
  'other_income', 'other_expense',
];

const INCOME_CATEGORIES: ReadonlySet<CategoryKey> = new Set<CategoryKey>([
  'salary', 'freelance', 'business', 'bonus', 'gift_income', 'refund', 'investment', 'other_income',
]);

/** Words that say "this was money in". */
const INCOME_HINTS: readonly string[] = [
  'зарплат*', 'получил', 'получила', 'получили', 'получено', 'заработал', 'заработала',
  'аванс*', 'доход*',
  'maosh*', 'oylik*', 'tushdi', 'маош*', 'ойлик*', 'тушди',
  'salary', 'received', 'earned', 'income',
];

/** Words that say "this was money out". */
const EXPENSE_HINTS: readonly string[] = [
  'потратил', 'потратила', 'потратили', 'потрачено', 'купил', 'купила', 'купили',
  'заплатил', 'заплатила', 'оплатил', 'оплатила', 'расход*',
  'sarfladim', 'sarfladik', "to'ladim", "to'ladik", 'sotib oldim', 'sotib oldik',
  'сарфладим', 'тўладим', 'сотиб олдим',
  'spent', 'paid', 'bought',
];

/** Verbs that carry no description value and are removed from it. */
const FILLER_WORDS: readonly string[] = [
  'потратил', 'потратила', 'потратили', 'потрачено', 'купил', 'купила', 'купили',
  'заплатил', 'заплатила', 'оплатил', 'оплатила', 'получил', 'получила', 'получили',
  'получено', 'заработал', 'заработала',
  'sarfladim', 'sarfladik', "to'ladim", "to'ladik", 'sotib oldim', 'sotib oldik', 'tushdi',
  'сарфладим', 'тўладим', 'сотиб олдим', 'тушди',
  'spent', 'spend', 'paid', 'pay', 'bought', 'buy', 'received', 'earned',
];

/** Relative day words. Longer phrases win ("day before yesterday" over "yesterday"). */
const DAY_WORDS: ReadonlyArray<readonly [string, number]> = [
  ['позавчера', -2], ['day before yesterday', -2], ["o'tgan kuni", -2], ['ўтган куни', -2],
  ['вчера', -1], ['kecha', -1], ['кеча', -1], ['yesterday', -1],
  ['сегодня', 0], ['bugun', 0], ['бугун', 0], ['today', 0],
];

/** Prepositions / conjunctions that make no sense at the start or end of a description. */
const DANGLING_WORDS: ReadonlySet<string> = new Set([
  'на', 'за', 'в', 'во', 'по', 'с', 'со', 'к', 'ко', 'из', 'и', 'для',
  'for', 'on', 'at', 'in', 'to', 'from', 'with', 'and', 'by', 'via',
  'ga', 'га', 'uchun', 'учун', 'va', 'ва', 'dan', 'дан', 'orqali', 'орқали', 'bilan', 'билан',
]);

// ---- Accounts ----------------------------------------------------------------

/** Generic words for cash and the name fragments that identify a cash account. */
const CASH_WORDS: readonly string[] = [
  'наличн*', 'наличк*', 'нал', 'налом', 'налик*', 'naqd*', 'cash', 'нақд*', 'накд*',
];
const CASH_NAME_PARTS: readonly string[] = ['naqd', 'нал', 'cash', 'нақд', 'накд'];

/** Generic words for a bank card and the name fragments that identify a card account. */
const CARD_WORDS: readonly string[] = [
  'карта', 'карты', 'карте', 'карту', 'картой', 'карточк*', 'karta*', 'card', 'карточка',
];
const CARD_NAME_PARTS: readonly string[] = [
  'karta', 'карт', 'card', 'humo', 'хумо', 'visa', 'виза', 'master', 'мастер',
];

/** Words before an account name that belong to it: "на Uzcard", "с карты Humo", "from Visa". */
const ACCOUNT_PREPOSITIONS: ReadonlySet<string> = new Set([
  'на', 'с', 'со', 'из', 'по', 'через', 'from', 'on', 'with', 'via', 'by',
]);
/** Uzbek postpositions after an account name: "Humo orqali", "Uzcard bilan". */
const ACCOUNT_POSTPOSITIONS: ReadonlySet<string> = new Set([
  'orqali', 'орқали', 'bilan', 'билан', 'dan', 'дан',
]);
/** Case endings / suffixes allowed on the last word of an account name ("Uzcarddan", "Humoga"). */
const ACCOUNT_NAME_SUFFIXES: ReadonlySet<string> = new Set([
  'dan', 'ga', 'da', 'ni', 'ning', 'дан', 'га', 'да', 'ни',
  'а', 'у', 'е', 'ы', 'ой', 'ом', 'ю',
]);

// ============================================================================
// Text helpers
// ============================================================================

/**
 * Normalises Uzbek spelling so keyword lists can be written once:
 * lowercase; every apostrophe variant (ʻ ’ ‘ ` ʼ ′ ´) → '; new alphabet → old Latin
 * (ö → o', ğ → g', ş → sh, ç → ch). Other scripts are only lowercased.
 */
export function normalizeUz(text: string): string {
  return text
    .normalize('NFC')
    .toLowerCase()
    .replace(/[\u02BB\u02BC\u2019\u2018\u0060\u2032\u00B4]/g, "'")
    .replace(/ö/g, "o'")
    .replace(/ğ/g, "g'")
    .replace(/ş/g, 'sh')
    .replace(/ç/g, 'ch');
}

/** Comparison key for a word: normalised, apostrophes dropped ("Sovgʻa" → "sovga"). */
function looseKey(word: string): string {
  return normalizeUz(word).replace(/'/g, '');
}

/**
 * Lowercases without changing the string length (characters whose lowercase form
 * is longer, like "İ", are kept as they are), so indexes stay aligned with the original.
 */
function lowerSameLength(text: string): string {
  let out = '';
  for (const ch of text) {
    const lower = ch.toLowerCase();
    out += lower.length === ch.length ? lower : ch;
  }
  return out;
}

interface Span {
  start: number;
  end: number;
}

function overlaps(a: Span, b: Span): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Replaces every character inside the spans with `fill` (length is preserved). */
function blankSpans(text: string, spans: readonly Span[], fill: string): string {
  if (spans.length === 0) return text;
  const chars = text.split('');
  for (const { start, end } of spans) {
    for (let i = Math.max(0, start); i < Math.min(chars.length, end); i++) chars[i] = fill;
  }
  return chars.join('');
}

/** A word of the original text with its position and comparison key. */
interface WordToken extends Span {
  raw: string;
  key: string;
}

/** Letters/digits, optionally joined by an apostrophe or hyphen ("so'm", "oziq-ovqat", "что-то"). */
const WORD_RE =
  /[\p{L}\p{M}\p{N}]+(?:['\u02BB\u02BC\u2019\u2018\u0060\u2032\u00B4-][\p{L}\p{M}\p{N}]+)*/gu;

function tokenizeWords(text: string): WordToken[] {
  const out: WordToken[] = [];
  for (const m of text.matchAll(WORD_RE)) {
    const start = m.index ?? 0;
    out.push({ start, end: start + m[0].length, raw: m[0], key: looseKey(m[0]) });
  }
  return out;
}

/** True if only spaces separate two adjacent word tokens. */
function onlySpacesBetween(text: string, a: WordToken, b: WordToken): boolean {
  return text.slice(a.end, b.start).trim() === '';
}

// ---- Keyword phrase matching ----------------------------------------------------

interface PhrasePart {
  text: string;
  stem: boolean;
}

interface Phrase<T> {
  parts: PhrasePart[];
  /** Total keyword length; the longer keyword wins at the same position. */
  weight: number;
  value: T;
}

function compilePhrase<T>(keyword: string, value: T): Phrase<T> {
  const parts = keyword
    .trim()
    .split(/\s+/)
    .map((p): PhrasePart => {
      const stem = p.endsWith('*');
      return { text: looseKey(stem ? p.slice(0, -1) : p), stem };
    })
    .filter((p) => p.text !== '');
  return { parts, weight: parts.reduce((n, p) => n + p.text.length, 0), value };
}

function compileList<T>(keywords: readonly string[], value: T): Phrase<T>[] {
  return keywords.map((k) => compilePhrase(k, value)).filter((p) => p.parts.length > 0);
}

/** Does `phrase` match the word keys starting at index `i`? (An empty key never matches.) */
function phraseMatchesAt<T>(keys: readonly string[], i: number, phrase: Phrase<T>): boolean {
  if (i + phrase.parts.length > keys.length) return false;
  return phrase.parts.every((part, k) => {
    const key = keys[i + k] ?? '';
    if (key === '') return false;
    return part.stem ? key.startsWith(part.text) : key === part.text;
  });
}

interface PhraseHit<T> {
  /** Index of the first word. */
  index: number;
  /** Number of words covered. */
  length: number;
  value: T;
}

/**
 * Finds keyword phrases in a word list. At each position only the best phrase is
 * kept (most words, then longest keyword); a hit's words are not reused.
 */
function findPhrases<T>(keys: readonly string[], phrases: readonly Phrase<T>[]): PhraseHit<T>[] {
  const hits: PhraseHit<T>[] = [];
  for (let i = 0; i < keys.length; ) {
    let best: Phrase<T> | null = null;
    for (const p of phrases) {
      if (!phraseMatchesAt(keys, i, p)) continue;
      if (
        best === null ||
        p.parts.length > best.parts.length ||
        (p.parts.length === best.parts.length && p.weight > best.weight)
      ) {
        best = p;
      }
    }
    if (best) {
      hits.push({ index: i, length: best.parts.length, value: best.value });
      i += best.parts.length;
    } else {
      i += 1;
    }
  }
  return hits;
}

/** Span in the original text covered by a phrase hit. */
function hitSpan(words: readonly WordToken[], hit: PhraseHit<unknown>): Span {
  const first = words[hit.index];
  const last = words[hit.index + hit.length - 1];
  return { start: first?.start ?? 0, end: last?.end ?? 0 };
}

// Compiled once at module load.
const CATEGORY_PHRASES: Phrase<CategoryKey>[] = CATEGORY_PRIORITY.flatMap((key) =>
  compileList(CATEGORY_KEYWORDS[key], key),
);
const TYPE_PHRASES: Phrase<'income' | 'expense'>[] = [
  ...compileList(INCOME_HINTS, 'income' as const),
  ...compileList(EXPENSE_HINTS, 'expense' as const),
];
const FILLER_PHRASES: Phrase<true>[] = compileList(FILLER_WORDS, true as const);
const DAY_PHRASES: Phrase<number>[] = DAY_WORDS.map(([k, v]) => compilePhrase(k, v));
const CASH_PHRASES: Phrase<'cash'>[] = compileList(CASH_WORDS, 'cash' as const);
const CARD_PHRASES: Phrase<'card'>[] = compileList(CARD_WORDS, 'card' as const);
const DANGLING_KEYS: ReadonlySet<string> = new Set([...DANGLING_WORDS].map(looseKey));
const ACCOUNT_PREP_KEYS: ReadonlySet<string> = new Set([...ACCOUNT_PREPOSITIONS].map(looseKey));
const ACCOUNT_POST_KEYS: ReadonlySet<string> = new Set([...ACCOUNT_POSTPOSITIONS].map(looseKey));

// ============================================================================
// Step 2: accounts
// ============================================================================

interface AccountMatch {
  name: string;
  span: Span;
}

/** Does the account name (as word keys) start at word `i`? Returns the word count or 0. */
function accountNameAt(words: readonly WordToken[], i: number, parts: readonly string[]): number {
  if (i + parts.length > words.length) return 0;
  for (let k = 0; k < parts.length; k++) {
    const key = words[i + k]?.key ?? '';
    const part = parts[k] ?? '';
    const isLast = k === parts.length - 1;
    if (key === part) continue;
    // The last word may carry a case ending: "Uzcarddan", "Humoga", "Карте".
    if (isLast && key.startsWith(part) && ACCOUNT_NAME_SUFFIXES.has(key.slice(part.length))) continue;
    return 0;
  }
  return parts.length;
}

/** Extends an account mention to the preposition before it and the postposition after it. */
function extendAccountSpan(text: string, words: readonly WordToken[], first: number, last: number): Span {
  let s = first;
  let e = last;
  const before = (idx: number): WordToken | null => {
    const w = words[idx - 1];
    const cur = words[idx];
    return w && cur && onlySpacesBetween(text, w, cur) ? w : null;
  };
  // "с карты Humo": a generic card/cash word right before the name belongs to it.
  const prevWord = before(s);
  if (
    prevWord &&
    (CARD_PHRASES.some((p) => phraseMatchesAt([prevWord.key], 0, p)) ||
      CASH_PHRASES.some((p) => phraseMatchesAt([prevWord.key], 0, p)))
  ) {
    s -= 1;
  }
  const prep = before(s);
  if (prep && ACCOUNT_PREP_KEYS.has(prep.key)) s -= 1;
  const next = words[e + 1];
  const cur = words[e];
  if (next && cur && onlySpacesBetween(text, cur, next) && ACCOUNT_POST_KEYS.has(next.key)) e += 1;
  return { start: words[s]?.start ?? 0, end: words[e]?.end ?? 0 };
}

/**
 * Finds the account the text refers to: first by its full name (longest names first),
 * then by a generic word ("наличными", "naqd", "card") that maps to exactly one account.
 */
function findAccount(text: string, words: readonly WordToken[], accountNames: readonly string[]): AccountMatch | null {
  const named = accountNames
    .map((name) => ({ name, parts: tokenizeWords(name).map((w) => w.key) }))
    .filter((a) => a.parts.length > 0)
    .sort((a, b) => b.parts.length - a.parts.length || b.parts.join('').length - a.parts.join('').length);

  for (const acc of named) {
    for (let i = 0; i < words.length; i++) {
      const n = accountNameAt(words, i, acc.parts);
      if (n > 0) return { name: acc.name, span: extendAccountSpan(text, words, i, i + n - 1) };
    }
  }

  const keyOf = (name: string): string => looseKey(name);
  const cashAccounts = accountNames.filter((n) => CASH_NAME_PARTS.some((p) => keyOf(n).includes(p)));
  const cardAccounts = accountNames.filter((n) => CARD_NAME_PARTS.some((p) => keyOf(n).includes(p)));
  const keys = words.map((w) => w.key);
  for (let i = 0; i < words.length; i++) {
    const isCash = CASH_PHRASES.some((p) => phraseMatchesAt(keys, i, p));
    const isCard = !isCash && CARD_PHRASES.some((p) => phraseMatchesAt(keys, i, p));
    const pool = isCash ? cashAccounts : isCard ? cardAccounts : [];
    const only = pool.length === 1 ? pool[0] : undefined;
    if (only !== undefined) return { name: only, span: extendAccountSpan(text, words, i, i) };
  }
  return null;
}

// ============================================================================
// Step 3: numbers that are never the amount
// ============================================================================

/** Phone numbers: "+998901234567", "+998 90 123 45 67", "+7 (912) 345-67-89", "90-123-45-67". */
const PHONE_RES: readonly RegExp[] = [
  /\+\d{10,15}(?!\d)/g,
  /\+\d{1,3}[ -]?\(?\d{2,3}\)?[ -]?\d{3}[ -]?\d{2}[ -]?\d{2}(?!\d)/g,
  /(?<![\d+])\(?\d{2,3}\)?[ -]?\d{3}-\d{2}-\d{2}(?!\d)/g,
];

/** Card fragments: "*1234", "**** 1234", "•• 1234", "xxxx 1234". */
const CARD_FRAGMENT_RE = /(?:[*•]+|(?<!\p{L})x{4}) ?\d{4}(?!\d)/gu;

/** Times: "18:30", "9:05". */
const TIME_RE = /(?<!\d)(?:[01]?\d|2[0-3]):[0-5]\d(?!\d)/g;

/** Full dates: "15.11.2026", "15/11/26", "15-11-2026" (validated), and ISO "2026-11-15". */
const FULL_DATE_RE = /(?<!\d)(\d{1,2})[./-](\d{1,2})[./-](?:\d{4}|\d{2})(?!\d)/g;
const ISO_DATE_RE = /(?<!\d)\d{4}-\d{2}-\d{2}(?!\d)/g;
/** Short slash dates: "15/11" (validated). */
const SLASH_DATE_RE = /(?<!\d)(\d{1,2})\/(\d{1,2})(?!\d)/g;

function isDayMonth(day: string | undefined, month: string | undefined): boolean {
  const d = Number(day);
  const m = Number(month);
  return d >= 1 && d <= 31 && m >= 1 && m <= 12;
}

function collectSpans(text: string, re: RegExp, accept: (m: RegExpMatchArray) => boolean = () => true): Span[] {
  const out: Span[] = [];
  for (const m of text.matchAll(re)) {
    if (!accept(m)) continue;
    const start = m.index ?? 0;
    out.push({ start, end: start + m[0].length });
  }
  return out;
}

function findPhoneNumbers(text: string): Span[] {
  return PHONE_RES.flatMap((re) => collectSpans(text, re));
}

function findCardFragments(text: string): Span[] {
  return collectSpans(text, CARD_FRAGMENT_RE);
}

function findTimesAndDates(text: string): Span[] {
  return [
    ...collectSpans(text, TIME_RE),
    ...collectSpans(text, FULL_DATE_RE, (m) => isDayMonth(m[1], m[2])),
    ...collectSpans(text, ISO_DATE_RE),
    ...collectSpans(text, SLASH_DATE_RE, (m) => isDayMonth(m[1], m[2])),
  ];
}

// ============================================================================
// Step 4: currencies
// ============================================================================

interface CurrencyDef {
  /** Known currency, or null for a currency we do not support. */
  code: Currency | null;
  /** ISO code reported for an unsupported currency (null: report the matched text). */
  iso?: string;
  /** Regex source, matched against lowercased text. */
  re: string;
  /** Word tokens need word boundaries; symbols do not. */
  word: boolean;
  /** Also an ordinary word ("sum", "сом" = catfish): only trusted right next to a number. */
  ambiguous?: boolean;
}

const APOS = "['\\u02BB\\u02BC\\u2019\\u2018\\u0060\\u2032\\u00B4]";
const UZ_SUFFIX = '(?:ga|lik|dan|lar)?';

const CURRENCY_DEFS: readonly CurrencyDef[] = [
  // UZS. "сум"/"сўм" are Uzbek so'm; "сумма" (= "amount") is deliberately not matched.
  { code: 'UZS', re: 'uzs', word: true },
  { code: 'UZS', re: 'сўм(?:лар|га|дан|лик)?|сум(?:ов)?|сумм', word: true },
  { code: 'UZS', re: `so${APOS}m${UZ_SUFFIX}|söm${UZ_SUFFIX}`, word: true },
  { code: 'UZS', re: `som${UZ_SUFFIX}|sum`, word: true, ambiguous: true },
  // USD
  { code: 'USD', re: 'usd', word: true },
  { code: 'USD', re: String.raw`\$`, word: false },
  { code: 'USD', re: String.raw`dollar(?:s|lar)?|доллар\p{L}*|долл\.?|bucks?|бакс\p{L}*`, word: true },
  // EUR
  { code: 'EUR', re: 'eur', word: true },
  { code: 'EUR', re: '€', word: false },
  { code: 'EUR', re: 'euros?|евро|yevro', word: true },
  // RUB
  { code: 'RUB', re: 'rub', word: true },
  { code: 'RUB', re: '₽', word: false },
  { code: 'RUB', re: String.raw`руб\.?|рубл\p{L}*|rubl\p{L}*|rubles?`, word: true },
  // Currencies Puldon does not support: must produce `unknown_currency`, never silent UZS.
  { code: null, iso: 'GBP', re: '£', word: false },
  { code: null, iso: 'JPY', re: '¥', word: false },
  { code: null, iso: 'KZT', re: '₸', word: false },
  { code: null, iso: 'TRY', re: '₺', word: false },
  { code: null, iso: 'KRW', re: '₩', word: false },
  { code: null, iso: 'INR', re: '₹', word: false },
  { code: null, iso: 'AZN', re: '₼', word: false },
  { code: null, iso: 'UAH', re: '₴', word: false },
  { code: null, iso: 'GBP', re: String.raw`фунт\p{L}*|pounds?`, word: true, ambiguous: true },
  { code: null, iso: 'KZT', re: 'тенге|tenge', word: true },
  { code: null, iso: 'TRY', re: 'лир[аыу]?|liras?', word: true, ambiguous: true },
  { code: null, iso: 'CNY', re: String.raw`юан\p{L}*|yuan`, word: true },
  { code: null, iso: 'JPY', re: '[ий]ен[аыу]?|yen', word: true, ambiguous: true },
  { code: null, iso: 'AED', re: String.raw`dirhams?|дирхам\p{L}*`, word: true },
  // Kyrgyz som in Cyrillic. Uzbek "сўм"/"сум" are UZS (above).
  { code: null, iso: 'KGS', re: 'сом(?:а|ов|ы)?', word: true, ambiguous: true },
  { code: null, re: String.raw`manats?|манат\p{L}*`, word: true },
  { code: null, iso: 'UAH', re: String.raw`гривн\p{L}*|hryvnias?`, word: true },
];

/** Real ISO codes of currencies we do not support (flagged when written next to a number). */
const UNSUPPORTED_ISO_CODES: ReadonlySet<string> = new Set([
  'GBP', 'JPY', 'CNY', 'KZT', 'KGS', 'TJS', 'TMT', 'AZN', 'AMD', 'GEL', 'BYN', 'UAH', 'TRY',
  'AED', 'SAR', 'QAR', 'KWD', 'BHD', 'OMR', 'INR', 'PKR', 'AFN', 'IRR', 'KRW', 'CHF', 'CAD',
  'AUD', 'NZD', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'HUF', 'RON', 'BGN', 'ILS', 'EGP', 'THB',
  'VND', 'IDR', 'MYR', 'SGD', 'HKD', 'BRL', 'MXN', 'ZAR', 'TWD', 'PHP',
]);
/** ISO codes that are also ordinary words: only flagged when written in capitals. */
const WORDLIKE_ISO_CODES: ReadonlySet<string> = new Set(['TRY', 'PHP']);

const NOT_WORD_BEFORE = String.raw`(?<![\p{L}\p{N}])`;
const NOT_WORD_AFTER = String.raw`(?![\p{L}\p{N}])`;

interface CompiledCurrency {
  def: CurrencyDef;
  /** Currency right after a position: "25000 сум", "50$". */
  after: RegExp;
  /** Currency right before a position: "$50", "USD 50". */
  before: RegExp;
  /** Anywhere in the text. */
  anywhere: RegExp;
}

const COMPILED_CURRENCIES: readonly CompiledCurrency[] = CURRENCY_DEFS.map((def) => {
  const pre = def.word ? NOT_WORD_BEFORE : '';
  const post = def.word ? NOT_WORD_AFTER : '';
  return {
    def,
    after: new RegExp(`^ *(?:${def.re})${post}`, 'u'),
    before: new RegExp(`${pre}(?:${def.re}) *$`, 'u'),
    anywhere: new RegExp(`${pre}(?:${def.re})${post}`, 'gu'),
  };
});

const ISO_AFTER_RE = /^ *([a-z]{3})(?![\p{L}\p{N}])/u;
const ISO_BEFORE_RE = /(?<![\p{L}\p{N}])([a-z]{3}) *$/u;
const ISO_ANYWHERE_RE = /(?<![\p{L}\p{N}])[a-z]{3}(?![\p{L}\p{N}])/gu;

interface CurrencyHit extends Span {
  /** Known currency, or null for an unsupported one. */
  code: Currency | null;
  /** What to report for an unsupported currency. */
  label: string;
  ambiguous: boolean;
}

function hitFromDef(def: CurrencyDef, start: number, end: number, src: string): CurrencyHit {
  return {
    start,
    end,
    code: def.code,
    label: def.code ?? def.iso ?? src.slice(start, end).trim(),
    ambiguous: def.ambiguous === true,
  };
}

/** An unsupported ISO code, e.g. "GBP" (any case) or "TRY" (capitals only). */
function isUnsupportedIsoCode(raw: string): boolean {
  const upper = raw.toUpperCase();
  if (!UNSUPPORTED_ISO_CODES.has(upper)) return false;
  return raw === upper || !WORDLIKE_ISO_CODES.has(upper);
}

/** Currency token directly after `pos` (spaces allowed). */
function currencyAfter(scan: string, src: string, pos: number): CurrencyHit | null {
  const rest = scan.slice(pos);
  for (const c of COMPILED_CURRENCIES) {
    const m = c.after.exec(rest);
    if (m) {
      const lead = m[0].length - m[0].trimStart().length;
      return hitFromDef(c.def, pos + lead, pos + m[0].length, src);
    }
  }
  const iso = ISO_AFTER_RE.exec(rest);
  if (iso) {
    const start = pos + iso[0].length - 3;
    const raw = src.slice(start, start + 3);
    if (isUnsupportedIsoCode(raw)) {
      return { start, end: start + 3, code: null, label: raw.toUpperCase(), ambiguous: false };
    }
  }
  return null;
}

/** Currency token directly before `pos` (spaces allowed); ambiguous words are skipped. */
function currencyBefore(scan: string, src: string, pos: number): CurrencyHit | null {
  const rest = scan.slice(0, pos);
  for (const c of COMPILED_CURRENCIES) {
    // "купил сома 50000" is a catfish, not Kyrgyz som: ambiguous words only count after a number.
    if (c.def.ambiguous) continue;
    const m = c.before.exec(rest);
    if (m) {
      const start = m.index;
      return hitFromDef(c.def, start, start + m[0].trimEnd().length, src);
    }
  }
  const iso = ISO_BEFORE_RE.exec(rest);
  if (iso) {
    const start = iso.index;
    const raw = src.slice(start, start + 3);
    if (isUnsupportedIsoCode(raw)) {
      return { start, end: start + 3, code: null, label: raw.toUpperCase(), ambiguous: false };
    }
  }
  return null;
}

/** Every unambiguous currency mention in the text (used when the amount has none attached). */
function findCurrencyMentions(scan: string, src: string): CurrencyHit[] {
  const hits: CurrencyHit[] = [];
  for (const c of COMPILED_CURRENCIES) {
    if (c.def.ambiguous) continue;
    for (const m of scan.matchAll(c.anywhere)) {
      const start = m.index ?? 0;
      const hit = hitFromDef(c.def, start, start + m[0].length, src);
      if (!hits.some((h) => overlaps(h, hit))) hits.push(hit);
    }
  }
  for (const m of scan.matchAll(ISO_ANYWHERE_RE)) {
    const start = m.index ?? 0;
    const raw = src.slice(start, start + 3);
    // Away from a number only capital codes count ("GBP"), never ordinary words.
    if (raw === raw.toUpperCase() && isUnsupportedIsoCode(raw)) {
      const hit: CurrencyHit = { start, end: start + 3, code: null, label: raw, ambiguous: false };
      if (!hits.some((h) => overlaps(h, hit))) hits.push(hit);
    }
  }
  return hits;
}

// ============================================================================
// Step 5: number candidates
// ============================================================================

/**
 * A number literal. A separator followed by exactly 3 digits is a thousands separator,
 * otherwise it is decimal. Space-like separators only join groups of exactly 3 digits
 * after a 1–3 digit head ("2 500" = 2500, but "2 25000" is two numbers).
 */
const NUMBER_RE = /(?<!\d)(?:\d{1,3}(?:[ .,'\u2019]\d{3})+(?!\d)(?:[.,]\d+)?|\d+(?:[.,]\d+)?)(?!\d)/g;

/** Multipliers written after a number, attached or after a space. */
const MULTIPLIERS: ReadonlyArray<readonly [string, number]> = [
  [String.raw`млрд\.?|миллиард(?:ов|а)?|mlrd\.?|milliard\p{L}*|billions?|bn`, 1e9],
  [String.raw`млн\.?|миллион(?:ов|а)?|mln\.?|millions?|mio`, 1e6],
  // "k"/"к" only as a separate token: "25k", "25 к", never "кофе", "кг", "km".
  [String.raw`тыс(?:яч[аи]?)?\.?|ming|минг|thousands?|k|к`, 1e3],
];
const MULTIPLIER_RES: ReadonlyArray<readonly [RegExp, number]> = MULTIPLIERS.map(([re, factor]) => [
  new RegExp(`^ *(?:${re})${NOT_WORD_AFTER}`, 'u'),
  factor,
]);

/** Quantity units after a number: "1.5 кг", "2 шт", "10 ta", "3x", "5 km", "2 дня". */
const UNIT_AFTER_RE = new RegExp(
  '^ *-?(?:' +
    [
      'кг', 'kg', 'гр', 'gr', 'г', 'g', 'мл', 'ml', String.raw`литр\p{L}*`, String.raw`litr\p{L}*`, 'л', 'l',
      String.raw`шт\.?`, String.raw`штук\p{L}*`, String.raw`dona\p{L}*`, 'tadan', 'ta', 'та',
      'pcs', 'pieces?', 'km', 'км', 'см', 'sm', 'м', 'x', '×', 'х',
      'дн', 'день', 'дня', 'дней', String.raw`час\p{L}*`, String.raw`минут\p{L}*`, 'min',
      String.raw`kun\p{L}*`, String.raw`soat\p{L}*`, String.raw`daqiqa\p{L}*`, 'days?', 'hours?',
      String.raw`месяц\p{L}*`, String.raw`недел\p{L}*`, 'лет', 'года?', 'годов',
      String.raw`yil\p{L}*`, 'years?', 'months?', 'weeks?', String.raw`hafta\p{L}*`,
      String.raw`человек\p{L}*`, 'чел', String.raw`kishi\p{L}*`, 'people', 'persons?',
    ].join('|') +
    `)${NOT_WORD_AFTER}`,
  'u',
);
/** "x2", "×3": a quantity written as a multiplication sign glued to the number. */
const TIMES_BEFORE_RE = /(?<![\p{L}\p{N}])[x×х]$/u;
const PERCENT_AFTER_RE = /^ *%/;
/** Number glued to a preceding letter: "iPhone15", "A4" (weak candidate). */
const LETTER_BEFORE_RE = /\p{L}$/u;
/** "15.11" with a plausible day and month: probably a date (weak candidate). */
const SHORT_DATE_RE = /^(\d{1,2})\.(\d{2})$/;
/** A sign right before the number (or its currency): "-25000", "- 25 000", "+500k". */
const SIGN_BEFORE_RE = /(?:^|[\s(])([+\-\u2212\u2013]) *$/;
/** A price preposition right before the number: "за 25000", "по 5000", "for $5". */
const PRICE_BEFORE_RE = /(?<![\p{L}\p{N}])(?:за|по|for) *$/u;
/** Uzbek dative right after the amount: "25000ga", "25000-ga". */
const PRICE_AFTER_RE = /^-?(?:ga|га)(?![\p{L}\p{N}])/u;

interface NumberCandidate {
  /** Digits span. */
  start: number;
  end: number;
  multiplier: number;
  /** End of the multiplier (or of the digits). */
  multEnd: number;
  currency: CurrencyHit | null;
  sign: '+' | '-' | null;
  /** The whole amount phrase: price preposition, sign, currency, digits, multiplier, currency. */
  span: Span;
  /** Never the amount: quantity, percentage, "x2". */
  excluded: boolean;
  /** Only the amount if nothing better exists: "A4", "15.11". */
  weak: boolean;
  /** Preceded by "за"/"по"/"for" or followed by Uzbek "-ga". */
  priceMarked: boolean;
  major: number;
  minor: number;
}

/** Splits a literal into integer and fraction digits using the separator rules. */
function parseNumberLiteral(raw: string): { int: string; frac: string } {
  // Spaces and apostrophes are always thousands separators.
  const s = raw.replace(/[ '\u2019]/g, '');
  const seps = [...s.matchAll(/[.,]/g)].map((m) => m.index ?? 0);
  const last = seps.at(-1);
  if (last === undefined) return { int: s, frac: '' };
  const kinds = new Set(seps.map((i) => s[i]));
  const digitsAfterLast = s.length - last - 1;
  // Mixed "1.250,50" / "1,250.50": the last separator is decimal.
  // A single separator is decimal unless exactly 3 digits follow ("25,5" vs "25,000").
  // A leading "0" never starts a thousands group ("0.001" is decimal).
  const lastIsDecimal =
    kinds.size > 1 || (seps.length === 1 && (digitsAfterLast !== 3 || s.slice(0, last) === '0'));
  if (!lastIsDecimal) return { int: s.replace(/[.,]/g, ''), frac: '' };
  return { int: s.slice(0, last).replace(/[.,]/g, ''), frac: s.slice(last + 1) };
}

/** Major and minor amounts, computed from the digits to avoid float drift ("12.99" → 1299). */
function toAmounts(int: string, frac: string, multiplier: number): { major: number; minor: number } {
  const scale = 10 ** frac.length;
  const digits = Number(`${int}${frac}` || '0');
  return {
    major: (digits * multiplier) / scale,
    minor: Math.round((digits * multiplier * 100) / scale),
  };
}

function findMultiplier(scan: string, end: number): { factor: number; end: number } {
  const rest = scan.slice(end);
  for (const [re, factor] of MULTIPLIER_RES) {
    const m = re.exec(rest);
    if (m) return { factor, end: end + m[0].length };
  }
  return { factor: 1, end };
}

/** Scans the (masked) text for numbers and annotates each with its context. */
function scanNumbers(scan: string, src: string): NumberCandidate[] {
  const list: NumberCandidate[] = [];
  for (const m of scan.matchAll(NUMBER_RE)) {
    const raw = m[0];
    const start = m.index ?? 0;
    const end = start + raw.length;
    const before = scan.slice(0, start);
    const after = scan.slice(end);
    const excluded = UNIT_AFTER_RE.test(after) || PERCENT_AFTER_RE.test(after) || TIMES_BEFORE_RE.test(before);
    const mult = excluded ? { factor: 1, end } : findMultiplier(scan, end);
    const { int, frac } = parseNumberLiteral(raw);
    const { major, minor } = toAmounts(int, frac, mult.factor);
    const short = SHORT_DATE_RE.exec(raw);
    list.push({
      start,
      end,
      multiplier: mult.factor,
      multEnd: mult.end,
      currency: null,
      sign: null,
      span: { start, end: mult.end },
      excluded,
      weak: LETTER_BEFORE_RE.test(before) || (short !== null && isDayMonth(short[1], short[2])),
      priceMarked: false,
      major,
      minor,
    });
  }
  attachCurrencies(list, scan, src);
  for (const c of list) annotateContext(c, scan);
  return list;
}

/**
 * Attaches currency tokens to numbers. A token right after a number belongs to it
 * ("50$ за такси"); only then are tokens right before a number considered ("$50"),
 * and a token is never shared by two numbers.
 */
function attachCurrencies(list: NumberCandidate[], scan: string, src: string): void {
  const used: Span[] = [];
  for (const c of list) {
    if (c.excluded) continue;
    const hit = currencyAfter(scan, src, c.multEnd);
    if (hit) {
      c.currency = hit;
      used.push(hit);
    }
  }
  for (const c of list) {
    if (c.excluded || c.currency) continue;
    const hit = currencyBefore(scan, src, c.start);
    if (hit && !used.some((u) => overlaps(u, hit))) {
      c.currency = hit;
      used.push(hit);
    }
  }
}

/** Sign, price preposition, full span and weakness of one candidate. */
function annotateContext(c: NumberCandidate, scan: string): void {
  const cur = c.currency;
  let start = cur && cur.end <= c.start ? cur.start : c.start;
  let end = Math.max(c.multEnd, cur && cur.start >= c.start ? cur.end : 0);

  const sign = SIGN_BEFORE_RE.exec(scan.slice(0, start));
  if (sign) {
    c.sign = sign[1] === '+' ? '+' : '-';
    start = sign.index + sign[0].search(/[+\-\u2212\u2013]/);
  }
  const price = PRICE_BEFORE_RE.exec(scan.slice(0, start));
  if (price) {
    c.priceMarked = true;
    start = price.index;
  }
  const dative = PRICE_AFTER_RE.exec(scan.slice(end));
  if (dative) {
    c.priceMarked = true;
    end += dative[0].length;
  }
  c.span = { start, end };
  // A currency or multiplier makes it money, whatever else it looks like.
  if (cur || c.multiplier !== 1) c.weak = false;
}

function isStrong(c: NumberCandidate): boolean {
  return c.currency !== null || c.multiplier !== 1;
}

type AmountPick =
  | { kind: 'none' }
  | { kind: 'ambiguous'; candidates: number[] }
  | { kind: 'one'; candidate: NumberCandidate };

/**
 * Chooses the amount among the candidates:
 *   1. drop excluded numbers; prefer non-weak ones;
 *   2. exactly one with a currency or multiplier → it (several → choose among those);
 *   3. a single remaining number → it;
 *   4. exactly one after a price preposition ("за", "по", "for", "-ga") → it;
 *   5. exactly one ≥ 100 while the others are smaller (quantities) → it;
 *   6. otherwise ambiguous.
 */
function pickAmount(all: readonly NumberCandidate[]): AmountPick {
  const usable = all.filter((c) => !c.excluded);
  let pool = usable.filter((c) => !c.weak);
  if (pool.length === 0) pool = usable;
  if (pool.length === 0) return { kind: 'none' };

  const one = (c: NumberCandidate | undefined): AmountPick | null => (c ? { kind: 'one', candidate: c } : null);
  const strong = pool.filter(isStrong);
  if (strong.length === 1) return one(strong[0]) ?? { kind: 'none' };
  if (strong.length > 1) pool = strong;
  if (pool.length === 1) return one(pool[0]) ?? { kind: 'none' };

  const priced = pool.filter((c) => c.priceMarked);
  if (priced.length === 1) return one(priced[0]) ?? { kind: 'none' };

  const big = pool.filter((c) => c.major >= PRICE_THRESHOLD);
  if (big.length === 1) return one(big[0]) ?? { kind: 'none' };

  const candidates = [...new Set(pool.map((c) => c.minor))].sort((a, b) => b - a);
  // The same value written twice is not a real ambiguity.
  if (candidates.length === 1) return one(pool[0]) ?? { kind: 'none' };
  return { kind: 'ambiguous', candidates };
}

// ============================================================================
// Step 6: day offset, type, category
// ============================================================================

function findDayOffset(words: readonly WordToken[], keys: readonly string[]): { offset: number; spans: Span[] } {
  const hits = findPhrases(keys, DAY_PHRASES);
  const first = hits[0];
  return { offset: first ? first.value : 0, spans: hits.map((h) => hitSpan(words, h)) };
}

/** First income/expense hint word in the text, if any. */
function findTypeHint(keys: readonly string[]): 'income' | 'expense' | null {
  return findPhrases(keys, TYPE_PHRASES)[0]?.value ?? null;
}

/** Highest-priority category among the keyword hits. */
function findCategory(keys: readonly string[]): CategoryKey | null {
  let best: CategoryKey | null = null;
  for (const hit of findPhrases(keys, CATEGORY_PHRASES)) {
    if (best === null || CATEGORY_PRIORITY.indexOf(hit.value) < CATEGORY_PRIORITY.indexOf(best)) {
      best = hit.value;
    }
  }
  return best;
}

/** Gifts flip between expense and income with the operation type. */
function alignGiftCategory(category: CategoryKey | null, type: 'income' | 'expense' | null): CategoryKey | null {
  if (category === 'gifts' && type === 'income') return 'gift_income';
  if (category === 'gift_income' && type === 'expense') return 'gifts';
  return category;
}

// ============================================================================
// Step 7: description
// ============================================================================

/**
 * Strips punctuation at both ends of a piece; keeps inner "-", "'", ":" and ".",
 * a trailing "%" and a leading "+" before digits (phone numbers).
 */
function trimPunctuation(piece: string): string {
  return piece.replace(/^(?:(?!\+\d)[^\p{L}\p{N}])+/u, '').replace(/[^\p{L}\p{N}%]+$/u, '');
}

function buildDescription(src: string, removals: readonly Span[]): string | null {
  const pieces = blankSpans(src, removals, ' ')
    .split(' ')
    .map(trimPunctuation)
    .filter((p) => p !== '');
  while (pieces.length > 0 && DANGLING_KEYS.has(looseKey(pieces[0] ?? ''))) pieces.shift();
  while (pieces.length > 0 && DANGLING_KEYS.has(looseKey(pieces[pieces.length - 1] ?? ''))) pieces.pop();
  return pieces.length > 0 ? pieces.join(' ') : null;
}

// ============================================================================
// Entry point
// ============================================================================

/**
 * Parses a short free-text money entry.
 *
 * @example parseOperation('потратил 25к на кофе')
 *   // → { ok: true, amountMinor: 2500000, currency: 'UZS', categoryKey: 'cafe', description: 'кофе', ... }
 * @example parseOperation('кофе 25000 GBP')
 *   // → { ok: false, error: 'unknown_currency', unknownCurrency: 'GBP' }
 */
export function parseOperation(text: string, opts: ParseOptions = {}): ParseResult {
  if (typeof text !== 'string' || text.trim() === '') return { ok: false, error: 'empty' };

  // 1. Every whitespace (incl. U+00A0, U+202F) becomes a plain space; `lower` keeps positions.
  const src = text.normalize('NFC').replace(/\s/g, ' ');
  const lower = lowerSameLength(src);
  const words = tokenizeWords(src);

  // 2. Account, hidden from number and currency scanning.
  const account = findAccount(src, words, opts.accountNames ?? []);

  // 3. Numbers that are never money.
  const cardFragments = findCardFragments(lower);
  const masks: Span[] = [
    ...(account ? [account.span] : []),
    ...findPhoneNumbers(lower),
    ...cardFragments,
    ...findTimesAndDates(lower),
  ];
  const scan = blankSpans(lower, masks, '#');

  // 4–5. Candidates and the amount.
  const pick = pickAmount(scanNumbers(scan, src));
  if (pick.kind === 'none') return { ok: false, error: 'no_amount' };
  if (pick.kind === 'ambiguous') return { ok: false, error: 'ambiguous', candidates: pick.candidates };
  const amount = pick.candidate;

  // 6. Currency: the one attached to the amount, else a single unambiguous mention, else default.
  const mentions = findCurrencyMentions(scan, src).filter((h) => !overlaps(h, amount.span));
  let currency: Currency = opts.defaultCurrency ?? 'UZS';
  let currencyExplicit = false;
  if (amount.currency) {
    if (amount.currency.code === null) {
      return { ok: false, error: 'unknown_currency', unknownCurrency: amount.currency.label };
    }
    currency = amount.currency.code;
    currencyExplicit = true;
  } else {
    const known = [...new Set(mentions.flatMap((h) => (h.code ? [h.code] : [])))];
    const unknown = mentions.find((h) => h.code === null);
    const onlyKnown = known.length === 1 ? known[0] : undefined;
    if (onlyKnown !== undefined) {
      currency = onlyKnown;
      currencyExplicit = true;
    } else if (known.length === 0 && unknown) {
      return { ok: false, error: 'unknown_currency', unknownCurrency: unknown.label };
    }
  }

  if (amount.major > MAX_MAJOR_AMOUNT || !Number.isFinite(amount.major)) return { ok: false, error: 'too_large' };
  if (amount.minor === 0) return { ok: false, error: 'zero' };

  // Words inside the amount phrase or the account mention do not count as keywords.
  const blocked: Span[] = [amount.span, ...(account ? [account.span] : [])];
  const keys = words.map((w) => (blocked.some((b) => overlaps(b, w)) ? '' : w.key));

  const day = findDayOffset(words, keys);

  // Type: sign of the amount (or of the whole text), then hint words, then the category.
  const leadingSign = /^ *([+\-\u2212\u2013])/.exec(src)?.[1];
  const sign = amount.sign ?? (leadingSign === undefined ? null : leadingSign === '+' ? '+' : '-');
  let category = findCategory(keys);
  let type: 'income' | 'expense' | null =
    sign === '+' ? 'income' : sign === '-' ? 'expense' : findTypeHint(keys);
  if (type === null && category !== null && INCOME_CATEGORIES.has(category)) type = 'income';
  category = alignGiftCategory(category, type);

  // 7. Description: everything that is not amount, account, date word, filler verb or currency.
  const fillers = findPhrases(keys, FILLER_PHRASES).map((h) => hitSpan(words, h));
  const removals: Span[] = [
    amount.span,
    ...(account ? [account.span] : []),
    ...cardFragments,
    ...day.spans,
    ...fillers,
    ...mentions,
  ];

  return {
    ok: true,
    amountMinor: amount.minor,
    currency,
    currencyExplicit,
    type,
    categoryKey: category,
    description: buildDescription(src, removals),
    dayOffset: day.offset,
    accountName: account ? account.name : null,
  };
}
