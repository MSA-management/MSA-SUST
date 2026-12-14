/** PostgreSQL error code for a unique violation. */
const UNIQUE_VIOLATION = '23505';
/** PostgreSQL error code for a foreign key violation. */
const FOREIGN_KEY_VIOLATION = '23503';

type PgError = { code?: string; constraint?: string; cause?: unknown };

/** Drizzle wraps the driver's error, so walk `cause` until a PostgreSQL error is found. */
function findPgError(error: unknown): PgError | undefined {
  let current: unknown = error;
  for (let depth = 0; current && depth < 5; depth++) {
    const e = current as PgError;
    if (typeof e.code === 'string') return e;
    current = e.cause;
  }
  return undefined;
}

/** The name of the violated unique constraint, or undefined if this is another error. */
export function uniqueViolation(error: unknown): string | undefined {
  const pg = findPgError(error);
  return pg?.code === UNIQUE_VIOLATION ? (pg.constraint ?? '') : undefined;
}

export function isForeignKeyViolation(error: unknown): boolean {
  return findPgError(error)?.code === FOREIGN_KEY_VIOLATION;
}
