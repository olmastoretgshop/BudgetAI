import { lt } from 'drizzle-orm';
import { getDb } from '@/db';
import { sentKeys } from '@/db/schema';
import { tashkentParts } from '@/lib/dates';
import { purgeOldUpdates } from './bot';
import { purgeDeletedOperations } from './money';
import { debtReminders, processDueRecurring, weeklySummaries } from './plan';
import { refreshGlobalRates, refreshRates } from './rates';
import { gapReminders } from './friends';
import { familySummaries, processAllowances } from './family';
import { islamicReminders, refreshMetals } from './islamic';
import { groupIslamicReminders } from './groupIslamic';
import { touchHeartbeat } from './status';
import { officialReminder } from './learn';
import { loanReminders } from './loans';
import { depositReminders, netWorthSnapshots, refreshGoldPrices } from './wealth';
import { meterReminders, reviewMessages, subscriptionReminders } from './household';
import { bigCostsDaily, envelopesMonthEnd, kakeiboReminders, week52Reminders, wishReminders } from './budgeting';

/**
 * Scheduled work. Every step is independent: one failing step is logged and the others still run.
 *  • daily (Vercel cron, 04:00 UTC = 09:00 Tashkent): keep-alive, exchange rates, gold/silver prices,
 *    regular payments, debt reminders, clean-up.
 *  • tick (Supabase pg_cron, every 10 minutes): keep-alive, reminders and summaries at the right local time,
 *    pocket money, and a second chance for regular payments if the daily run was missed.
 */
type StepResult = { step: string; ok: boolean; result?: unknown; error?: string };

async function step(results: StepResult[], name: string, fn: () => Promise<unknown>) {
  try {
    results.push({ step: name, ok: true, result: await fn() });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    results.push({ step: name, ok: false, error: message });
    console.error(`[job] ${name} failed:`, message);
  }
}

export async function dailyJob(now = new Date()) {
  const results: StepResult[] = [];
  await step(results, 'heartbeat', () => touchHeartbeat('daily'));
  await step(results, 'rates', () => refreshRates());
  await step(results, 'rates_global', () => refreshGlobalRates());
  await step(results, 'metals', () => refreshMetals());
  await step(results, 'recurring', () => processDueRecurring(now));
  await step(results, 'debts', () => debtReminders(now));
  await step(results, 'big_costs', () => bigCostsDaily(now));
  await step(results, 'islamic_official', () => officialReminder(now));
  await step(results, 'gold_cbu', () => refreshGoldPrices());
  await step(results, 'deposits', () => depositReminders(now));
  await step(results, 'networth', () => netWorthSnapshots(now));
  await step(results, 'envelopes_month_end', () => envelopesMonthEnd(now));
  await step(results, 'cleanup', async () => {
    await purgeDeletedOperations();
    await purgeOldUpdates();
    const { db } = await getDb();
    await db.delete(sentKeys).where(lt(sentKeys.createdAt, new Date(now.getTime() - 120 * 86400000)));
  });
  return results;
}

export async function tickJob(now = new Date()) {
  const results: StepResult[] = [];
  const p = tashkentParts(now);
  await step(results, 'heartbeat', () => touchHeartbeat('tick'));
  if (p.hour >= 10) {
    await step(results, 'recurring', () => processDueRecurring(now));
    await step(results, 'debts', () => debtReminders(now));
    await step(results, 'gap_reminders', () => gapReminders(now));
    await step(results, 'family_summaries', () => familySummaries(now));
    await step(results, 'islamic_reminders', () => islamicReminders(now));
    await step(results, 'group_islamic_reminders', () => groupIslamicReminders(now));
    await step(results, 'wishes', () => wishReminders(now));
    await step(results, 'week52', () => week52Reminders(now));
    await step(results, 'envelopes_month_end', () => envelopesMonthEnd(now));
    await step(results, 'loans', () => loanReminders(now));
    await step(results, 'meters', () => meterReminders(now));
    await step(results, 'subscriptions', () => subscriptionReminders(now));
    await step(results, 'reviews', () => reviewMessages(now));
  }
  await step(results, 'kakeibo', () => kakeiboReminders(now));
  await step(results, 'allowances', () => processAllowances(now));
  await step(results, 'weekly', () => weeklySummaries(now));
  return results;
}
