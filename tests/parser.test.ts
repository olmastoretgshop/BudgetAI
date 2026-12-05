import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseOperation,
  normalizeUz,
  CATEGORY_KEYWORDS,
  type CategoryKey,
  type Currency,
  type ParseErr,
  type ParseOk,
  type ParseOptions,
} from '../src/lib/parser';

/** Parses and asserts success, returning the narrowed result. */
function ok(text: string, opts?: ParseOptions): ParseOk {
  const r = parseOperation(text, opts);
  if (!r.ok) assert.fail(`expected ok for ${JSON.stringify(text)}, got ${JSON.stringify(r)}`);
  return r;
}

/** Parses and asserts failure with the given error code. */
function err(text: string, error: ParseErr['error'], opts?: ParseOptions): ParseErr {
  const r = parseOperation(text, opts);
  if (r.ok) assert.fail(`expected ${error} for ${JSON.stringify(text)}, got ${JSON.stringify(r)}`);
  assert.equal(r.error, error, `error for ${JSON.stringify(text)}`);
  return r;
}

interface Expect {
  amountMinor: number;
  currency?: Currency;
  categoryKey?: CategoryKey | null;
  description?: string | null;
  type?: 'income' | 'expense' | null;
  dayOffset?: number;
}

/** Asserts every field given in `e` (missing fields are not checked). */
function expectOk(text: string, e: Expect, opts?: ParseOptions): ParseOk {
  const r = ok(text, opts);
  const label = JSON.stringify(text);
  assert.equal(r.amountMinor, e.amountMinor, `amountMinor for ${label}`);
  assert.ok(Number.isInteger(r.amountMinor), `integer amount for ${label}`);
  if (e.currency !== undefined) assert.equal(r.currency, e.currency, `currency for ${label}`);
  if (e.categoryKey !== undefined) assert.equal(r.categoryKey, e.categoryKey, `category for ${label}`);
  if (e.description !== undefined) assert.equal(r.description, e.description, `description for ${label}`);
  if (e.type !== undefined) assert.equal(r.type, e.type, `type for ${label}`);
  if (e.dayOffset !== undefined) assert.equal(r.dayOffset, e.dayOffset, `dayOffset for ${label}`);
  return r;
}

// ============================================================================
// The 15 examples from the old Python test file
// ============================================================================

describe('old parser examples', () => {
  const cases: Array<[string, Expect]> = [
    ['кофе 25000', { amountMinor: 2_500_000, currency: 'UZS', categoryKey: 'cafe', description: 'кофе' }],
    ['25 000 кофе', { amountMinor: 2_500_000, currency: 'UZS', categoryKey: 'cafe', description: 'кофе' }],
    ['потратил 25к на кофе', { amountMinor: 2_500_000, currency: 'UZS', categoryKey: 'cafe', description: 'кофе', type: 'expense' }],
    ['coffee 25.000', { amountMinor: 2_500_000, currency: 'UZS', categoryKey: 'cafe', description: 'coffee' }],
    ['такси 25k', { amountMinor: 2_500_000, currency: 'UZS', categoryKey: 'transport', description: 'такси' }],
    ['обед 15000', { amountMinor: 1_500_000, currency: 'UZS', categoryKey: 'cafe', description: 'обед' }],
    ['купил одежду за 350000 сум', { amountMinor: 35_000_000, currency: 'UZS', categoryKey: 'shopping', description: 'одежду', type: 'expense' }],
    ['заплатил 50$ за такси', { amountMinor: 5_000, currency: 'USD', categoryKey: 'transport', description: 'такси', type: 'expense' }],
    ['ресторан 120000 UZS', { amountMinor: 12_000_000, currency: 'UZS', categoryKey: 'cafe', description: 'ресторан' }],
    ['movie 15k', { amountMinor: 1_500_000, currency: 'UZS', categoryKey: 'entertainment', description: 'movie' }],
    ['зарплата 5000000 сум', { amountMinor: 500_000_000, currency: 'UZS', categoryKey: 'salary', type: 'income' }],
    ['метро 3000', { amountMinor: 300_000, currency: 'UZS', categoryKey: 'transport' }],
    ['книга 45000', { amountMinor: 4_500_000, currency: 'UZS', categoryKey: 'education' }],
    ['интернет 100000', { amountMinor: 10_000_000, currency: 'UZS', categoryKey: 'bills' }],
  ];
  for (const [text, e] of cases) {
    test(text, () => {
      expectOk(text, e);
    });
  }

  test('ничего не потратил → no_amount', () => {
    err('ничего не потратил', 'no_amount');
  });
});

