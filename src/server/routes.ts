import { and, eq } from 'drizzle-orm';
import { getDb } from '@/db';
import { budgets, categories, joinRequests, users } from '@/db/schema';
import type { Currency } from '@/lib/money';
import { converter } from './rates';
import type { Period } from '@/lib/analytics';
import { ACCENTS, REWARD_ACCENTS } from '@/lib/categories';
import { parseOperation } from '@/lib/parser';
import { selfAuth, type Auth } from './auth';
import { deleteAccount, exportForUser } from './export';
import { handleUpdate, type TgUpdate } from './bot';
import { checkInitData } from './initdata';
import { dailyJob, tickJob } from './jobs';
import * as money from './money';
import { analyticsData, homeData } from './overview';
import * as plan from './plan';
import { importForUser, listImports, undoImport } from './importer';
import { previewInvite } from './circles';
import { globalRates, latestRates, RATE_SOURCES, ratesFor, refreshRates, type MyRates } from './rates';
import { bad, fail, json, notFound, ok, route, type AuthedCtx, HttpError } from './router';
import { cleanPay, type PayCfg } from '@/lib/paydays';
import { allowed, featureMap } from './features';
import { sameSecret } from './secret';
import { issueSession, webhookSecret } from './session';
import { publicStatus } from './status';
import * as owner from './owner';
import { botUsername } from './telegram';
import * as people from './users';
import * as v from './validate';
import { learnProfile } from './learn';

/**
 * Every API route of the app, in one list. Each line shows who may call it (see router.ts).
 */

// After every saved operation: does an invited friend now count for their inviter's rewards?
money.onOperationSaved((userId) => people.checkActiveFriend(userId));

// ───────────────────────────── Public ─────────────────────────────

route('GET', '/health', 'public', async () => {
  const s = await publicStatus();
  return json(s, s.ok ? 200 : 503);
});

/**
 * Telegram login. The page sends Telegram's signed initData; the server checks the signature with the
 * bot token and answers with a session. An invite code (start parameter "inv_…") is used right away.
 */
route('POST', '/auth/telegram', 'public', async ({ body }) => {
  let token: string;
  try {
    token = (process.env.TELEGRAM_BOT_TOKEN ?? '').trim();
    if (!token || !process.env.SESSION_SECRET?.trim()) return fail(503, 'not_configured');
  } catch {
    return fail(503, 'not_configured');
  }
  const raw = typeof body.initData === 'string' ? body.initData.slice(0, 8192) : '';
  const data = checkInitData(raw, token);
  if (typeof data === 'string') return fail(401, `init_data_${data}`);
  let user = await people.upsertTelegramUser(data.user);
  const startParam = data.startParam ?? (typeof body.startParam === 'string' ? body.startParam.slice(0, 64) : null);
  let invite: string | null = null;
  // A family / friends group link (c_<code>): the page shows what it is and asks before joining.
  const circleInvite = startParam?.startsWith('c_') ? await previewInvite(startParam.slice(2, 22)) : null;
  if (startParam?.startsWith('inv_') && user.status !== 'active') {
    invite = await people.redeemInvite(user, startParam.slice(4));
    const { db } = await getDb();
    [user] = await db.select().from(users).where(eq(users.id, user.id)).limit(1);
  }
  const session = issueSession({ sub: user.id, tid: user.telegramId });
  const auth = selfAuth(user);
  {
    const { db } = await getDb();
    await db.update(users).set({ lastSeenAt: new Date() }).where(eq(users.id, user.id));
  }
  return ok({ token: session, me: await profile(auth), invite, circleInvite });
});

/** The bot webhook. Telegram must send our secret token header; anything else is refused. */
route('POST', '/telegram', 'public', async ({ req, body }) => {
  let expected: string;
  try {
    expected = webhookSecret();
  } catch {
    return fail(503, 'not_configured');
  }
  const given = req.headers.get('x-telegram-bot-api-secret-token') ?? '';
  if (!sameSecret(given, expected)) return fail(403, 'forbidden');
  await handleUpdate(body as unknown as TgUpdate);
  return ok();
});

