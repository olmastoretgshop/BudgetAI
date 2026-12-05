/**
 * The glossary words lessons may mark with [[key|shown text]]. Definitions are in content/glossary.ts.
 * The comment says what each key means, so every writer uses the same key for the same idea.
 */
export const GLOSSARY_KEYS = [
  'budget', // a plan for how money will be spent in a period
  'safe-to-spend', // Puldon's daily amount you can spend without breaking the month
  'income', // money that comes in
  'expense', // money that goes out
  'savings-rate', // the share of income kept (not spent)
  'buffer', // emergency cushion: money for surprises, ~3–6 months of spending
  'sinking-fund', // money put aside monthly for a known big cost (Navruz, school…)
  'envelope', // a set amount for one purpose (envelope budgeting)
  'zero-based', // giving every so'm of income a job until nothing is left unassigned
  'kakeibo', // the Japanese money diary method
  'pay-first', // pay yourself first: savings come off first
  'needs-wants', // the difference between needs and wants
  'impulse', // an impulse purchase: bought on the spot, without planning
  'inflation', // prices rising over time, so money buys less
  'exchange-rate', // the price of one currency in another
  'cbu-rate', // the official rate set by the Central Bank of Uzbekistan
  'spread', // the difference between a bank's buying and selling rate
  'deposit', // money placed in a bank for a period, earning interest
  'interest', // the price of money: paid on loans, earned on deposits
  'yearly-rate', // interest expressed per year
  'compound', // compound interest: interest earned on interest
  'principal', // the amount borrowed or deposited, without interest
  'loan', // money borrowed that must be paid back with interest
  'microloan', // a small, short loan, often with high interest
  'nasiya', // buying now and paying in instalments
  'markup', // the extra added to the price when paying in instalments
  'credit-history', // the record of how a person has repaid loans
  'overdue', // a payment not made on time
  'min-payment', // the smallest amount you must pay each month
  'snowball', // paying the smallest debt first
  'avalanche', // paying the most expensive debt first
  'otp', // the one-time SMS code from a bank
  'fake-link', // a fake website or link that steals card details (phishing)
  'card-block', // blocking a card in the bank app or by calling the bank
  'deposit-guarantee', // the state guarantee that protects people's deposits in banks
  'riba', // interest in Islamic law
  'zakat', // the obligatory yearly giving on wealth above nisab
  'nisab', // the minimum wealth on which zakat is due
  'hawl', // the lunar year a person must hold wealth for zakat to be due
  'fitr', // zakat al-fitr, given before Eid al-Fitr
  'fidya', // compensation for a fast that can't be kept
  'sadaqa', // voluntary charity
  'pocket-money', // money children get regularly to manage themselves
] as const;
export type GlossaryKey = (typeof GLOSSARY_KEYS)[number];
