import { gzipSync } from 'node:zlib';
import { eq } from 'drizzle-orm';
import { getDb, type DB } from '@/db';
import * as S from '@/db/schema';
import { formatDateTime, formatDate } from '@/lib/dates';
import { formatMinor, type Currency } from '@/lib/money';
import type { Auth, UserRow } from './auth';
import { msg } from './messages';
import { HttpError } from './router';
import { tg, TgError } from './telegram';
import { detachUserEverywhere } from './circles';

/**
 * A person's own data, as files in their own bot chat:
 *  • "Export my data": a JSON file (to import back into Puldon) and a CSV file (for Excel);
 *  • deleting an account: the same two files are sent first, then everything is deleted.
 * Nothing about one person is ever sent to anyone else.
 */

const PERSONAL = {
  accounts: S.accounts,
  categories: S.categories,
  operations: S.operations,
  budgets: S.budgets,
  recurring: S.recurring,
  goals: S.goals,
  goal_entries: S.goalEntries,
  debts: S.debts,
  debt_payments: S.debtPayments,
  templates: S.templates,
  join_requests: S.joinRequests,
  // Budgeting methods and money tools
  month_notes: S.monthNotes,
  envelopes: S.envelopes,
  envelope_moves: S.envelopeMoves,
  big_costs: S.bigCosts,
  wishes: S.wishes,
  personal_challenges: S.personalChallenges,
  challenge_marks: S.challengeMarks,
  // Learn
  lesson_progress: S.lessonProgress,
  checkups: S.checkups,
  // Loans, savings, wealth, utilities
  loans: S.loans,
  loan_payments: S.loanPayments,
  deposits: S.deposits,
  deposit_credits: S.depositCredits,
  gold_items: S.goldItems,
  valuables: S.valuables,
  meters: S.meters,
  meter_readings: S.meterReadings,
  subscription_marks: S.subscriptionMarks,
  networth_snapshots: S.networthSnapshots,
  // Feedback sent to the owner (group chat messages belong to the group and stay there as the person's name)
  feedback: S.feedback,
} as const;

export interface PersonalBackup {
  json: Buffer;
  csv: Buffer;
  accounts: number;
  operations: number;
  first: Date | null;
  last: Date | null;
}

export async function buildPersonalBackup(user: UserRow): Promise<PersonalBackup> {
  const { db } = await getDb();
  const data: Record<string, unknown[]> = {};
  for (const [name, table] of Object.entries(PERSONAL)) {
    data[name] = await db.select().from(table).where(eq(table.userId, user.id));
  }
  const ops = (data.operations as S.Operation[]).filter((o) => !o.deletedAt).sort((a, b) => a.occurredAt.getTime() - b.occurredAt.getTime());
  const json = JSON.stringify({ app: 'puldon', kind: 'person', format: 1, createdAt: new Date().toISOString(), user, data });

  const accName = new Map((data.accounts as S.Account[]).map((a) => [a.id, a.name]));
  const catName = new Map((data.categories as S.Category[]).map((c) => [c.id, c.name]));
  const q = (s: string | null | undefined) => `"${(s ?? '').replace(/"/g, '""')}"`;
  const lines = ['date,type,amount,currency,account,to_account,category,note'];
  for (const o of ops) {
    lines.push(
      [
        q(formatDateTime(o.occurredAt)),
        o.type,
        q(formatMinor(o.amountMinor, o.currency as Currency).replace(/ /g, '').replace('−', '-')),
        o.currency,
        q(accName.get(o.accountId)),
        q(o.toAccountId ? accName.get(o.toAccountId) : ''),
        q(o.categoryId ? catName.get(o.categoryId) : ''),
        q(o.note),
      ].join(','),
    );
  }
  // UTF-8 with a byte-order mark, so Excel reads Cyrillic and Uzbek letters correctly.
  const csv = Buffer.concat([Buffer.from([0xef, 0xbb, 0xbf]), Buffer.from(lines.join('\r\n'), 'utf8')]);
  return {
    json: gzipSync(Buffer.from(json, 'utf8')),
    csv,
    accounts: (data.accounts as unknown[]).length,
    operations: ops.length,
    first: ops[0]?.occurredAt ?? null,
    last: ops[ops.length - 1]?.occurredAt ?? null,
  };
}

const fileStamp = (u: UserRow) => `puldon-${new Date().toISOString().slice(0, 10)}`;

async function sendDocToUser(chatId: number, name: string, bytes: Buffer, caption?: string) {
  await tg('sendDocument', { chat_id: chatId, caption, parse_mode: 'HTML' }, { field: 'document', name, bytes, mime: name.endsWith('.csv') ? 'text/csv' : 'application/gzip' });
}

/** "Export my data": both files to the person's own bot chat. */
export async function exportForUser(auth: Auth) {
  const u = auth.user;
  const b = await buildPersonalBackup(u);
  try {
    await sendDocToUser(u.telegramId, `${fileStamp(u)}.json.gz`, b.json, msg(u.lang, 'export_caption', { date: formatDate(new Date()) }));
    await sendDocToUser(u.telegramId, `${fileStamp(u)}.csv`, b.csv);
  } catch (err) {
    if (err instanceof TgError && (err.code === 403 || err.code === 400)) throw new HttpError(409, 'start_bot_first');
    throw err;
  }
}

/**
 * Deletes the person's account and all their data, at their own request. Their files are sent to them first
 * (best effort: they may have blocked the bot). In family and friends groups they stay as a plain name,
 * so the others' history is intact. This cannot be undone.
 */
export async function deleteAccount(target: UserRow) {
  const b = await buildPersonalBackup(target);
  try {
    await sendDocToUser(target.telegramId, `${fileStamp(target)}.json.gz`, b.json, msg(target.lang, 'deleted_caption', { date: formatDate(new Date()) }));
    await sendDocToUser(target.telegramId, `${fileStamp(target)}.csv`, b.csv);
  } catch {
    /* they may have blocked the bot */
  }
  const { db } = await getDb();
  await db.transaction(async (tx) => {
    const t = tx as unknown as DB;
    for (const table of Object.values(PERSONAL)) await t.delete(table).where(eq(table.userId, target.id));
    await t.delete(S.imports).where(eq(S.imports.userId, target.id));
    await detachUserEverywhere(t, target.id);
    await t.delete(S.botStates).where(eq(S.botStates.telegramId, target.telegramId));
    // People they invited stay; they just no longer have an inviter.
    await t.update(S.users).set({ invitedBy: null }).where(eq(S.users.invitedBy, target.id));
    await t.delete(S.users).where(eq(S.users.id, target.id));
  });
}
