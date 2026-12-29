import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { createClient, type Client } from '@libsql/client';
import { drizzle, type LibSQLDatabase } from 'drizzle-orm/libsql';
import * as schema from './schema';

export type SoundcheckDatabase = LibSQLDatabase<typeof schema>;

export interface DatabaseConnection {
  db: SoundcheckDatabase;
  client: Client;
}

const DEFAULT_BUSY_TIMEOUT_MS = 5000;

let cachedConnection: DatabaseConnection | null = null;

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

export function openDatabase(databaseUrl: string, authToken?: string): DatabaseConnection {
  ensureLocalDbDirectory(databaseUrl);

  const client = createClient({
    url: databaseUrl,
    timeout: DEFAULT_BUSY_TIMEOUT_MS,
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
