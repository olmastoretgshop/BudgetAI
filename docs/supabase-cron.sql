-- Puldon: the every-10-minutes job (Supabase pg_cron → your site's /api/cron/tick).
--
-- Before running:
--   1. Database → Extensions: pg_cron and pg_net are enabled.
--   2. Integrations → Vault → Secrets: a secret named  puldon_cron_secret  holds your CRON_SECRET.
--   3. Replace  https://YOUR-SITE.vercel.app  below with your real Vercel address (keep /api/cron/tick).
-- Then: SQL Editor → New query → paste all of this → Run.
-- This file contains no secret: the job reads CRON_SECRET from the Vault each time it runs.
-- Safe to run again: it first removes its own old job.

-- 1. Remove the old job with this name, if there is one.
select cron.unschedule(jobid) from cron.job where jobname = 'puldon-tick';

-- 2. Every 10 minutes: send a POST to the site, with "Authorization: Bearer <CRON_SECRET from the Vault>".
select cron.schedule(
  'puldon-tick',
  '*/10 * * * *',
  $$
  select net.http_post(
    url := 'https://YOUR-SITE.vercel.app/api/cron/tick',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'puldon_cron_secret' limit 1)
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 20000
  );
  $$
);

-- 3. Check (run 10–15 minutes later, on its own):
--   select status_code, created from net._http_response order by created desc limit 5;
--   200 = working · 403 = Vault secret is not the same as CRON_SECRET in Vercel · 404 = site address wrong or not deployed
