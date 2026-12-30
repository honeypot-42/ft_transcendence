import { QueryFailedError } from 'typeorm';

// PostgreSQL error code when a UNIQUE column gets a repeated value
const UNIQUE_VIOLATION = '23505';

export const isUniqueViolation = (error: unknown): boolean =>
  error instanceof QueryFailedError &&
  (error.driverError as { code?: string }).code === UNIQUE_VIOLATION;
