# Puldon — Setup guide

This guide takes you from the ZIP file to a working Puldon that you and your friends open inside Telegram.
Plan **1–2 hours** the first time. Nothing here costs money: the free plans of Vercel and Supabase are enough
for a family or a group of friends.

You will be the **owner**: the one account that can let people in, block someone, give VIP, and connect the bot.
Nobody, including you, can see anyone else's money.

---

## Before you start

**Accounts (all free):**
- **Telegram:** on your phone.
- **GitHub:** [github.com](https://github.com), to hold the code.
- **Supabase:** [supabase.com](https://supabase.com), for the database. You can sign in with GitHub.
- **Vercel:** [vercel.com](https://vercel.com), to run the app. Sign in **with GitHub**.

**On your computer:**
- **Node.js 22** (LTS) from [nodejs.org](https://nodejs.org). Check in a terminal with `node -v`, which should show `v22…`.
- **Git** from [git-scm.com](https://git-scm.com). Check with `git --version`.
- **A code editor** is optional but handy, e.g. VS Code. Its built-in terminal (**Terminal → New Terminal**) is where the commands below run.

**A password manager** (or at least a private note) to keep 7 values.

> **The one rule about secrets:** secret values go into your password manager, then into Vercel or the Supabase Vault.
> **Never** into chats, code, files, screenshots or commits. If you need to share a screenshot, cover the values first.

### The 7 settings you will collect

| Name | What it is | Secret? | Step |
|---|---|---|---|
| `TELEGRAM_BOT_TOKEN` | The bot's password from @BotFather | 🔒 yes | 2 |
| `TELEGRAM_BOT_USERNAME` | The bot's username, e.g. `my_money_bot` | no | 2 |
| `OWNER_TELEGRAM_ID` | **Your** Telegram number | no | 2 |
| `DATABASE_URL` | Supabase "Transaction pooler" string (port **6543**) | 🔒 yes | 3 |
| `DATABASE_URL_DIRECT` | Supabase "Session pooler" string (port **5432**) | 🔒 yes | 3 |
| `SESSION_SECRET` | 64 random characters | 🔒 yes | 1 |
| `CRON_SECRET` | 64 random characters | 🔒 yes | 1 |

---

## Step 1: The project and two secrets

1. **Unzip** the project. You get a folder named `puldon`. Open a terminal **inside** that folder (in VS Code: **File → Open Folder → puldon**, then **Terminal → New Terminal**).
2. **Install and check** (optional but recommended, about 2 minutes):
   ```bash
   npm install
   ```
   ```bash
   npm run check
   ```
   The last lines should say `# fail 0`.
3. **Make the two secrets:**
   ```bash
   node scripts/secrets.mjs
   ```
   It prints `SESSION_SECRET …` and `CRON_SECRET …`. Copy each value into your password manager.
   - Each run makes **new** values, so run it once and keep them.
   - `SESSION_SECRET` signs everyone's login: never change it unless you want everyone signed out.

---

## Step 2: Telegram — the bot and your number

**Create the bot**
1. Open **@BotFather** in Telegram → `/newbot`.
2. **Name:** what people see, e.g. `Puldon`. You can change it later.
3. **Username:** must end in `bot`, e.g. `my_money_bot`. Save it as `TELEGRAM_BOT_USERNAME`, without the `@`.
4. BotFather replies with a **token** like `1234567890:AA…`. Save it as `TELEGRAM_BOT_TOKEN` (🔒).
5. `/mybots` → your bot → **Bot Settings → Allow Groups? → OFF.** Puldon only talks in private chats.

**Pictures (optional, nice to have)**
- `/mybots` → your bot → **Edit Bot → Edit Botpic:** send `docs/brand/bot-profile-photo.png`.
- In the newer BotFather screen, **Set Welcome Picture** is where `docs/brand/bot-welcome-picture.png` goes.
- **Don't** type the description, commands or menu button by hand. Puldon sets them itself in 3 languages (step 7), and pressing **Connect bot** again would overwrite anything typed there.

**Your Telegram number**
- Open **@userinfobot** → Start. The number it shows (`Id: 123456789`) is your `OWNER_TELEGRAM_ID`.
- This number is what makes you the owner. To hand the app to someone else later, change this setting in Vercel and redeploy.

---

## Step 3: Supabase — the database

**Create the project**
1. Supabase → **New project**.
2. **Name:** e.g. `puldon`.
3. **Database password:** use **letters and digits only** (symbols break connection strings). Save it for a moment; it goes inside the strings below.
4. **Region:** pick one near your users and **remember it**, because Vercel must run in the same area (step 5).
   | Supabase region | Vercel region to use |
   |---|---|
   | West EU (Ireland) `eu-west-1` | `dub1` (already set in `vercel.json`) |
   | Central EU (Frankfurt) `eu-central-1` | `fra1` |
   | West EU (London) `eu-west-2` | `lhr1` |
   | Other | the nearest one in Vercel's region list |
5. **Create**, then wait until the project says *Healthy*.

**The two connection strings**
1. Press **Connect** (top of the project page). Look for the connection-string options: *Transaction pooler* and *Session pooler*.
2. Copy both, replace `[YOUR-PASSWORD]` with your password (no brackets), and save them:
   | Option | Ends with | Save as |
   |---|---|---|
   | **Transaction pooler** | `…pooler.supabase.com:6543/postgres` | `DATABASE_URL` 🔒 |
   | **Session pooler** | `…pooler.supabase.com:5432/postgres` | `DATABASE_URL_DIRECT` 🔒 |
   - **Not** the "Direct connection" (`db.xxxx.supabase.co`): it only works over IPv6, which Vercel can't reach.

**Two extensions** (for the 10-minute job in step 8)
- **Database → Extensions:** turn on **pg_cron** and **pg_net**.

**The Vault secret** (so the 10-minute job can prove who it is)
- **Integrations → Vault → Secrets → Add new secret.**
- Name: `puldon_cron_secret`.
- Value: your `CRON_SECRET` from step 1.

**About the "Data API":** you can leave it on. On every deploy Puldon turns on Row Level Security for every table and removes all rights from Supabase's public API roles, so the Data API sees nothing. Step 9 checks this.

---

## Step 4: GitHub — put the code online

1. GitHub → **New repository**.
   - **Name:** e.g. `puldon`.
   - **Private.**
   - Don't add a README, `.gitignore` or licence (the project has its own).
2. In the terminal, inside the `puldon` folder, one command at a time.
   - **Name and email for commits.** Use GitHub's private address from **Settings → Emails** (it ends in `@users.noreply.github.com`):
     ```bash
     git config --global user.name "Your Name"
     ```
     ```bash
     git config --global user.email "YOUR-NOREPLY-ADDRESS"
     ```
   - **Prepare the first commit:**
     ```bash
     git init -b main
     ```
     ```bash
     git add .
     ```
     ```bash
     git status
     ```
   - **Check the list.** It must **not** contain `node_modules`, `.next`, `.data` or any `.env` file (the project's `.gitignore` keeps them out). You should see `package.json`, `src/…`, `drizzle/…` and so on.
   - **Commit and push:**
     ```bash
     git commit -m "Puldon: first version"
     ```
     ```bash
     git remote add origin https://github.com/YOUR-NAME/puldon.git
     ```
     ```bash
     git push -u origin main
     ```
     The first push opens a browser to sign in to GitHub. No token is needed.

---

## Step 5: Vercel — run the app

1. **Region first.** If your Supabase region is not Ireland, open `vercel.json`, change `"dub1"` to the matching region from the table in step 3, then commit and push:
   ```bash
   git commit -am "Vercel region next to the database"
   ```
   ```bash
   git push
   ```
2. **Import:** Vercel → **Add New → Project → Import** your `puldon` repository.
   - If it isn't listed: **Adjust GitHub App Permissions → Only select repositories →** `puldon` → Save.
3. **Configure:**
   - Framework **Next.js** (automatic), Root Directory **`./`**.
   - Leave the build settings as they are.
4. **Environment Variables.** Add all **7** before pressing Deploy.
   - **Key** = the exact name; **value** pasted with no quotes, no spaces and no `KEY=`.
   - Mark the 🔒 ones as **Sensitive**.

   | Key | Value |
   |---|---|
   | `TELEGRAM_BOT_TOKEN` 🔒 | from step 2 |
   | `TELEGRAM_BOT_USERNAME` | from step 2, without `@` |
   | `OWNER_TELEGRAM_ID` | from step 2 |
   | `DATABASE_URL` 🔒 | Transaction pooler, port 6543 |
   | `DATABASE_URL_DIRECT` 🔒 | Session pooler, port 5432 |
   | `SESSION_SECRET` 🔒 | from step 1 |
   | `CRON_SECRET` 🔒 | from step 1 (the same value as in the Supabase Vault) |
5. **Deploy.** In the build log (**Deployments → the deploy → Building**) you should see:
   ```
   ✓ migrations applied
   ✓ lock-down applied (Row Level Security on, Data API roles closed)
   ✓ Compiled successfully
   ```
   A line starting with **✗** says exactly what's wrong (password, swapped strings, missing setting). Fix that setting, then **Deployments → ⋯ → Redeploy**.
6. **After the first deploy:** **Settings → Environment Variables.** Make sure each of the 7 is for **Production** only, so a test (Preview) deploy can never touch the real database.
7. **Don't** use Vercel → Storage → "Connect a Database". It would add a second, unrelated database.
8. **Note your address**, e.g. `https://puldon-abc.vercel.app`. It's "the site" from now on.

---

## Step 6: Check the site

1. **Health check:** open `https://YOUR-SITE/api/health` in a browser. You should see `"ok":true`, `"database":"ok"` and `"settings":{"ok":7,"total":7}`.
   - If settings is less than 7/7, a value is missing or pasted with quotes or spaces. This page never says which one, for safety; the Owner panel does (step 7).
2. **The site itself:** opening it in a normal browser shows "open in Telegram". That's expected.

---

## Step 7: Open Puldon as the owner and connect the bot

1. **@BotFather** → `/mybots` → your bot → **Bot Settings → Configure Mini App → Enable Mini App**. Paste your site address.
2. **On your phone:** open your bot → **Open** (the Mini App button on its profile).
   - You're recognised as the owner and are in at once: answer the two first-time questions (or skip), and you're on Home.
3. **Settings** (⚙️ on Home) **→ Owner panel → Connect bot.** This sets:
   - the webhook, protected by a secret;
   - the commands (`/start`, `/balance`, `/help`, `/feedback`);
   - the bot's name, descriptions and menu button in Uzbek, Russian and English.

   The Bot row turns green. From now on `/start` in the bot answers with a welcome picture and an **Open** button.
   - **Press Connect bot again** whenever your site address changes, e.g. after adding your own domain.

---

## Step 8: Turn on the 10-minute job

Reminders, gap and family summaries, Islamic dates and pocket money run every 10 minutes. Exchange rates and regular payments also run once a day, from Vercel.

1. Supabase → **SQL Editor → New query.**
2. Open `docs/supabase-cron.sql` from the project, copy all of it and paste it into the query.
3. Replace `https://YOUR-SITE.vercel.app` with your address (keep `/api/cron/tick`).
4. **Run.** If Supabase warns about a "destructive operation", confirm: it only replaces its own old job.
5. **About 15 minutes later**, run this in a new query:
   ```sql
   select status_code, created from net._http_response order by created desc limit 5;
   ```
   | Result | Meaning |
   |---|---|
   | **200** | It works. |
   | **403** | The Vault secret isn't the same as `CRON_SECRET` in Vercel. |
   | **404** | The address is wrong, or the site isn't deployed. |
6. **Integrations → Cron → Jobs:** press **Enable cleanup** if it's offered, so old job logs don't fill the free 500 MB.

These two jobs also keep the free Supabase project from being paused for inactivity.

---

## Step 9: Security check

Supabase → **Advisors → Security Advisor → Rerun linter.** There should be **no errors about tables** (Row Level Security is on everywhere). Warnings about other things are normal.

---

## Step 10: Test on your phone (about 10 minutes)

| Try | You should see |
|---|---|
| **+** → add an expense | It's saved and shows in Recent; **Undo** works. |
| Write `kofe 25k` to the bot | "Saved…" with an Undo button. |
| Analytics → Month, then **More insights** | Your spending; the health score once there's enough data. |
| Plan → add a budget, then spend 80% of it | The bot warns you. |
| Settings → **Invite friends → Share link** | A friend who opens the link is in at once, and you get a message. |
| A friend opens the bot **without** a link and taps "Ask to join" | You get the request in the bot with **Approve / Decline**, and it also appears in the Owner panel. |
| Home → Together → create a friends group, add a bill | Balances and "who owes whom". |
| Settings → **Export my data** | A JSON and a CSV file arrive in your bot chat. |

---

## Running it day to day

**Letting people in**
- **With a link:** each person shares their own invite link from **Settings → Invite friends**. People who open it are in at once (5 invites each, more as rewards).
- **Without a link:** people tap "Ask to join". You decide with the buttons in your bot chat, or in **Settings → Owner panel → Join requests**.

**Owner panel** (Settings → Owner panel)
- **Bot:** status and **Connect bot**.
- **Join requests:** Approve / Decline.
- **People:** each person's status, how many records they have (a count, never amounts), who invited them, and when they were last seen.
- **Blocking:** **Block / Unblock**. A blocked person can't open the app or use the bot. Their data is kept.
- **VIP:** **Make VIP / Remove VIP**. VIP unlocks every invite reward and gives +15 invites. The person gets a message.
- **Early access** (under each person): give that person parts of Puldon that are switched off for everyone, or make them a tester.
- **💬 Feedback:** what people sent, with who and from which screen. Each one also arrives in your chat with the bot; **reply** to it there (or tap **Answer** here) and the person gets your answer in the bot.
- **🧪 Features and early access:** switch a part of Puldon off for everyone, then give it back to chosen people or testers (they see it marked β). Everything starts on.
- **🌙 Official figures:** the Muslim Board of Uzbekistan's nisab, fitr and fidya for the year.
- **📈 Inflation and gold:** the official monthly inflation, and **Refresh now** for the Central Bank's gold prices.

**Your regular upkeep**
- **Once a month:** Owner panel → **Inflation and gold** → enter last month's official inflation (Statistics Agency, stat.uz, or the Central Bank) with the link. Everyone's inflation check uses it.
- **Once a year, before Ramadan:** Owner panel → **Official figures** → the year's nisab, fitr and fidya from the Muslim Board's announcement (muslim.uz). The bot reminds you 30 days before Ramadan. Until you enter them, zakat uses today's gold price.
- **Gold prices** update by themselves every day; press **Refresh now** once after setting up.

**Updating from edition 1.** If you already run the first owner edition: copy the new files over your project folder (choose "Replace"), then commit and push as below. Your people and their records stay: the build adds the new tables and columns on its own (`✓ migrations applied` in the build log). After it's **Ready**, open the Owner panel and press **Connect bot** once, so the bot's menu gets `/feedback`.

**Updating the app.** Change the code, then:
```bash
git add .
```
```bash
git commit -m "What changed"
```
```bash
git push
```
Vercel deploys by itself. Database changes run before the new version goes live.

**Changing the database.**
- Edit `src/db/schema.ts`, then run `npm run db:generate`. That writes the next SQL file into `drizzle/`.
- Commit it with the code. It's applied on the next deploy.

**Your own domain (optional).** Vercel → **Settings → Domains.** Then press **Connect bot** again and update the Mini App URL in BotFather.

**Handing over ownership.** Change `OWNER_TELEGRAM_ID` in Vercel, then **Redeploy**.

**Backups.**
- **Each person:** can export their own data at any time (JSON to re-import, CSV for Excel).
- **The whole database:** the Supabase free plan doesn't keep backups you can restore yourself. For important use, either:
  - upgrade Supabase to a paid plan (daily backups); or
  - from time to time run `pg_dump` with your `DATABASE_URL_DIRECT` and keep the file somewhere safe.

**Limits of the free plans.**
- **Supabase:** 500 MB of data, which is plenty for thousands of people's records.
- **Vercel:** the daily job runs once a day; the Supabase job covers the 10-minute work.

---

## When something goes wrong

| You see | Cause | Fix |
|---|---|---|
| Build: `✗ … [YOUR-PASSWORD]` | The placeholder is still in a connection string | Put the real password in both strings, redeploy |
| Build: `✗ Wrong database password` | A typo, or symbols in the password | Reset the password to letters and digits (Supabase → Database → Settings), update **both** strings, redeploy |
| Build: `✗ … "Direct connection" (IPv6 only)` | You used `db.xxxx.supabase.co` | Use the **pooler** strings |
| Build: `✗ … Session pooler (port 5432)` | The two strings are swapped | 6543 → `DATABASE_URL`, 5432 → `DATABASE_URL_DIRECT` |
| Build: `✗ DATABASE_URL_DIRECT is not set` | It's missing, or not set for Production | Add it for Production, redeploy |
| `/api/health` shows settings below 7/7 | A value is missing, or was pasted with quotes or spaces | The Owner panel names which one; re-paste it in Vercel, redeploy |
| The bot doesn't answer `/start` | The bot isn't connected yet, or the site address changed | Owner panel → **Connect bot** |
| You're not recognised as the owner | `OWNER_TELEGRAM_ID` isn't exactly your number | Check with @userinfobot, fix it in Vercel, redeploy |
| Cron check shows **403** | The Vault secret ≠ `CRON_SECRET` | Edit the Vault secret |
| Cron check shows **404** | Wrong address in the job | Run `docs/supabase-cron.sql` again with the right address |
| Email: "Supabase project paused" | 7 days without activity (the jobs weren't running) | Restore the project in Supabase, then check step 8 |
| Errors in the app | — | Vercel → your project → **Logs** shows what failed (never secrets) |
