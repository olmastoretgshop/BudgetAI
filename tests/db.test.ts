import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sql } from 'drizzle-orm';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { migrate } from 'drizzle-orm/pglite/migrator';
import { LOCKDOWN_SQL } from '../src/db/lockdown';

type Rows<T> = { rows: T[] };

test('database changes apply on a fresh database, and again without error', async () => {
  const db = drizzle(new PGlite());
  await migrate(db, { migrationsFolder: 'drizzle' });
  await migrate(db, { migrationsFolder: 'drizzle' }); // a second deploy changes nothing
  const r = (await db.execute(
    sql`select tablename from pg_tables where schemaname = 'public' order by tablename`,
  )) as unknown as Rows<{ tablename: string }>;
  assert.deepEqual(
    r.rows.map((x) => x.tablename),
    [
      'accounts',
      'allowances',
      'big_costs',
      'bot_states',
      'budgets',
      'categories',
      'challenge_marks',
      'challenge_members',
      'challenges',
      'checkups',
      'circle_events',
      'circle_fund',
      'circle_invites',
      'circle_members',
      'circle_messages',
      'circles',
      'debt_payments',
      'debts',
      'deposit_credits',
      'deposits',
      'envelope_moves',
      'envelopes',
      'family_accounts',
      'family_budgets',
      'family_gifts',
      'family_goal_entries',
      'family_goals',
      'family_ops',
      'feedback',
      'gap_payments',
      'gaps',
      'goal_entries',
      'goals',
      'gold_items',
      'imports',
      'join_requests',
      'learn_rewards',
      'lesson_progress',
      'list_items',
      'loan_payments',
      'loans',
      'meter_readings',
      'meters',
      'month_notes',
      'networth_snapshots',
      'operations',
      'personal_challenges',
      'pocket_entries',
      'rates',
      'recurring',
      'sent_keys',
      'settings',
      'settlements',
      'split_expenses',
      'split_shares',
      'subscription_marks',
      'templates',
      'tg_updates',
      'users',
      'valuables',
      'wishes',
    ],
  );
});

test('lock-down: Row Level Security on every table, Supabase API roles get nothing', async () => {
  const db = drizzle(new PGlite());
  // Simulate Supabase: the two public API roles exist and have been granted everything.
  await db.execute(sql.raw(`CREATE ROLE anon`));
  await db.execute(sql.raw(`CREATE ROLE authenticated`));
  await migrate(db, { migrationsFolder: 'drizzle' });
  await db.execute(sql.raw(`GRANT ALL ON ALL TABLES IN SCHEMA public TO anon, authenticated;`));

  await db.execute(sql.raw(LOCKDOWN_SQL));
  await db.execute(sql.raw(LOCKDOWN_SQL)); // safe to run on every deploy

  const rls = (await db.execute(
    sql`select tablename, rowsecurity from pg_tables where schemaname = 'public'`,
  )) as unknown as Rows<{ tablename: string; rowsecurity: boolean }>;
  assert.ok(rls.rows.length > 0);
  assert.ok(rls.rows.every((t) => t.rowsecurity), 'RLS is on for every table');

  const grants = (await db.execute(
    sql`select count(*)::int as n from information_schema.role_table_grants
        where table_schema = 'public' and grantee in ('anon', 'authenticated')`,
  )) as unknown as Rows<{ n: number }>;
  assert.equal(grants.rows[0].n, 0, 'anon/authenticated have no rights');
});

test('lock-down is harmless on a plain Postgres without Supabase roles', async () => {
  const db = drizzle(new PGlite());
  await migrate(db, { migrationsFolder: 'drizzle' });
  await db.execute(sql.raw(LOCKDOWN_SQL));
});