route('GET', '/cron', 'cron', async () => ok({ job: 'daily', results: await dailyJob() }));
route('POST', '/cron/tick', 'cron', async () => ok({ job: 'tick', results: await tickJob() }));

// ───────────────────────────── Me ─────────────────────────────

async function profile(auth: Auth) {
  const u = auth.user;
  const active = u.status === 'active' || auth.role === 'owner';
  const invite = active ? await people.inviteStats(u) : null;
  const { db } = await getDb();
  const [req] = await db.select().from(joinRequests).where(and(eq(joinRequests.userId, u.id), eq(joinRequests.status, 'pending'))).limit(1);
  return {
    id: u.id,
    telegramId: u.telegramId,
    firstName: u.firstName,
    lastName: u.lastName,
    username: u.username,
    lang: u.lang,
    theme: u.theme,
    accent: u.accent,
    skin: u.skin ?? null,
    mainCurrency: u.mainCurrency,
    displayCurrency: u.displayCurrency ?? null,
    rateSource: u.rateSource ?? 'cbu',
    myRates: (u.myRates ?? {}) as MyRates,
    status: auth.role === 'owner' ? 'active' : u.status,
    onboarded: u.onboarded,
    hideAmounts: u.hideAmounts,
    lockEnabled: u.lockEnabled,
    notifyBudget: u.notifyBudget,
    notifyRecurring: u.notifyRecurring,
    notifyWeekly: u.notifyWeekly,
    notifyDebts: u.notifyDebts,
    notifyGroups: u.notifyGroups,
    islamicEnabled: Boolean((u.islamic as { enabled?: boolean } | null)?.enabled),
    budgetMethod: u.budgetMethod ?? 'safe',
    learn: learnProfile(u),
    monthlyIncomeMinor: u.monthlyIncomeMinor,
    savingsPct: u.savingsPct,
    planManualMinor: u.planManualMinor,
    payCfg: cleanPay(u.payCfg),
    features: await featureMap(u),
    earlyTester: u.earlyTester,
    botStarted: u.botStarted,
    isOwner: auth.role === 'owner',
    pendingRequest: Boolean(req),
    invite,
    botUsername: botUsername(),
  };
}

route('GET', '/me', 'user', async (ctx) => {
  const { auth } = ctx;
  if ((!auth.user.lastSeenAt || Date.now() - auth.user.lastSeenAt.getTime() > 10 * 60000)) {
    const { db } = await getDb();
    await db.update(users).set({ lastSeenAt: new Date() }).where(eq(users.id, auth.userId));
  }
  return ok({ me: await profile(auth) });
});

route('POST', '/me/join', 'user', async ({ auth, body }) => {
  const r = await people.requestJoin(auth.user, v.str(body.note, 'note', { max: 300, optional: true }));
  return ok({ result: r });
});

route('POST', '/me/invite', 'user', async ({ auth, body }) => {
  const r = await people.redeemInvite(auth.user, v.reqStr(body.code, 'code', 40).replace(/^inv_/, ''));
  return ok({ result: r });
});

/** Pay days (Stage K): one pay a month, an advance + a salary, or irregular income. */
function payCfgValue(x: unknown): PayCfg {
  const b = (x ?? {}) as Record<string, unknown>;
  const mode = v.oneOf(b.mode ?? 'monthly', ['monthly', 'two', 'irregular'] as const, 'mode');
  const reservePct = b.reservePct === undefined ? 10 : v.reqInt(b.reservePct, 'reservePct', { min: 0, max: 50 });
  if (mode !== 'two') return { mode, days: [], amounts: [], reservePct };
  if (!Array.isArray(b.days) || b.days.length !== 2 || !Array.isArray(b.amounts) || b.amounts.length !== 2) throw bad('invalid', { field: 'days' });
  const days = b.days.map((d, i) => v.reqInt(d, `days.${i}`, { min: 1, max: 28 }));
  if (days[0] === days[1]) throw bad('invalid', { field: 'days' });
  const amounts = b.amounts.map((a) => v.reqAmount(a));
  return { mode, days, amounts, reservePct };
}

