# Puldon

**Personal finance inside Telegram** — a Telegram Mini App and bot for recording money, seeing where it goes,
planning ahead, and sharing money matters with family and friends.
Made for Uzbekistan: Uzbek (new Latin alphabet), Russian and English; so'm (UZS) first, with USD, EUR and RUB;
the Central Bank's exchange rates; family traditions such as *to'yona* and *gap*; and an Islamic finance section.

*Puldon* = *pul* (money) + *-don* (a container, as in *guldon* — a vase): **a pot for money**.

- **Stack:** Next.js 15 + React 19 + TypeScript, on Vercel · Supabase Postgres · Drizzle ORM · the Telegram Bot API
- **Cost to run for a small group:** the free plans of Vercel and Supabase are enough
- **Setup:** follow [`SETUP_GUIDE.md`](SETUP_GUIDE.md) (about 1–2 hours the first time)
- **What's built and what's next:** [`docs/ROADMAP.md`](docs/ROADMAP.md)

---

## What it does

| Area | Features |
|---|---|
| **Joining** | Telegram login (signed by Telegram, checked on the server on every request). People join with a friend's **invite link** (in at once) or **ask to join** (the owner approves in the bot). Each person has 5 invites. |
| **Recording** | Accounts in UZS / USD / EUR / RUB; expenses, income, transfers (with a bank-app commission such as Click / Payme as one entry); a keypad and a smart text field (`кофе 25к на Uzcard`); quick entry by just writing to the bot (`kofe 25k`), with Undo; favourites; history with search and filters; import of your own export. |
| **Analytics** | "Safe to spend today"; day / week / month / year compared with the same days before; categories; a financial **health score**; cash flow and net worth over 6 months; how many days your money lasts; a calendar of spending; weekday patterns; rising / falling categories; repeating payments that look like subscriptions; unusually large expenses; month-end forecast. |
| **Currencies** | "Show amounts in" any currency across the app. Rates from the Central Bank of Uzbekistan (default), the global market, or "my rate" learned from your own exchanges. |
| **Planning** | Budgets with 80% / 100% alerts in the bot; regular payments (recorded automatically or asked); goals with time estimates; debts with reminders; a Sunday-evening weekly summary. |
| **Budgeting methods** | Choose your main method and Home adapts: safe to spend, 50/30/20, Kakeibo, pay yourself first, envelopes / zero-based. Home you arrange yourself (choose and order the cards). Money tools: big known costs (Navruz, Ramadan, school…), a wish list with a waiting time, the 52-week challenge, no-spend days, kids' jars, a debt payoff plan (avalanche / snowball). |
| **Learn** | Short lessons (2–3 minutes) with quizzes and badges, a glossary, a monthly money check-up, calculators (the real cost of nasiya, deposits, inflation), tips at the right moment, a guide the first time each screen opens, "What's new" after an update, "learn and earn" for children in a family. |
| **Money tools** | **Loans and nasiya:** the truth check — the real yearly rate from what you received and what you really pay, hidden fees, "0%" that isn't, early-payoff options, and a ready letter to the bank. **Pay days:** two pay days (advance + salary) or irregular income in the plan. **Wealth:** net worth over time, deposits (with interest checks), gold at the Central Bank's bar prices, property. **Home:** utility meters with jump warnings, a money calendar, subscriptions (keep / cancel), the inflation check, month and year in review (with a picture to share). |
| **Family and friends** | 1 family + 2 friends groups per person. **Friends:** split bills (equal / shares / exact), balances and the fewest payments to settle, trips, **gap** (rotating savings) with reminders, challenges. **Family:** shared accounts and budget, goals, the **to'yona book**, pocket money for children, a shopping list, what each adult chooses to share. Telegram-style admins and rights; group stats; **group chat** (replies, edit / delete, mute; the bot nudges at most every 10 minutes); deleting a group needs every member's yes. People who aren't on Puldon can be just a name. |
| **Islamic finance** (optional) | Zakat with today's gold / silver nisab, sadaqa, ehson, hadya, fitr, fidya, kafforat, qurbonlik, nazr; riba clean-up; the Hijri calendar and reminders. In groups: a shared sadaqa fund, the family's zakat al-fitr, qurbani shares (sheep 1, cow / camel up to 7). |
| **Invite rewards** | Badges ("Döst", "Yaqin döst", golden "Oltin döst") that others see in groups, extra colours, category icons, and the **Rishton theme** — for friends who actually use the app. |
| **Your data** | Export to JSON + CSV (Excel) in your own bot chat; delete your account at any time (you get your files first). |
| **About and feedback** | Settings → About Puldon: the version, what Puldon is, the privacy promises. People send ideas, problems or praise (with a screenshot) from the app or the bot (`/feedback`); it reaches the owner's bot chat with who sent it and from which screen, and the owner's answer comes back in the bot. |
| **Look** | Light / dark (follows Telegram), accent colours, Face ID / fingerprint lock, hide amounts. |

