import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createClient, type Client } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import * as schema from './schema';

export type SoundcheckDatabase = LibSQLDatabase<typeof schema>;

export interface DatabaseConnection {
  db: SoundcheckDatabase;
  client: Client;
}

let cachedConnection: DatabaseConnection | null = null;

function ensureLocalDbDirectory(databaseUrl: string): void {
  if (!databaseUrl.startsWith('file:')) {
    return;
  }

  const rawPath = databaseUrl.slice('file:'.length);
  if (!rawPath || rawPath === ':memory:') {
    return;
  }

  const resolvedPath = databaseUrl.startsWith('file://')
    ? fileURLToPath(databaseUrl)
    : resolve(rawPath);
  const dir = dirname(resolvedPath);
  mkdirSync(dir, { recursive: true });
}

export function openDatabase(databaseUrl: string, authToken?: string): DatabaseConnection {
  ensureLocalDbDirectory(databaseUrl);

  // Keep local SQLite `timeout` at its default (0ms / fail-fast): native sqlite3
  // `busy_timeout` blocks the single-threaded Node.js event loop synchronously,
  // which would deadlock concurrent async `BEGIN IMMEDIATE` transactions in the
  // same process. Transient `SQLITE_BUSY` retries are handled asynchronously in
  // `withWriteTransaction()` instead.
  const client = createClient({
    url: databaseUrl,
    ...(authToken ? { authToken } : {}),
  });

  return {
    client,
    db: drizzle(client, { schema }),
  };
}

export function createDatabase(databaseUrl: string, authToken?: string): SoundcheckDatabase {
  return openDatabase(databaseUrl, authToken).db;
}

export function getDb(): SoundcheckDatabase {
  if (cachedConnection) {
    return cachedConnection.db;
  }

  const url = process.env.TURSO_DATABASE_URL || 'file:data/dev.db';
  const authToken = process.env.TURSO_AUTH_TOKEN || undefined;

  cachedConnection = openDatabase(url, authToken);
  return cachedConnection.db;
}