route('PATCH', '/me/settings', 'user', async (ctx) => {
  const { auth, body } = ctx;
  const patch: Partial<typeof users.$inferInsert> = {};
  if (body.lang !== undefined) patch.lang = v.oneOf(body.lang, ['uz', 'ru', 'en'] as const, 'lang');
  if (body.theme !== undefined) patch.theme = v.oneOf(body.theme, ['auto', 'light', 'dark'] as const, 'theme');
  const member = auth.user.status === 'active' || auth.role === 'owner';
  if (member) {
    if (body.accent !== undefined) {
      if (body.accent === null) patch.accent = null;
      else {
        const c = v.color(body.accent, 'accent');
        const rewards = (await people.inviteStats(auth.user)).rewards;
        if (!ACCENTS.includes(c) && !(REWARD_ACCENTS.includes(c) && rewards.extraAccents)) throw bad('reward_locked');
        patch.accent = c;
      }
    }
    if (body.skin !== undefined) {
      if (body.skin === null) patch.skin = null;
      else {
        v.oneOf(body.skin, ['rishton'] as const, 'skin');
        if (!(await people.inviteStats(auth.user)).rewards.rishton) throw bad('reward_locked');
        patch.skin = 'rishton';
      }
    }
    if (body.mainCurrency !== undefined) patch.mainCurrency = v.currency(body.mainCurrency, 'mainCurrency');
    if (body.notifyGroups !== undefined) patch.notifyGroups = v.bool(body.notifyGroups, 'notifyGroups');
    if (body.displayCurrency !== undefined) patch.displayCurrency = body.displayCurrency === null ? null : v.currency(body.displayCurrency, 'displayCurrency');
    if (body.rateSource !== undefined) patch.rateSource = v.oneOf(body.rateSource, RATE_SOURCES, 'rateSource');
    if (body.myRates !== undefined) patch.myRates = await typedRates(auth.user.myRates as MyRates | null, body.myRates);
    for (const k of ['hideAmounts', 'lockEnabled', 'notifyBudget', 'notifyRecurring', 'notifyWeekly', 'notifyDebts', 'onboarded'] as const) {
      if (body[k] !== undefined) patch[k] = v.bool(body[k], k);
    }
    if (body.monthlyIncomeMinor !== undefined) patch.monthlyIncomeMinor = v.amount(body.monthlyIncomeMinor, 'monthlyIncomeMinor', true);
    if (body.planManualMinor !== undefined) patch.planManualMinor = v.amount(body.planManualMinor, 'planManualMinor', true);
    if (body.savingsPct !== undefined) patch.savingsPct = v.reqInt(body.savingsPct, 'savingsPct', { min: 0, max: 90 });
    if (body.payCfg !== undefined) {
      if (!(await allowed(auth.user, 'paydays'))) throw new HttpError(404, 'not_found');
      patch.payCfg = payCfgValue(body.payCfg);
    }
  }
  if (patch.mainCurrency && patch.mainCurrency !== auth.user.mainCurrency) {
    // Plan amounts and budgets are kept in the main currency: convert them at today's rate,
    // so a 5 000 000 so'm plan doesn't become a $5 000 000 plan.
    const { convert } = await converter(auth.user);
    const from = auth.user.mainCurrency as Currency;
    const to = patch.mainCurrency as Currency;
    const conv = (m: number | null | undefined) => {
      if (m === null || m === undefined) return m;
      const c = convert(m, from, to);
      if (c === null) throw bad('rate_missing');
      return Math.max(1, c);
    };
    if (body.monthlyIncomeMinor === undefined) patch.monthlyIncomeMinor = conv(auth.user.monthlyIncomeMinor);
    if (body.planManualMinor === undefined) patch.planManualMinor = conv(auth.user.planManualMinor);
    const pc = cleanPay(patch.payCfg ?? auth.user.payCfg);
    if (body.payCfg === undefined && pc.amounts.length) patch.payCfg = { ...pc, amounts: pc.amounts.map((a) => conv(a) as number) };
    const { db } = await getDb();
    for (const b of await db.select().from(budgets).where(eq(budgets.userId, auth.userId))) {
      await db.update(budgets).set({ amountMinor: conv(b.amountMinor) as number }).where(eq(budgets.id, b.id));
    }
  }
  if (Object.keys(patch).length) {
    const { db } = await getDb();
    await db.update(users).set(patch).where(eq(users.id, auth.userId));
    if (patch.lang && auth.user.status === 'active') {
      // Rename the person's default categories into the new language (custom names stay).
      await renameDefaultCategories(auth.userId, auth.user.lang, patch.lang as 'uz' | 'ru' | 'en');
    }
  }
  const { db } = await getDb();
  const [u] = await db.select().from(users).where(eq(users.id, auth.userId)).limit(1);
  return ok({ me: await profile({ ...auth, user: u }) });
});

