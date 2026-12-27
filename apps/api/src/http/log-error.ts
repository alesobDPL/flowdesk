import { DrizzleQueryError } from 'drizzle-orm';

// A failed query carries what the visitor wrote: drizzle puts the parameters in
// `message`, `stack` and `params`, and PostgreSQL quotes values in `message`,
// `detail`, `where` and others. Such errors are copied field by field, so that
// anything not listed here stays out of the log.
const safeFields = [
  'query',
  'code',
  'severity',
  'schema',
  'table',
  'column',
  'dataType',
  'constraint',
  'routine',
] as const;

type ErrorLike = Error & { severity?: unknown; code?: unknown };

function isErrorLike(value: unknown): value is ErrorLike {
  return (
    typeof value === 'object' &&
    value !== null &&
    'message' in value &&
    typeof value.message === 'string'
  );
}

// An error response from the PostgreSQL server, as node-postgres builds it.
function isServerError(error: ErrorLike): boolean {
  return typeof error.severity === 'string' && typeof error.code === 'string';
}

function carriesQueryData(error: ErrorLike, seen = new Set<object>()): boolean {
  if (error instanceof DrizzleQueryError || isServerError(error)) return true;
  seen.add(error);
  // The same places pino follows: cause, AggregateError and error properties.
  const nested = [error.cause, ...(Object.values(error) as unknown[])];
  if ('errors' in error && Array.isArray(error.errors))
    nested.push(...(error.errors as unknown[]));
  return nested.some(
    (value) =>
      isErrorLike(value) && !seen.has(value) && carriesQueryData(value, seen),
  );
}

function withoutQueryData(error: ErrorLike, seen = new Set<object>()): Error {
  seen.add(error);
  const message =
    error instanceof DrizzleQueryError
      ? 'Failed query'
      : isServerError(error)
        ? 'Database error'
        : error.message;
  const safe = new Error(message) as Error & Record<string, unknown>;
  // pino reads the type from the constructor.
  Object.defineProperty(safe, 'constructor', { value: error.constructor });

  // Keep only the frames after the original message: it may span several lines,
  // some of which could look like frames.
  const stack = error.stack ?? '';
  const start = stack.indexOf(error.message);
  const frames =
    start < 0
      ? []
      : stack
          .slice(start + error.message.length)
          .split('\n')
          .filter((line) => /^\s+at /.test(line));
  safe.stack = [`${error.constructor.name}: ${message}`, ...frames].join('\n');

  for (const field of safeFields) {
    const value = (error as unknown as Record<string, unknown>)[field];
    if (typeof value === 'string') safe[field] = value;
  }

  const clean = (value: unknown) =>
    isErrorLike(value) && !seen.has(value)
      ? withoutQueryData(value, seen)
      : undefined;
  // Other errors held in properties stay, cleaned the same way.
  for (const [key, value] of Object.entries(error)) {
    if (key !== 'cause' && isErrorLike(value)) safe[key] = clean(value);
  }
  const cause = clean(error.cause) as typeof safe | undefined;
  if (cause) {
    Object.defineProperty(safe, 'cause', { value: cause });
    // pino logs only the message and stack of a cause.
    for (const field of safeFields) {
      if (cause[field] !== undefined) safe[field] ??= cause[field];
    }
  }
  if ('errors' in error && Array.isArray(error.errors)) {
    Object.defineProperty(safe, 'errors', {
      value: error.errors.map(clean).filter(Boolean),
    });
  }
  return safe;
}

// A pino `logMethod` hook rather than an `err` serializer: without a message,
// pino copies the error's message into `msg`, which no serializer sees.
export function logWithoutQueryData<Logger>(
  this: Logger,
  args: unknown[],
  method: (this: Logger, ...args: never[]) => void,
): void {
  const [first, message, ...rest] = args;
  const bare = first instanceof Error;
  const error = bare ? first : (first as { err?: unknown } | null)?.err;
  if (isErrorLike(error) && carriesQueryData(error)) {
    const safe = withoutQueryData(error);
    args = [
      bare ? { err: safe } : { ...(first as object), err: safe },
      // Fastify's default error handler passes the error's message as `msg`.
      message === error.message ? safe.message : message,
      ...rest,
    ];
  }
  method.apply(this, args as never[]);
}
