import { EventEmitter } from 'node:events';
import { expect, it, vi } from 'vitest';
import { API_DB_TIMEOUTS, createDb } from '../../src/db/client.js';

const databaseUrl = 'postgresql://demo:example@localhost/demo';

it('applies the timeouts to the pool', () => {
  const { pool } = createDb(databaseUrl, API_DB_TIMEOUTS);

  expect(pool.options.connectionTimeoutMillis).toBe(5_000);
  expect(pool.options.statement_timeout).toBe(10_000);
});

it('sets no timeouts by default', () => {
  const { pool } = createDb(databaseUrl);

  expect(pool.options.connectionTimeoutMillis).toBeUndefined();
  expect(pool.options.statement_timeout).toBeUndefined();
});

it('reports a lost client once', () => {
  const onError = vi.fn();
  const { pool } = createDb(databaseUrl, { onError });
  const client = new EventEmitter();
  const error = new Error('Connection lost.');

  pool.emit('connect', client);
  client.emit('error', error);
  client.emit('error', error);

  expect(onError).toHaveBeenCalledExactlyOnceWith(error);
});

it('an idle pool error is handled without a second report', () => {
  const onError = vi.fn();
  const { pool } = createDb(databaseUrl, { onError });
  const client = new EventEmitter();
  const error = new Error('Connection lost.');

  pool.emit('connect', client);

  expect(() => pool.emit('error', error, client)).not.toThrow();
  expect(onError).not.toHaveBeenCalled();
});

it('errors never go unhandled without onError', () => {
  const { pool } = createDb(databaseUrl);
  const client = new EventEmitter();
  const error = new Error('Connection lost.');

  pool.emit('connect', client);

  expect(() => client.emit('error', error)).not.toThrow();
  expect(() => client.emit('error', error)).not.toThrow();
  expect(() => pool.emit('error', error, client)).not.toThrow();
});
