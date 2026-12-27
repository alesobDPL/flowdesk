import { DrizzleQueryError } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterEach, expect, it, vi } from 'vitest';
import { loadConfig } from '../../src/config.js';
import type { Db } from '../../src/db/client.js';
import { buildApp } from '../../src/http/app.js';

const config = loadConfig({
  DATABASE_URL: 'postgresql://demo:example@localhost/demo',
  LOG_LEVEL: 'info',
});
const apps: FastifyInstance[] = [];
const execute = vi.fn<Db['execute']>();

// Visitor text on several lines, one of them shaped like a stack frame.
const text = 'CENTINELA-UNO\n    at CENTINELA-DOS (x.ts:1:1)\nCENTINELA-TRES';
const sql = 'update "requests" set "reason" = $1 where "id" = $2';

// The fields node-postgres copies from a server error response.
function pgError() {
  return Object.assign(new Error(`invalid input syntax: "${text}"`), {
    severity: 'ERROR',
    code: '23514',
    detail: `Failing row contains (${text}).`,
    hint: `Check ${text}`,
    where: `unnamed portal parameter $1 = '${text}'`,
    internalQuery: `SELECT '${text}'`,
    schema: 'public',
    table: 'requests',
    constraint: 'requests_reason_length',
  });
}

const queryError = () =>
  new DrizzleQueryError(sql, [text, 'request-id'], pgError());

async function capturingApp() {
  const app = await buildApp({ config, db: { execute } as unknown as Db });
  apps.push(app);
  const lines: string[] = [];
  // pino keeps its destination under a private symbol; children inherit it.
  const stream = Object.getOwnPropertySymbols(app.log).find(
    (symbol) => symbol.description === 'pino.stream',
  )!;
  Object.assign(app.log, {
    [stream]: { write: (line: string) => lines.push(line) },
  });
  return {
    app,
    output: () => lines.join(''),
    entry: (msg: string) =>
      lines
        .map((line) => JSON.parse(line) as Record<string, unknown>)
        .find((line) => line.msg === msg),
  };
}

function expectNoText(output: string) {
  expect(output).not.toBe('');
  expect(output).not.toContain('CENTINELA');
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
  execute.mockReset();
});

it('logs a failed query without its parameters or the values pg quotes', async () => {
  const { app, output, entry } = await capturingApp();
  app.get('/boom', () => Promise.reject(queryError()));

  const response = await app.inject('/boom');

  expect(response.statusCode).toBe(500);
  expect(response.json()).toMatchObject({
    error: { code: 'INTERNAL_ERROR', message: 'An internal error occurred.' },
  });
  expectNoText(output());
  expect(entry('Request failed.')?.err).toMatchObject({
    type: 'DrizzleQueryError',
    query: sql,
    code: '23514',
    severity: 'ERROR',
    schema: 'public',
    table: 'requests',
    constraint: 'requests_reason_length',
    stack: expect.stringMatching(
      /\n\s+at [^]*caused by: [^]*\n\s+at /,
    ) as unknown,
  });
});

it('covers the errors logged by the health probe', async () => {
  execute.mockRejectedValue(queryError());
  const { app, output, entry } = await capturingApp();

  expect((await app.inject('/api/v1/health')).statusCode).toBe(503);

  expectNoText(output());
  expect(entry('Health probe failed.')?.err).toMatchObject({ query: sql });
});

it.each<[string, (app: FastifyInstance) => void]>([
  ['no message', (app) => app.log.error({ err: queryError() })],
  ['the error alone', (app) => app.log.warn(queryError())],
  [
    "the error's message",
    (app) => {
      const err = queryError();
      app.log.error({ err }, err.message);
    },
  ],
  ['a bare pg error', (app) => app.log.error({ err: pgError() }, 'Failed.')],
  [
    'a wrapping error',
    (app) =>
      app.log.error(
        { err: new Error('Cleanup failed', { cause: queryError() }) },
        'Failed.',
      ),
  ],
  [
    'an aggregate error',
    (app) =>
      app.log.error(
        { err: new AggregateError([queryError()], 'Several') },
        'Failed.',
      ),
  ],
  [
    'an error property',
    (app) =>
      app.log.error(
        { err: Object.assign(new Error('Outer'), { inner: queryError() }) },
        'Failed.',
      ),
  ],
])('keeps the text out of a log call with %s', async (_name, log) => {
  const { app, output } = await capturingApp();
  log(app);
  expectNoText(output());
  expect(output()).toContain('23514');
});

it('keeps the message of a connection failure behind a query', async () => {
  const { app, output, entry } = await capturingApp();
  const cause = Object.assign(new Error('connect ECONNREFUSED'), {
    code: 'ECONNREFUSED',
  });

  app.log.error({ err: new DrizzleQueryError(sql, [text], cause) }, 'Failed.');

  expectNoText(output());
  expect(entry('Failed.')?.err).toMatchObject({
    message: expect.stringContaining('connect ECONNREFUSED') as unknown,
    code: 'ECONNREFUSED',
  });
});

it('logs errors unrelated to the database as before', async () => {
  const { app, entry } = await capturingApp();
  app.get('/boom', () =>
    Promise.reject(
      Object.assign(new Error('boom', { cause: new Error('inner') }), {
        detail: 'kept',
      }),
    ),
  );

  await app.inject('/boom');

  expect(entry('Request failed.')?.err).toMatchObject({
    type: 'Error',
    message: 'boom: inner',
    detail: 'kept',
    stack: expect.stringMatching(
      /^Error: boom\n[^]*caused by: Error: inner/,
    ) as unknown,
  });
});
