/**
 * Runs after every database change.
 *
 * Puldon talks to the database only through its own server, connected as the tables' owner.
 * Supabase also exposes tables to the public "anon" and "authenticated" roles through its Data API.
 * This closes that door on every table, so the Data API can stay switched on and still see nothing:
 *   1. Row Level Security ON for every table in "public" (no policies = nobody but the owner).
 *   2. All rights taken away from anon / authenticated, now and for tables created later.
 * The role checks make it safe on a plain Postgres (the local test database has no such roles).
 */
export const LOCKDOWN_SQL = `
DO $$
DECLARE r record; role_name text;
BEGIN
  FOR r IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND NOT rowsecurity LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', r.tablename);
  END LOOP;
  FOREACH role_name IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = role_name) THEN
      EXECUTE format('REVOKE ALL ON ALL TABLES IN SCHEMA public FROM %I', role_name);
      EXECUTE format('REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM %I', role_name);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM %I', role_name);
      EXECUTE format('ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM %I', role_name);
    END IF;
  END LOOP;
END $$;
`;
