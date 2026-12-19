import 'dotenv/config';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { defineConfig } from 'drizzle-kit';

const url = process.env.TURSO_DATABASE_URL || 'file:data/dev.db';
const authToken = process.env.TURSO_AUTH_TOKEN || undefined;

// Ensure parent directory exists for local libSQL files so db:migrate/db:push work on a clean clone.
if (url.startsWith('file:')) {
  const rawPath = url.slice('file:'.length);
  if (rawPath && rawPath !== ':memory:') {
    mkdirSync(dirname(resolve(rawPath)), { recursive: true });
  }
}

export default defineConfig({
  schema: './server/db/schema.ts',
  out: './server/db/migrations',
  dialect: 'turso',
  dbCredentials: {
    url,
    ...(authToken ? { authToken } : {}),
  },
  strict: true,
  verbose: true,
});
