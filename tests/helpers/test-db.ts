import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { openDatabase, type SoundcheckDatabase } from '../../server/db/client';

export interface TestDatabaseHandle {
  db: SoundcheckDatabase;
  url: string;
  close: () => void;
}

const MIGRATIONS_FOLDER = resolve(process.cwd(), 'server/db/migrations');

function removeFileQuietly(filePath: string): void {
  for (const suffix of ['', '-wal', '-shm']) {
    try {
      rmSync(`${filePath}${suffix}`, { force: true });
    } catch {
      // On Windows, @libsql/client may release the native file handle asynchronously after close().
    }
  }
}

export async function createTestDatabase(): Promise<TestDatabaseHandle> {
  const url = ':memory:';
  const { db, client } = openDatabase(url);

  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });

  return {
    db,
    url,
    close: () => {
      client.close();
    },
  };
}

/**
 * Creates a temporary file-backed SQLite database in the OS temp directory so
 * `@libsql/client` opens a real multi-connection pool for concurrency tests.
 */
export async function createFileTestDatabase(): Promise<TestDatabaseHandle> {
  const filePath = join(tmpdir(), `soundcheck-test-${randomUUID()}.db`);
  const url = pathToFileURL(filePath).href;
  const { db, client } = openDatabase(url);

  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });

  return {
    db,
    url,
    close: () => {
      client.close();
      removeFileQuietly(filePath);
    },
  };
}
