import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createClient, type Client } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import * as schema from './schema';

export type SoundcheckDatabase = LibSQLDatabase<typeof schema>;

let cachedClient: Client | null = null;
let cachedDb: SoundcheckDatabase | null = null;

function ensureLocalDbDirectory(databaseUrl: string): void {
  if (!databaseUrl.startsWith('file:')) {
    return;
  }

  const rawPath = databaseUrl.slice('file:'.length);
  if (!rawPath || rawPath === ':memory:') {
    return;
  }

  const dir = dirname(resolve(rawPath));
  mkdirSync(dir, { recursive: true });
}

export function createDatabase(databaseUrl: string, authToken?: string): SoundcheckDatabase {
  ensureLocalDbDirectory(databaseUrl);

  const client = createClient({
    url: databaseUrl,
    ...(authToken ? { authToken } : {}),
  });

  return drizzle(client, { schema });
}

export function getDb(): SoundcheckDatabase {
  if (cachedDb) {
    return cachedDb;
  }

  const url = process.env.TURSO_DATABASE_URL || 'file:data/dev.db';
  const authToken = process.env.TURSO_AUTH_TOKEN || undefined;

  ensureLocalDbDirectory(url);

  cachedClient = createClient({
    url,
    ...(authToken ? { authToken } : {}),
  });
  cachedDb = drizzle(cachedClient, { schema });

  return cachedDb;
}