## Who can do what

| | Member | VIP | **Owner** |
|---|---|---|---|
| Everything above | ✓ | ✓ | ✓ |
| All invite rewards without inviting | — | ✓ | ✓ |
| Invites | 5 (+5 at 3 active friends) | 20 | 20 |
| Approve / decline join requests | — | — | ✓ (in the bot or the Owner panel) |
| See the member list (names, status, number of records — never money) | — | — | ✓ |
| Block / unblock a person | — | — | ✓ |
| Give / take back VIP | — | — | ✓ |
| Connect the bot (webhook, commands, names, descriptions, menu) | — | — | ✓ |
| Read and answer feedback | — | — | ✓ (in the bot or the Owner panel) |
| Switch parts of Puldon off for everyone; give them back to chosen people or testers as early access (β) | — | — | ✓ |
| Enter the official Islamic figures for the year and the monthly official inflation | — | — | ✓ |

The **owner** is whoever's Telegram number is in the `OWNER_TELEGRAM_ID` server setting. It is never granted inside the app.
Nobody — including the owner — can see another person's money.

## How it's built

```
Telegram ──► Bot webhook  /api/telegram ─┐
Telegram Mini App (React) ──► /api/... ──┼─► one Next.js API router (guards: public · user · member · owner · cron)
Vercel cron (daily)  ──► /api/cron ──────┤          │
Supabase pg_cron (10 min) ► /api/cron/tick┘          ▼
                                           Supabase Postgres (Drizzle) — Row Level Security on, public API roles closed
```

- **One API route** (`src/app/api/[...path]/route.ts` → `src/server/router.ts`). Every route declares who may call it; the check happens on the server, never in the page.
- **Money is whole numbers** in the smallest unit (tiyin / cents). "Today" and "this month" are Tashkent time (UTC+5).
- **Database changes** (`drizzle/`) run automatically on every Vercel build, followed by a lock-down (Row Level Security on every table, public roles closed).
- **No secret has a default.** A missing setting is an error and is named in the Owner panel — values are never shown.

## Where things are

| Path | What it is |
|---|---|
| `src/client/` | The Mini App: `App.tsx` (start, login, navigation), `screens/`, `i18n.ts` (all texts, 3 languages) |
| `src/server/router.ts`, `routes.ts`, `routes-together.ts` | The API router and every route |
| `src/server/` | Login, people and invites, money, planning, analytics, groups, Islamic finance, bot, owner panel, jobs |
| `src/lib/` | Shared logic: money, Tashkent dates, safe-to-spend, analytics, text parser, Uzbek alphabet, group rights, rewards |
| `src/db/` | Tables (`schema.ts`), connection, local test database, lock-down |
| `drizzle/` | Database changes (SQL) |
| `public/welcome/` | The bot's first-message picture in uz / ru / en |
| `docs/` | Roadmap, the 10-minute job for Supabase, brand images for the bot |
| `scripts/` | `migrate.ts` (runs before each build), `secrets.mjs` (makes two random secrets) |
| `tests/` | Automated tests with a fake Telegram and an in-memory database |

## Commands

```bash
npm install          # once
npm run dev          # local app at http://localhost:3000 with a local test database (.data/pg)
npm run check        # type-check + all tests
npm run build        # what Vercel runs: database changes, then the build
npm run db:generate  # after changing src/db/schema.ts: writes the next SQL file into drizzle/
```

Opening the local app in a normal browser shows "open in Telegram" — the app needs Telegram's signed login.
The tests cover the whole API, the bot and the database without Telegram.

Settings: [`.env.example`](.env.example) lists the 7 names. Real values go only into Vercel → Settings → Environment Variables.