async function renameDefaultCategories(userId: number, from: string, to: 'uz' | 'ru' | 'en') {
  const { DEFAULT_CATEGORIES, defaultCategoryName } = await import('@/lib/categories');
  const { ISLAMIC_CATEGORIES } = await import('@/lib/islamic');
  const { db } = await getDb();
  const mine = await db.select().from(categories).where(eq(categories.userId, userId));
  for (const c of mine) {
    const d = [...DEFAULT_CATEGORIES, ...ISLAMIC_CATEGORIES].find((x) => x.key === c.key);
    if (d && c.name === defaultCategoryName(d, from === 'ru' || from === 'en' ? from : 'uz')) {
      await db.update(categories).set({ name: defaultCategoryName(d, to) }).where(eq(categories.id, c.id));
    }
  }
}

route('GET', '/invite', 'member', async ({ auth }) => ok({ invite: await people.inviteStats(auth.user), friends: await people.invitedFriends(auth.user) }));

route('POST', '/me/export', 'member', async ({ auth }) => {
  await exportForUser(auth);
  return ok();
});

/** Import of the person's own Puldon export (base64 of the .json.gz or .json file). Adds, skips duplicates. */
route('POST', '/me/import', 'member', async ({ auth, body }) => {
  const b64 = typeof body.file === 'string' ? body.file : '';
  if (!b64 || !/^[A-Za-z0-9+/=\s]+$/.test(b64)) throw bad('import_unreadable');
  const r = await importForUser(auth, Buffer.from(b64, 'base64'), v.str(body.name, 'name', { max: 120, optional: true }));
  return ok({ import: r });
});
route('GET', '/me/imports', 'member', async ({ auth }) => ok({ imports: await listImports(auth.userId) }));
route('POST', '/me/imports/:id/undo', 'member', async ({ auth, params }) => ok(await undoImport(auth, v.id(params.id))));

route('POST', '/me/delete', 'user', async ({ auth, body }) => {
  if (body.confirm !== true) throw bad('confirm_required');
  if (auth.role === 'owner') throw bad('owner_cannot_delete');
  await deleteAccount(auth.user);
  return ok();
});

// ───────────────────────────── Data for the app ─────────────────────────────

/** The person's rates for "Show amounts in" (UZS per unit), the day, their source, and the gaps filled by the Central Bank. */
async function ratesForPage(u: Parameters<typeof ratesFor>[0]) {
  const r = await ratesFor(u);
  return { day: r.day, table: r.table, source: r.source, fallback: r.fallback };
}