// ============================================================================
// Cases that are easy to get wrong
// ============================================================================

describe('tricky cases', () => {
  test('unknown currency is an error, not silent UZS', () => {
    const r = err('кофе 25000 GBP', 'unknown_currency');
    assert.equal(r.unknownCurrency, 'GBP');
  });

  test('quantity before the price is not the amount', () => {
    const r = expectOk('2 кофе за 25000', { amountMinor: 2_500_000, categoryKey: 'cafe' });
    assert.ok(r.description?.includes('2 кофе'), `description: ${r.description}`);
    expectOk('10 яблок за 15000', { amountMinor: 1_500_000, categoryKey: 'food', description: '10 яблок' });
    expectOk('купил 1.5 кг мяса 90000', { amountMinor: 9_000_000, categoryKey: 'food', description: '1.5 кг мяса' });
  });

  test('Russian case endings match categories', () => {
    expectOk('в аптеке 40000', { amountMinor: 4_000_000, categoryKey: 'health' });
    expectOk('на автобусе 2000', { amountMinor: 200_000, categoryKey: 'transport' });
    expectOk('обед в ресторане 120000', { amountMinor: 12_000_000, categoryKey: 'cafe', description: 'обед в ресторане' });
  });

  test('"вчера" sets the day and leaves the description', () => {
    expectOk('вчера такси 30000', { amountMinor: 3_000_000, categoryKey: 'transport', description: 'такси', dayOffset: -1 });
  });
});

// ============================================================================
// Uzbek
// ============================================================================

describe('Uzbek', () => {
  test('ming multiplier', () => {
    expectOk('taksi 20 ming', { amountMinor: 2_000_000, categoryKey: 'transport', description: 'taksi' });
  });

  test("hyphenated word and so'm", () => {
    const r = expectOk("oziq-ovqat 150 000 so'm", { amountMinor: 15_000_000, currency: 'UZS', categoryKey: 'food', description: 'oziq-ovqat' });
    assert.equal(r.currencyExplicit, true);
  });

  test('new alphabet: maoş → salary, income', () => {
    expectOk('maoş 8 mln', { amountMinor: 800_000_000, categoryKey: 'salary', type: 'income' });
  });

  test('Uzbek Cyrillic', () => {
    expectOk('овқат 30000', { amountMinor: 3_000_000, categoryKey: 'food', description: 'овқат' });
  });

  test('keça (new alphabet) = yesterday', () => {
    expectOk('keça kafe 45k', { amountMinor: 4_500_000, categoryKey: 'cafe', description: 'kafe', dayOffset: -1 });
  });

  test('dorixona → health', () => {
    expectOk('dorixona 25 000', { amountMinor: 2_500_000, categoryKey: 'health' });
  });

  test('more Uzbek: bugun, tushlik, so‘m with a curly apostrophe', () => {
    expectOk("bugun tushlik 35 ming so'm", { amountMinor: 3_500_000, categoryKey: 'cafe', description: 'tushlik', dayOffset: 0 });
    expectOk('internet 100000 so‘m', { amountMinor: 10_000_000, currency: 'UZS', categoryKey: 'bills' });
    expectOk("o'tgan kuni non 5000", { amountMinor: 500_000, categoryKey: 'food', description: 'non', dayOffset: -2 });
  });

  test('"10 ta" is a quantity; dative "-ga" marks the price', () => {
    expectOk('10 ta non 30000', { amountMinor: 3_000_000, categoryKey: 'food', description: '10 ta non' });
    expectOk('25000ga taksi', { amountMinor: 2_500_000, categoryKey: 'transport', description: 'taksi' });
  });

  test('gift with and without apostrophe', () => {
    expectOk('sovgʻa 100000', { amountMinor: 10_000_000, categoryKey: 'gifts' });
    expectOk('sovga 100000', { amountMinor: 10_000_000, categoryKey: 'gifts' });
  });
});

// ============================================================================
// English
// ============================================================================

