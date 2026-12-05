import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkSetting, settingsStatus, requireSetting, REQUIRED_SETTINGS, dbSsl, describeDbUrl } from '../src/server/env';

const GOOD = {
  TELEGRAM_BOT_TOKEN: '1234567890:' + 'A'.repeat(35),
  TELEGRAM_BOT_USERNAME: 'test_money_bot',
  OWNER_TELEGRAM_ID: '123456789',
  DATABASE_URL: 'postgresql://postgres.abcdef:pass123@aws-0-eu-west-1.pooler.supabase.com:6543/postgres',
  DATABASE_URL_DIRECT: 'postgresql://postgres.abcdef:pass123@aws-0-eu-west-1.pooler.supabase.com:5432/postgres',
  SESSION_SECRET: 'a'.repeat(64),
  CRON_SECRET: 'b'.repeat(64),
};

test('all 7 settings correct → no problems', () => {
  const s = settingsStatus(GOOD);
  assert.equal(s.total, 7);
  assert.equal(s.ok, 7);
  assert.deepEqual(s.problems, []);
});

test('nothing set → all 7 reported missing', () => {
  const s = settingsStatus({});
  assert.equal(s.ok, 0);
  assert.equal(s.problems.length, REQUIRED_SETTINGS.length);
  assert.ok(s.problems.every((p) => p.problem === 'missing'));
});

test('status never contains a value', () => {
  const s = settingsStatus({ ...GOOD, SESSION_SECRET: 'xq7shortval', DATABASE_URL: GOOD.DATABASE_URL_DIRECT });
  const text = JSON.stringify(s);
  assert.ok(!text.includes('pass123'));
  assert.ok(!text.includes('xq7shortval'));
  assert.deepEqual(
    s.problems.map((p) => [p.name, p.problem]),
    [
      ['DATABASE_URL', 'wrong_port'],
      ['SESSION_SECRET', 'too_short'],
    ],
  );
});

test('common setup mistakes are recognised', () => {
  assert.equal(checkSetting('DATABASE_URL', 'postgresql://postgres.x:[YOUR-PASSWORD]@h.pooler.supabase.com:6543/postgres'), 'placeholder');
  assert.equal(checkSetting('DATABASE_URL_DIRECT', 'postgresql://postgres:pw@db.abcdefgh.supabase.co:5432/postgres'), 'ipv6_direct');
  assert.equal(checkSetting('DATABASE_URL_DIRECT', GOOD.DATABASE_URL), 'wrong_port');
  assert.equal(checkSetting('CRON_SECRET', ' ' + GOOD.CRON_SECRET), 'quotes_or_spaces');
  assert.equal(checkSetting('CRON_SECRET', '"' + GOOD.CRON_SECRET + '"'), 'quotes_or_spaces');
  assert.equal(checkSetting('TELEGRAM_BOT_TOKEN', 'TELEGRAM_BOT_TOKEN=' + GOOD.TELEGRAM_BOT_TOKEN), 'quotes_or_spaces');
  assert.equal(checkSetting('TELEGRAM_BOT_TOKEN', 'not-a-token'), 'bad_format');
  assert.equal(checkSetting('TELEGRAM_BOT_USERNAME', '@test_money_bot'), null);
  assert.equal(checkSetting('TELEGRAM_BOT_USERNAME', 'puldon'), 'bad_format');
  assert.equal(checkSetting('OWNER_TELEGRAM_ID', '@me'), 'bad_format');
});

test('pooler user without the project ref, and symbols in the password, are caught before connecting', () => {
  assert.equal(checkSetting('DATABASE_URL_DIRECT', 'postgresql://postgres:pw@aws-1-eu-west-1.pooler.supabase.com:5432/postgres'), 'pooler_user');
  assert.equal(checkSetting('DATABASE_URL_DIRECT', 'postgresql://postgres.abcdefghijklmnop:p@ss@aws-1-eu-west-1.pooler.supabase.com:5432/postgres'), 'password_chars');
  assert.equal(checkSetting('DATABASE_URL_DIRECT', 'postgresql://postgres.abcdefghijklmnop:pa#ss@aws-1-eu-west-1.pooler.supabase.com:5432/postgres'), 'password_chars');
  assert.equal(checkSetting('DATABASE_URL_DIRECT', 'postgresql://postgres.abcdefghijklmnop:goodPass123@aws-1-eu-west-1.pooler.supabase.com:5432/postgres'), null);
});

test('Supabase is always reached over SSL; only a database on this computer without', () => {
  assert.equal(dbSsl(GOOD.DATABASE_URL), 'require');
  assert.equal(dbSsl(GOOD.DATABASE_URL_DIRECT), 'require');
  assert.equal(dbSsl('postgresql://postgres@localhost:5432/postgres'), false);
  assert.equal(dbSsl('postgresql://postgres@127.0.0.1:5432/postgres'), false);
});

test('the build log shows the password length only, and flags invisible characters', () => {
  const ok = describeDbUrl('postgresql://postgres.abcdefghijklmnop:Abc123def456@aws-1-eu-west-1.pooler.supabase.com:5432/postgres');
  assert.match(ok, /12 characters, fingerprint [0-9a-f]{6}, hidden\)$/);
  assert.notEqual(describeDbUrl(ok.replace('Abc123def456', 'x')), describeDbUrl('postgresql://postgres.abcdefghijklmnop:Abc123def457@aws-1-eu-west-1.pooler.supabase.com:5432/postgres'));
  assert.ok(!ok.includes('Abc123def456'));
  assert.match(describeDbUrl('postgresql://postgres.abcdefghijklmnop:Abc%E2%80%8B123@aws-1-eu-west-1.pooler.supabase.com:5432/postgres'), /invisible/);
});

test('a missing secret throws — there is never a fallback value', () => {
  assert.throws(() => requireSetting('SESSION_SECRET', {}), /SESSION_SECRET is not set/);
  assert.equal(requireSetting('SESSION_SECRET', GOOD), GOOD.SESSION_SECRET);
});
