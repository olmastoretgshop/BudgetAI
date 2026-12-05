import { defineConfig } from 'drizzle-kit';

// Only used by `npm run db:generate` (makes a new SQL file in drizzle/ when the schema changes).
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/db/schema.ts',
  out: './drizzle',
});