/** "My rate" typed by hand: { USD: 12850.5 } sets it, { USD: null } forgets it. Must be near the market (typo guard). */
async function typedRates(current: MyRates | null, input: unknown): Promise<MyRates> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw bad('invalid', { field: 'myRates' });
  const next: MyRates = { ...(current ?? {}) };
  const cb = (await latestRates()).table;
  for (const [k, raw] of Object.entries(input as Record<string, unknown>)) {
    const c = v.currency(k, 'myRates');
    if (c === 'UZS') throw bad('invalid', { field: 'myRates' });
    if (raw === null) {
      delete next[c];
      continue;
    }
    const n = typeof raw === 'number' ? raw : Number(String(raw).replace(/\s/g, '').replace(',', '.'));
    const ref = cb[c];
    if (!Number.isFinite(n) || n <= 0 || n > 1e7 || (ref && (n < ref * 0.5 || n > ref * 2))) throw bad('rate_unlikely', { field: c });
    next[c] = { uzsPerUnit: Math.round(n * 100) / 100, at: new Date().toISOString(), from: 'manual' };
  }
  return next;
}

/** Everything the "Exchange rate" screen compares: Central Bank, global market and the person's own. */
route('GET', '/rates', 'member', async ({ auth }) => {
  const [cb, g] = await Promise.all([latestRates(), globalRates()]);
  return ok({
    source: auth.user.rateSource ?? 'cbu',
    cbu: { table: cb.table, day: cb.day },
    global: { table: g.table, day: g.day, ok: g.ok },
    mine: (auth.user.myRates ?? {}) as MyRates,
  });
});

route('GET', '/bootstrap', 'member', async ({ auth }) => {
  const { db } = await getDb();
  await people.ensureDefaults(db, auth.user);
  return ok({
    accounts: await money.listAccounts(auth.userId),
    categories: await money.listCategories(auth.userId),
    templates: await plan.listTemplates(auth.userId),
    rates: await ratesForPage(auth.user),
  });
});

route('GET', '/home', 'member', async ({ auth }) => ok({ home: await homeData(auth) }));

route('GET', '/analytics', 'member', async ({ auth, url }) => {
  const period = v.oneOf(url.searchParams.get('period') ?? 'month', ['day', 'week', 'month', 'year'] as const, 'period') as Period;
  const offset = v.reqInt(url.searchParams.get('offset') ?? '0', 'offset', { min: 0, max: 600 });
  return ok({ analytics: await analyticsData(auth, period, offset) });
});

// Accounts
route('GET', '/accounts', 'member', async ({ auth }) => ok({ accounts: await money.listAccounts(auth.userId) }));
route('POST', '/accounts', 'member', async ({ auth, body }) => ok({ account: await money.createAccount(auth, body) }));
route('PATCH', '/accounts/:id', 'member', async ({ auth, body, params }) => ok({ account: await money.updateAccount(auth, v.id(params.id), body) }));
route('DELETE', '/accounts/:id', 'member', async ({ auth, params }) => ok(await money.deleteAccount(auth, v.id(params.id))));

// Categories (extra icons/colours unlock with 3 active friends)
const extraLook = async (auth: Auth) => (await people.inviteStats(auth.user)).rewards.extraIcons;
route('GET', '/categories', 'member', async ({ auth }) => ok({ categories: await money.listCategories(auth.userId) }));
route('POST', '/categories', 'member', async ({ auth, body }) => ok({ category: await money.createCategory(auth, body, await extraLook(auth)) }));
route('PATCH', '/categories/:id', 'member', async ({ auth, body, params }) => ok({ category: await money.updateCategory(auth, v.id(params.id), body, await extraLook(auth)) }));
route('DELETE', '/categories/:id', 'member', async ({ auth, params }) => ok(await money.deleteCategory(auth, v.id(params.id))));