describe('English', () => {
  test('decimal dollars with trailing symbol', () => {
    expectOk('taxi 12.50$', { amountMinor: 1_250, currency: 'USD', categoryKey: 'transport', description: 'taxi' });
  });

  test('comma thousands', () => {
    expectOk('groceries 1,250,000', { amountMinor: 125_000_000, categoryKey: 'food' });
  });

  test('leading + is income', () => {
    expectOk('+500k freelance', { amountMinor: 50_000_000, categoryKey: 'freelance', type: 'income', description: 'freelance' });
  });

  test('prefix $ with mixed separators', () => {
    expectOk('salary $1,200.50', { amountMinor: 120_050, currency: 'USD', categoryKey: 'salary', type: 'income' });
  });

  test('day before yesterday', () => {
    expectOk('day before yesterday lunch 12$', { amountMinor: 1_200, currency: 'USD', categoryKey: 'cafe', description: 'lunch', dayOffset: -2 });
  });
});

// ============================================================================
// Number and currency formats
// ============================================================================

describe('formats', () => {
  const cases: Array<[string, number, Currency]> = [
    ['1.5 млн', 150_000_000, 'UZS'],
    ['1.5 миллиона', 150_000_000, 'UZS'],
    ['2,5k', 250_000, 'UZS'],
    ['25.5k', 2_550_000, 'UZS'],
    ['25K', 2_500_000, 'UZS'],
    ['2 млрд', 200_000_000_000, 'UZS'],
    ['5 тыс. сум', 500_000, 'UZS'],
    ['1 250 000', 125_000_000, 'UZS'],
    ['1.250.000', 125_000_000, 'UZS'],
    ['1,250,000', 125_000_000, 'UZS'],
    ["1'250'000", 125_000_000, 'UZS'],
    ['25 000', 2_500_000, 'UZS'],
    ['25 000', 2_500_000, 'UZS'],
    ['25,5', 2_550, 'UZS'],
    ['12.99$', 1_299, 'USD'],
    ['1.250,50 руб', 125_050, 'RUB'],
    ['1,250.50', 125_050, 'UZS'],
    ['€15', 1_500, 'EUR'],
    ['15 евро', 1_500, 'EUR'],
    ['100 рублей', 10_000, 'RUB'],
    ['USD 20', 2_000, 'USD'],
    ['20 долларов', 2_000, 'USD'],
  ];
  for (const [text, minor, currency] of cases) {
    test(text, () => {
      const r = expectOk(text, { amountMinor: minor, currency });
      assert.equal(r.description, null);
    });
  }

  test('currencyExplicit and defaultCurrency', () => {
    assert.equal(ok('кофе 25000').currencyExplicit, false);
    assert.equal(ok('кофе 25000 сум').currencyExplicit, true);
    const r = ok('кофе 25', { defaultCurrency: 'USD' });
    assert.equal(r.currency, 'USD');
    assert.equal(r.currencyExplicit, false);
  });

  test('a currency word away from the number still counts', () => {
    expectOk('оплатил в долларах такси 20', { amountMinor: 2_000, currency: 'USD', description: 'такси', type: 'expense' });
  });

  test('"сумма" (amount) is not the so\'m currency', () => {
    const r = ok('сумма 50000 кофе');
    assert.equal(r.currencyExplicit, false);
  });

  test('description keeps the original casing', () => {
    expectOk('Кофе 25 000 сум', { amountMinor: 2_500_000, description: 'Кофе' });
    expectOk('что-то 25000', { amountMinor: 2_500_000, description: 'что-то', categoryKey: null });
  });
});

// ============================================================================
// Numbers that are not the amount
// ============================================================================

