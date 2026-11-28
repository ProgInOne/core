import { defineConfig } from 'drizzle-kit';

// Generate SQL migrations with `pnpm --filter @proginone/learner-store db:generate`. Language apps
// never generate their own; `drizzle-kit push` is never used (data-model.md#마이그레이션-정책).
export default defineConfig({
  dialect: 'sqlite',
  schema: './src/schema.ts',
  out: './migrations',
});