// Operations
route('GET', '/operations', 'member', async ({ auth, url }) => {
  const q = url.searchParams;
  const date = (k: string) => {
    const s = q.get(k);
    if (!s) return undefined;
    const d = new Date(s);
    if (Number.isNaN(d.getTime())) throw bad('invalid', { field: k });
    return d;
  };
  const beforeAt = date('beforeAt');
  const beforeId = q.get('beforeId');
  const r = await money.listOperations(auth.userId, {
    from: date('from'),
    to: date('to'),
    type: q.get('type') ? v.oneOf(q.get('type'), ['expense', 'income', 'transfer'] as const, 'type') : undefined,
    accountId: q.get('accountId') ? v.id(q.get('accountId'), 'accountId') : undefined,
    categoryId: q.get('categoryId') ? v.id(q.get('categoryId'), 'categoryId') : undefined,
    q: q.get('q') ? (v.str(q.get('q'), 'q', { max: 60 }) ?? undefined) : undefined,
    before: beforeAt && beforeId ? { at: beforeAt, id: v.id(beforeId, 'beforeId') } : undefined,
    limit: q.get('limit') ? v.reqInt(q.get('limit'), 'limit', { min: 1, max: 200 }) : 50,
  });
  return ok(r);
});
route('GET', '/operations/:id', 'member', async ({ auth, params }) => ok({ operation: await money.getOperation(auth.userId, v.id(params.id)) }));
route('POST', '/operations', 'member', async ({ auth, body }) => ok({ operation: await money.createOperation(auth.userId, body, { auth }) }));
route('PATCH', '/operations/:id', 'member', async ({ auth, body, params }) => ok({ operation: await money.updateOperation(auth, v.id(params.id), body) }));
route('DELETE', '/operations/:id', 'member', async ({ auth, params }) => {
  await money.deleteOperation(auth, v.id(params.id));
  return ok();
});
route('POST', '/operations/:id/restore', 'member', async ({ auth, params }) => ok({ operation: await money.restoreOperation(auth, v.id(params.id)) }));

/** Smart text field on the Add screen: "кофе 25к на Uzcard" → amount, account, category, date. */
route('POST', '/parse', 'member', async ({ auth, body }) => {
  const text = v.reqStr(body.text, 'text', 300);
  const accts = (await money.listAccounts(auth.userId)).filter((a) => !a.archived);
  const p = parseOperation(text, { defaultCurrency: auth.user.mainCurrency as never, accountNames: accts.map((a) => a.name) });
  if (!p.ok) return ok({ parsed: p });
  let account = p.accountName ? accts.find((a) => a.name === p.accountName) : undefined;
  if (!account && p.currencyExplicit) account = accts.find((a) => a.currency === p.currency);
  const incomeKeys = ['salary', 'freelance', 'business', 'bonus', 'gift_income', 'refund', 'investment', 'other_income'];
  const type = p.type ?? (p.categoryKey && incomeKeys.includes(p.categoryKey) ? 'income' : 'expense');
  const cats = await money.listCategories(auth.userId);
  let key = p.categoryKey;
  if (key === 'gifts' && type === 'income') key = 'gift_income';
  const cat = cats.find((c) => c.key === key && c.kind === type && !c.hidden);
  return ok({ parsed: p, type, accountId: account?.id ?? null, categoryId: cat?.id ?? null, currencyMismatch: p.currencyExplicit && !account });
});

// ───────────────────────────── Planning (Stage D) ─────────────────────────────