describe('exclusions', () => {
  test('time', () => {
    expectOk('такси в 18:30 25000', { amountMinor: 2_500_000, categoryKey: 'transport', description: 'такси в 18:30' });
  });

  test('percentage', () => {
    expectOk('кофе 10% скидка 25000', { amountMinor: 2_500_000 });
  });

  test('card fragment', () => {
    expectOk('кофе 25000 карта *1234', { amountMinor: 2_500_000, categoryKey: 'cafe' });
    expectOk('**** 1234 кофе 25000', { amountMinor: 2_500_000 });
  });

  test('phone number', () => {
    expectOk('такси +998901234567 20000', { amountMinor: 2_000_000 });
    expectOk('такси +998 90 123 45 67 20000', { amountMinor: 2_000_000 });
  });

  test('dates', () => {
    expectOk('15.11.2026 кофе 25000', { amountMinor: 2_500_000 });
    expectOk('кофе 15/11 25000', { amountMinor: 2_500_000 });
    expectOk('15.11 кофе 25000', { amountMinor: 2_500_000 });
  });

  test('quantity units and x-multipliers', () => {
    expectOk('2 шт хлеб 8000', { amountMinor: 800_000, description: '2 шт хлеб' });
    expectOk('кофе x2 25000', { amountMinor: 2_500_000 });
    expectOk('3x кофе 36000', { amountMinor: 3_600_000 });
    expectOk('5 km taksi 30000', { amountMinor: 3_000_000 });
  });

  test('space-merged groups only for exactly 3 digits', () => {
    expectOk('2 500 кофе', { amountMinor: 250_000 });
    expectOk('кофе 2 25000', { amountMinor: 2_500_000, description: 'кофе 2' });
  });

  test('two small numbers are ambiguous', () => {
    const r = err('5 2', 'ambiguous');
    assert.deepEqual(r.candidates, [500, 200]);
  });

  test('two numbers with currencies are ambiguous', () => {
    const r = err('кофе 5$ чай 3$', 'ambiguous');
    assert.deepEqual(r.candidates, [500, 300]);
  });

  test('zero', () => {
    err('0 сум', 'zero');
    err('кофе 0', 'zero');
  });

  test('minus means expense, not negative', () => {
    expectOk('-25000 кофе', { amountMinor: 2_500_000, type: 'expense', description: 'кофе' });
    expectOk('- 25 000 такси', { amountMinor: 2_500_000, type: 'expense', description: 'такси' });
  });

  test('plus means income', () => {
    expectOk('+25000', { amountMinor: 2_500_000, type: 'income', description: null });
  });

  test('a hyphen inside a word is not a sign', () => {
    expectOk("oziq-ovqat 150 000 so'm", { amountMinor: 15_000_000, type: null });
  });
});

// ============================================================================
// Errors
// ============================================================================

describe('errors', () => {
  test('empty', () => {
    err('', 'empty');
    err('   ', 'empty');
  });

  test('too large', () => {
    err('2000 млрд', 'too_large');
    expectOk('1000 млрд', { amountMinor: 100_000_000_000_000 });
  });

  test('unknown currencies: symbols, words, codes', () => {
    assert.equal(err('кофе 25 000 £', 'unknown_currency').unknownCurrency, 'GBP');
    assert.equal(err('кофе 25000 ₸', 'unknown_currency').unknownCurrency, 'KZT');
    assert.equal(err('5 фунтов', 'unknown_currency').unknownCurrency, 'GBP');
    assert.equal(err('кофе 25000 тенге', 'unknown_currency').unknownCurrency, 'KZT');
    assert.equal(err('кофе 25000 сом', 'unknown_currency').unknownCurrency, 'KGS');
    assert.equal(err('JPY 500 sushi', 'unknown_currency').unknownCurrency, 'JPY');
  });

  test('ordinary words are not unknown currencies', () => {
    expectOk('ATM 50000', { amountMinor: 5_000_000 });
    expectOk('try 500 kofe', { amountMinor: 50_000, currency: 'UZS' });
    expectOk('купил сома 50000', { amountMinor: 5_000_000, currency: 'UZS' });
  });
});

// ============================================================================
// Accounts
// ============================================================================

describe('accounts', () => {
  const accountNames = ['Naqd pul', 'Uzcard', 'Humo'];

  test('account name with preposition is stripped', () => {
    const r = expectOk('кофе 25к на Uzcard', { amountMinor: 2_500_000, description: 'кофе' }, { accountNames });
    assert.equal(r.accountName, 'Uzcard');
  });

  test('generic cash word maps to the cash account', () => {
    const r = expectOk('taksi 20 ming naqd', { amountMinor: 2_000_000, description: 'taksi' }, { accountNames });
    assert.equal(r.accountName, 'Naqd pul');
    assert.equal(ok('наличными 20000 такси', { accountNames }).accountName, 'Naqd pul');
  });

  test('Uzbek postposition "orqali" is stripped', () => {
    const r = expectOk('humo orqali internet 100000', { amountMinor: 10_000_000, categoryKey: 'bills', description: 'internet' }, { accountNames });
    assert.equal(r.accountName, 'Humo');
  });

  test('suffixed account name and "с карты X"', () => {
    assert.equal(ok('Humodan 50000', { accountNames }).accountName, 'Humo');
    const r = ok('с карты Humo 50000 аптека', { accountNames });
    assert.equal(r.accountName, 'Humo');
    assert.equal(r.description, 'аптека');
  });

  test('"card" maps only to a single card account', () => {
    assert.equal(ok('картой 20000 такси', { accountNames }).accountName, null);
    assert.equal(ok('картой 20000 такси', { accountNames: ['Naqd pul', 'Uzcard'] }).accountName, 'Uzcard');
  });

  test('currency code inside an account name is not the currency', () => {
    const r = ok('кофе 5 Visa USD', { accountNames: ['Visa USD'] });
    assert.equal(r.accountName, 'Visa USD');
    assert.equal(r.currencyExplicit, false);
  });

  test('no account names → null', () => {
    assert.equal(ok('кофе 25к на Uzcard').accountName, null);
  });
});

