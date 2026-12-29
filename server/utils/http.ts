import { createError } from '#imports';
import type { ZodType } from 'zod';
import { isServiceError, type ServiceErrorCode } from '../services/errors';

const SERVICE_ERROR_STATUS: Record<ServiceErrorCode, number> = {
  NOT_FOUND: 404,
  VALIDATION_ERROR: 400,
  SLOT_CONFLICT: 409,
  INSUFFICIENT_GEAR_STOCK: 409,
  DATABASE_BUSY: 503,
};

export function parseWithSchema<T>(schema: ZodType<T>, input: unknown): T {
  const parsed = schema.safeParse(input);
  if (parsed.success) {
    return parsed.data;
  }

  throw createError({
    statusCode: 400,
    statusMessage: 'Validation failed',
    data: {
      code: 'VALIDATION_ERROR' satisfies ServiceErrorCode,
      issues: parsed.error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    },
  });
}

export function toNitroError(error: unknown): Error {
  if (isServiceError(error)) {
    return createError({
      statusCode: SERVICE_ERROR_STATUS[error.code],
      statusMessage: error.message,
      data: {
        code: error.code,
        ...(error.details ? { details: error.details } : {}),
      },
    });
  }

  return createError({
    statusCode: 500,
    statusMessage: 'Internal server error',
    data: {
      code: 'INTERNAL_ERROR',
    },
  });
}