route('GET', '/plan', 'member', async ({ auth }) =>
  ok({
    budgets: await plan.listBudgets(auth.user),
    recurring: await plan.listRecurring(auth.userId),
    goals: await plan.listGoals(auth.userId),
    debts: await plan.listDebts(auth.userId),
  }),
);
route('POST', '/budgets', 'member', async ({ auth, body }) => ok({ budget: await plan.saveBudget(auth, body) }));
route('DELETE', '/budgets/:id', 'member', async ({ auth, params }) => {
  await plan.deleteBudget(auth, v.id(params.id));
  return ok();
});
route('POST', '/recurring', 'member', async ({ auth, body }) => ok({ item: await plan.createRecurring(auth, body) }));
route('PATCH', '/recurring/:id', 'member', async ({ auth, body, params }) => ok({ item: await plan.updateRecurring(auth, v.id(params.id), body) }));
route('DELETE', '/recurring/:id', 'member', async ({ auth, params }) => {
  await plan.deleteRecurring(auth, v.id(params.id));
  return ok();
});
route('POST', '/goals', 'member', async ({ auth, body }) => ok({ goal: await plan.createGoal(auth, body) }));
route('PATCH', '/goals/:id', 'member', async ({ auth, body, params }) => ok({ goal: await plan.updateGoal(auth, v.id(params.id), body) }));
route('DELETE', '/goals/:id', 'member', async ({ auth, params }) => {
  await plan.deleteGoal(auth, v.id(params.id));
  return ok();
});
route('POST', '/goals/:id/entries', 'member', async ({ auth, body, params }) => ok({ goal: await plan.addGoalEntry(auth, v.id(params.id), body) }));
route('POST', '/debts', 'member', async ({ auth, body }) => ok({ debt: await plan.createDebt(auth, body) }));
route('PATCH', '/debts/:id', 'member', async ({ auth, body, params }) => ok({ debt: await plan.updateDebt(auth, v.id(params.id), body) }));
route('DELETE', '/debts/:id', 'member', async ({ auth, params }) => {
  await plan.deleteDebt(auth, v.id(params.id));
  return ok();
});
route('POST', '/debts/:id/pay', 'member', async ({ auth, body, params }) => ok({ debt: await plan.payDebt(auth, v.id(params.id), body) }));
route('GET', '/templates', 'member', async ({ auth }) => ok({ templates: await plan.listTemplates(auth.userId) }));
route('POST', '/templates', 'member', async ({ auth, body }) => ok({ template: await plan.createTemplate(auth, body) }));
route('PATCH', '/templates/:id', 'member', async ({ auth, body, params }) => ok({ template: await plan.updateTemplate(auth, v.id(params.id), body) }));
route('DELETE', '/templates/:id', 'member', async ({ auth, params }) => {
  await plan.deleteTemplate(auth, v.id(params.id));
  return ok();
});
route('POST', '/templates/:id/use', 'member', async ({ auth, params }) => ok({ operation: await plan.useTemplate(auth, v.id(params.id)) }));

// ───────────────────────────── Owner ─────────────────────────────

/** Is the bot connected, the site address, how many people (by status). */
route('GET', '/owner/status', 'owner', async () => ok({ status: await owner.ownerStatus() }));

/** "Connect bot": webhook, commands, names and descriptions in 3 languages, the menu button. Uses the address the owner is on. */
route('POST', '/owner/connect-bot', 'owner', async (ctx) => {
  const origin = new URL(ctx.req.url).origin;
  const forwardedHost = ctx.req.headers.get('x-forwarded-host');
  const site = forwardedHost ? `https://${forwardedHost.split(',')[0].trim()}` : origin;
  return ok(await owner.connectBot(site));
});

route('GET', '/owner/people', 'owner', async () => ok({ people: await owner.peopleList(), requests: await owner.pendingRequests() }));

route('POST', '/owner/requests/:id', 'owner', async (ctx) => ok({ result: await people.decideJoin(v.id(ctx.params.id), v.bool(ctx.body.approve, 'approve'), ctx.auth.user) }));

/** Block / unblock, VIP on / off. */
route('PATCH', '/owner/people/:id', 'owner', async (ctx) => {
  const { db } = await getDb();
  const [u] = await db.select().from(users).where(eq(users.id, v.id(ctx.params.id))).limit(1);
  if (!u) throw notFound();
  if (ctx.body.blocked !== undefined) await people.setBlocked(u, v.bool(ctx.body.blocked, 'blocked'));
  if (ctx.body.vip !== undefined) await people.setVip(u, v.bool(ctx.body.vip, 'vip'));
  return ok({ people: await owner.peopleList() });
});