// ============================================================================
// Categories and type
// ============================================================================

describe('categories and type', () => {
  test('longest keyword wins at the same word', () => {
    expectOk('бизнес-ланч 45000', { amountMinor: 4_500_000, categoryKey: 'cafe' });
  });

  test('income categories', () => {
    expectOk('продал машину 50 млн', { amountMinor: 5_000_000_000, categoryKey: 'business', type: 'income' });
    expectOk('кешбэк 15000', { amountMinor: 1_500_000, categoryKey: 'refund', type: 'income' });
    expectOk('дивиденды 1.5 млн', { amountMinor: 150_000_000, categoryKey: 'investment', type: 'income' });
    expectOk('+ 100 000 бонус', { amountMinor: 10_000_000, categoryKey: 'bonus', type: 'income' });
    expectOk('заработал 2 млн на фрилансе', { amountMinor: 200_000_000, categoryKey: 'freelance', type: 'income' });
    expectOk('ish haqi 5 mln', { amountMinor: 500_000_000, categoryKey: 'salary', type: 'income' });
  });

  test('gifts flip to gift_income for income', () => {
    expectOk('подарок маме 200000', { amountMinor: 20_000_000, categoryKey: 'gifts', type: null });
    expectOk('получил подарок 100$', { amountMinor: 10_000, categoryKey: 'gift_income', type: 'income' });
  });

  test('more expense categories', () => {
    expectOk('kommunal 250 ming', { amountMinor: 25_000_000, categoryKey: 'bills' });
    expectOk("kiyim do'kon 400k", { amountMinor: 40_000_000, categoryKey: 'shopping' });
    expectOk('rent 3 mln', { amountMinor: 300_000_000, categoryKey: 'home' });
    expectOk('kino 40k', { amountMinor: 4_000_000, categoryKey: 'entertainment' });
    expectOk('kitob 60 000', { amountMinor: 6_000_000, categoryKey: 'education' });
    expectOk('ОБЕД 20000', { amountMinor: 2_000_000, categoryKey: 'cafe', description: 'ОБЕД' });
    expectOk('позавчера ужин 80к', { amountMinor: 8_000_000, categoryKey: 'cafe', dayOffset: -2 });
  });

  test('short keywords match whole words only', () => {
    // "газ" is bills, but "газета" (newspaper) must not be.
    expectOk('газ 80000', { amountMinor: 8_000_000, categoryKey: 'bills' });
    assert.notEqual(ok('газета 5000').categoryKey, 'bills');
    // "non" (bread) must not match "nonushta" as food: nonushta is breakfast → cafe.
    expectOk('nonushta 30000', { amountMinor: 3_000_000, categoryKey: 'cafe' });
  });

  test('every expense category has at least 8 keywords', () => {
    const expense: CategoryKey[] = ['food', 'cafe', 'transport', 'shopping', 'bills', 'health', 'entertainment', 'education', 'home', 'gifts'];
    for (const key of expense) {
      assert.ok(CATEGORY_KEYWORDS[key].length >= 8, `${key} has ${CATEGORY_KEYWORDS[key].length} keywords`);
    }
  });
});

// ============================================================================
// normalizeUz
// ============================================================================

describe('normalizeUz', () => {
  const cases: Array<[string, string]> = [
    ['Maoş', 'maosh'],
    ['Çoy', 'choy'],
    ['Öğretmen', "o'g'retmen"],
    ['Oʻzbekiston', "o'zbekiston"],
    ['G‘alla', "g'alla"],
    ['so`m', "so'm"],
    ['SO’M', "so'm"],
    ['soʼm', "so'm"],
    ['ТАКСИ', 'такси'],
  ];
  for (const [input, expected] of cases) {
    test(`${input} → ${expected}`, () => {
      assert.equal(normalizeUz(input), expected);
    });
  }
});
