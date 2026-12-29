export type ServiceErrorCode =
  'NOT_FOUND' | 'VALIDATION_ERROR' | 'SLOT_CONFLICT' | 'INSUFFICIENT_GEAR_STOCK' | 'DATABASE_BUSY';

export class ServiceError extends Error {
  readonly code: ServiceErrorCode;
  readonly details?: Record<string, unknown>;

  constructor(code: ServiceErrorCode, message: string, details?: Record<string, unknown>) {
    super(message);
    this.name = 'ServiceError';
    this.code = code;
    this.details = details;
  }
}

export function isServiceError(error: unknown): error is ServiceError {
  return error instanceof ServiceError;
}
