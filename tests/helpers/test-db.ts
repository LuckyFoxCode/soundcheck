import { resolve } from 'node:path';
import { migrate } from 'drizzle-orm/libsql/migrator';
import { openDatabase, type SoundcheckDatabase } from '../../server/db/client';

export interface TestDatabaseHandle {
  db: SoundcheckDatabase;
  url: string;
  close: () => void;
}

const MIGRATIONS_FOLDER = resolve(process.cwd(), 'server/db/migrations');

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
