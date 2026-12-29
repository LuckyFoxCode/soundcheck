import type { SoundcheckDatabase } from '../db/client';
import { isServiceError, ServiceError } from './errors';

export type SoundcheckTransaction = Parameters<Parameters<SoundcheckDatabase['transaction']>[0]>[0];

export interface WriteTransactionOptions {
  maxAttempts?: number;
  baseDelayMs?: number;
  maxJitterMs?: number;
}

const DEFAULT_MAX_ATTEMPTS = 3;
const DEFAULT_BASE_DELAY_MS = 25;
const DEFAULT_MAX_JITTER_MS = 25;
const MAX_CAUSE_DEPTH = 8;

const BUSY_MESSAGE_PATTERN =
  /SQLITE_BUSY|SQLITE_LOCKED|TRANSACTION_ACTIVE|database is locked|database table is locked/i;

function isBusyCode(code: unknown): boolean {
  if (typeof code !== 'string') {
    return false;
  }

  return (
    code.startsWith('SQLITE_BUSY') ||
    code.startsWith('SQLITE_LOCKED') ||
    code === 'TRANSACTION_ACTIVE'
  );
}

export function isSqliteBusyError(error: unknown): boolean {
  if (isServiceError(error)) {
    return false;
  }

  const visited = new Set<unknown>();
  let current: unknown = error;
  let depth = 0;

  while (current && typeof current === 'object' && depth < MAX_CAUSE_DEPTH) {
    if (visited.has(current)) {
      break;
    }
    visited.add(current);

    const record = current as { code?: unknown; message?: unknown; cause?: unknown };

    if (isBusyCode(record.code)) {
      return true;
    }

    if (typeof record.message === 'string' && BUSY_MESSAGE_PATTERN.test(record.message)) {
      return true;
    }

    current = record.cause;
    depth += 1;
  }

  return false;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

function computeRetryDelayMs(attempt: number, baseDelayMs: number, maxJitterMs: number): number {
  const jitter = maxJitterMs > 0 ? Math.floor(Math.random() * (maxJitterMs + 1)) : 0;
  return baseDelayMs * attempt + jitter;
}

/**
 * Runs a Drizzle write transaction (`BEGIN IMMEDIATE` via `@libsql/client`) with
 * short jittered retries on transient SQLite lock/busy errors.
 * Domain errors (`ServiceError`) are never retried.
 */
export async function withWriteTransaction<T>(
  db: SoundcheckDatabase,
  fn: (tx: SoundcheckTransaction) => Promise<T>,
  options: WriteTransactionOptions = {},
): Promise<T> {
  const maxAttempts = Math.max(1, Math.trunc(options.maxAttempts ?? DEFAULT_MAX_ATTEMPTS));
  const baseDelayMs = Math.max(0, options.baseDelayMs ?? DEFAULT_BASE_DELAY_MS);
  const maxJitterMs = Math.max(0, options.maxJitterMs ?? DEFAULT_MAX_JITTER_MS);

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      return await db.transaction(fn);
    } catch (error) {
      if (isServiceError(error) || !isSqliteBusyError(error)) {
        throw error;
      }

      if (attempt === maxAttempts) {
        throw new ServiceError(
          'DATABASE_BUSY',
          'Database is temporarily busy. Please retry your request.',
          { attempts: maxAttempts },
        );
      }

      await sleep(computeRetryDelayMs(attempt, baseDelayMs, maxJitterMs));
    }
  }

  throw new ServiceError(
    'DATABASE_BUSY',
    'Database is temporarily busy. Please retry your request.',
    { attempts: maxAttempts },
  );
}
