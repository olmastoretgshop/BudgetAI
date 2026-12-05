# Puldon — Roadmap

Puldon is built in stages. **A to F, H, I and K are built**, along with Islamic finance, the extended analytics,
group chat, feedback and feature switches. G and J are ideas for later.

---

## Built

### A · Foundation
- **Login:** through Telegram (the page sends Telegram's signed data; the server checks it on every request).
- **The owner account,** set by `OWNER_TELEGRAM_ID`, with the Owner panel: connect the bot, join requests, members, block, VIP.
- **The bot webhook,** protected by a secret.
- **Languages and look:** Uzbek (new Latin alphabet), Russian, English; light and dark.
- **Joining:** invite links, or "ask to join" with the owner's approval.

### B · Recording
- **Accounts:** in UZS / USD / EUR / RUB.
- **Records:** categories; expenses, income and transfers, with a bank-app commission recorded together.
- **Fast entry:** a keypad, plus a smart text field that understands uz / ru / en ("кофе 25к на Uzcard"). You can also just write to the bot, with Undo.
- **History:** search and filters; favourites.
- **Your own data:** import your own export (adds new records, skips duplicates, can be undone).

### C · Analytics
- **"Safe to spend today"** (see below).
- **Comparisons:** day / week / month / year against the same days before; categories; a month-end forecast.
- **More insights:**
  - a health score (savings rate, cushion, budgets kept, debt load) and the one thing to work on;
  - cash flow and net worth over 6 months; days your money lasts;
  - a spending calendar and weekday patterns; rising / falling categories;
  - payments that look like subscriptions; unusually large expenses; top places; currency mix.
- **Currencies:** "Show amounts in" any currency; rates from the Central Bank of Uzbekistan, the global market, or "my rate" learned from your own exchanges.
- **Privacy:** Face ID / fingerprint lock; hide amounts.

### D · Managing money
- **Budgets:** the bot warns at 80% and 100%.
- **Regular payments:** recorded automatically or asked first.
- **Goals and debts:** goals with time estimates; debts with reminders.
- **Templates and summary:** templates; a weekly summary on Sunday evening.

### E · Reliability and growth
- **Your data:** export as JSON + CSV to your own bot chat; delete your account (your files are sent first).
- **Scheduled jobs:** a daily job and a 10-minute job, which also keep the free database awake.
- **Invite rewards and VIP** (see below).
- **First message:** the bot's welcome picture in the person's language.

### F · Together: family and friends groups
- **Groups:**
  - **How many:** 1 family + 2 friends groups per person; up to 12 people in a family, 20 in a friends group.
  - **Who can be in one:** members are Puldon people or just names, and an invite for a name lets that person claim their history.
- **Friends:**
  - **Bills:** split them (equal / by shares / exact, exact to the tiyin), see balances and the fewest payments to settle, and record repayments.
  - **Trips:** with their own "who owes whom".
  - **Gap** (rotating savings): order, receivers, reminders with an "I paid" button.
  - **Challenges:** no-spend days, save the most.
- **Family:**
  - **Money:** shared accounts and a monthly budget per category; family goals.
  - **To'yona book:** given / received.
  - **Pocket money** for children, weekly or monthly.
  - **Shopping list** and **sharing:** what each adult chooses to share (nothing / totals / everything).
- **Group admin, like Telegram:**
  - **Settings:** name, description, icon, features on/off.
  - **Rights:** what members can do; admins with chosen rights; handing over ownership.
- **Group stats:**
  - **Friends:** who pays, fairness %, trips per person per day, gap on time.
  - **Family:** per person, runway, trends, goal pace, pocket money, to'yona by year.
- **Deleting a group** needs a "yes" from every Puldon member; one "no" cancels it.

### Islamic finance (optional, off until switched on)
- **Personal:**
  - **Zakat:** a calculator (accounts, gold, silver, trade goods, debts), nisab from today's gold or silver price, and a Hijri zakat date.
  - **Giving:** categories (sadaqa, ehson, hadya, fitr, fidya, kafforat, qurbonlik, nazr) and a monthly sadaqa goal.
  - **Ramadan:** fitr and fidya for the household.
  - **Riba:** interest clean-up.
  - **Calendar:** the Hijri calendar and reminders.
- **In groups:**
  - **Calendar:** Hijri dates, with Ramadan / Eid countdowns.
  - **Sadaqa fund:** shared, with a "give out" right.
  - **Family:** zakat al-fitr for the household and the family's giving.
  - **Friends:** qurbani shares (sheep 1, cow / camel up to 7).
  - **Reminders** before both Eids.
- **Zakat stays personal:** it depends on each person's own money.

### H · Budgeting methods and money tools
- **Your main method,** and Home adapts: safe to spend, 50/30/20, Kakeibo, pay yourself first, envelopes / zero-based.
- **Home you arrange:** choose and order the cards.
- **Tools:** big known costs, a wish list with a waiting time, the 52-week challenge, no-spend days, kids' jars, a debt payoff plan.

### I · Learn
- **Lessons:** 2–3 minute lessons with quizzes and badges; a glossary; a monthly money check-up.
- **Calculators:** the real cost of nasiya, deposits, inflation.
- **At the right moment:** tips, a first-time guide on each screen, "What's new" after an update.
- **Children:** "learn and earn" in a family.
- **Official Islamic figures:** the owner enters the Muslim Board's nisab, fitr and fidya each year; everyone gets them.

### K · Money tools
- **Loans and nasiya — the truth check:** the real rate from what you received and what you really pay; hidden fees; early-payoff options; a letter to the bank.
- **Pay days:** two pay days or irregular income in the plan.
- **Wealth:** net worth over time, deposits, gold at the Central Bank's bar prices, property and valuables.
- **Home:** utility meters, a money calendar, subscriptions, the inflation check, month and year in review.

### Group chat, About and feedback
- **Group chat** in family and friends groups, with its own rights ("write", "delete others' messages").
- **About Puldon** and **feedback** to the owner from the app or the bot, answered in the bot.

### Feature switches and early access
- **The owner** can switch a part of Puldon off for everyone and give it back to chosen people or testers, who see it marked β.

---

## How some things work

### "Safe to spend today"
```
month plan     = expected monthly income − savings target (default 10%)
committed      = regular payments still due this month
left for month = month plan − spent so far − committed
safe per day   = left for month ÷ days left (including today)   ← fixed at the start of each day
left today     = safe per day − spent today
```
- **Today's number** doesn't jump around while you spend. Spending lowers "left today".
- **Tomorrow's number** corrects itself: spend less today and it goes up a little.

### Invite rewards
- **Money features are never locked.**
- **When a friend counts:** they're "active" after 10 records in their first 14 days. This stops fake invites.

| Active friends | You get |
|---|---|
| 1 | The **Döst** badge (others see it in your groups) + 4 extra accent colours |
| 3 | The **Yaqin döst** badge + extra category icons and colours + 5 more invites |
| 5 | The golden **Oltin döst** badge + the **Rishton theme** (turquoise and cobalt, girih pattern) |

- **Messages to the inviter:** one when a friend joins, and another when they count, naming what opened.
- **VIP and the owner:** a VIP (given by the owner) and the owner themselves have everything unlocked, plus +15 invites.

---

## Later

### G · Less typing (each starts with a feasibility test)
- **G1:** receipt QR (soliq.uz).
- **G2:** forwarded bank SMS (Uzcard / Humo).
- **G3:** voice input.
- **G4:** smart categories and insights with an AI model, with monthly AI credits per person (extra credits for active invited friends).
- **G5:** Excel / CSV import.

### J · Paid plan
- **Decide first how to take payments.** Telegram requires its Stars for digital goods sold inside bots and Mini Apps; selling on your own website is the alternative.
- **Free stays generous.** Paid could add advanced analytics, more AI credits, PDF reports, extra themes.
- **Before going public:** check local personal-data law (e.g. where data must be stored), and publish a privacy policy and terms.
