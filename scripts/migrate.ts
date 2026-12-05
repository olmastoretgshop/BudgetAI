/**
 * Runs on every Vercel build, before `next build`:
 *   1. applies new database changes from drizzle/ (only the ones not applied yet),
 *   2. runs the lock-down (Row Level Security on, Data API roles closed).
 *
 * Uses DATABASE_URL_DIRECT (session pooler, port 5432): database changes need a session connection.
 * Without database settings (your computer, or a Preview deploy) it skips — except in Production,
 * where a missing setting stops the deploy with a clear message instead of deploying a broken site.
 */
import path from 'node:path';
import postgres from 'postgres';
import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { checkSetting, dbSsl, describeDbUrl } from '../src/server/env';
import { LOCKDOWN_SQL } from '../src/db/lockdown';

const HINTS: Record<string, string> = {
  placeholder: 'It still contains [YOUR-PASSWORD]. Replace it with your database password (no square brackets).',
  quotes_or_spaces: 'Remove quotes, spaces or "NAME=" around the value in Vercel.',
  bad_format: 'It must start with postgresql:// — copy it again from Supabase → Connect.',
  wrong_port: 'Wrong string: DATABASE_URL_DIRECT is the Session pooler (port 5432).',
  ipv6_direct: 'This is the "Direct connection" (IPv6 only). Use the Session pooler string instead.',
  pooler_user: 'The user name must be postgres.<project-ref> (with the dot), exactly as Supabase → Connect → Session pooler shows it.',
  password_chars: 'The password has symbols (@ # / ? : etc.) that break the address. Reset the database password to letters and digits only, then update both settings.',
};

function explain(err: unknown): string {
  // Drizzle wraps the real database error in "cause".
  const outer = err as { cause?: unknown };
  const e = (outer?.cause ?? err) as { code?: string; message?: string };
  const code = e?.code ?? '';
  if (code === '28P01') return 'Wrong database password. Reset it in Supabase (letters and digits only) and update both database settings in Vercel.';
  if (code === 'ENOTFOUND') return 'Database address not found. Copy the pooler string again from Supabase → Connect.';
  if (code === 'ECONNREFUSED') return 'The database refused the connection. Check the host and port in the pooler string.';
  if (code === 'ENETUNREACH' || code === 'ETIMEDOUT' || code === 'CONNECT_TIMEOUT') return 'Cannot reach the database. Use the pooler strings (not "Direct connection"), and check the project is not paused.';
  if (/ssl/i.test(e.message ?? '')) return 'The database requires an encrypted (SSL) connection and did not get one. Supabase said: ' + (e.message ?? '');
  if (code === 'XX000' && /tenant or user not found/i.test(e.message ?? ''))
    return 'Supabase\'s pooler does not know this project/user. Check: (1) the user is postgres.<project-ref> exactly as in Supabase → Connect; (2) the host is copied exactly (aws-0 or aws-1, and the region); (3) the project is not paused. Supabase said: ' + (e.message ?? '');
  return (e?.message ?? String(err)).replace(/postgres(ql)?:\/\/[^\s]+/g, '<database address hidden>');
}

async function main() {
  const env = process.env.VERCEL_ENV ?? 'local';
  const raw = process.env.DATABASE_URL_DIRECT;

  if (!raw || !raw.trim()) {
    if (env === 'production') {
      console.error('✗ DATABASE_URL_DIRECT is not set in Vercel (Production). Add it, then redeploy. See SETUP_GUIDE.md.');
      process.exit(1);
    }
    console.log(`• No database settings (${env} build): skipping database changes.`);
    return;
  }

  console.log(`• Vercel environment: ${env}`);
  console.log(`• DATABASE_URL_DIRECT → ${describeDbUrl(raw)}`);
  const runtime = process.env.DATABASE_URL;
  if (runtime) console.log(`• DATABASE_URL        → ${describeDbUrl(runtime)}`);
  const problem = checkSetting('DATABASE_URL_DIRECT', raw);
  if (problem) {
    console.error(`✗ DATABASE_URL_DIRECT: ${HINTS[problem] ?? problem}`);
    process.exit(1);
  }
  const runtimeProblem = runtime ? checkSetting('DATABASE_URL', runtime) : null;
  if (runtimeProblem) console.warn(`⚠ DATABASE_URL: ${HINTS[runtimeProblem]?.replace('Session pooler (port 5432)', 'Transaction pooler (port 6543)') ?? runtimeProblem}`);

  const client = postgres(raw.trim(), { max: 1, onnotice: () => {}, connect_timeout: 15, ssl: dbSsl(raw) });
  try {
    const db = drizzle(client);
    await migrate(db, { migrationsFolder: path.join(process.cwd(), 'drizzle') });
    await db.execute(sql.raw(LOCKDOWN_SQL));
    console.log('✓ migrations applied');
    console.log('✓ lock-down applied (Row Level Security on, Data API roles closed)');
  } catch (err) {
    const e = ((err as { cause?: unknown })?.cause ?? err) as { code?: string };
    console.error('✗ Database changes failed: ' + explain(err) + (e?.code ? ` [code ${e.code}]` : ''));
    process.exitCode = 1;
  } finally {
    await client.end({ timeout: 5 });
  }
}

main();
