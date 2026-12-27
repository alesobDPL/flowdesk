import { expect, it } from 'vitest';
import { ZodError } from 'zod';
import { loadConfig } from '../../src/config.js';

const databaseUrl = 'postgresql://demo:example@localhost:5432/demo';

it.each([
  'https://flowdesk.example.com/',
  'https://flowdesk.example.com/es',
  'https://flowdesk.example.com:443',
  'http://localhost:80',
  'https://Flowdesk.example.com',
  'ftp://flowdesk.example.com',
])('rejects inexact APP_ORIGIN %s with a correction', (appOrigin) => {
  expect(() =>
    loadConfig({ DATABASE_URL: databaseUrl, APP_ORIGIN: appOrigin }),
  ).toThrow(
    'APP_ORIGIN must be an exact http(s) origin, for example https://flowdesk.example.com',
  );
});

it.each([
  'http://localhost:3000',
  'http://localhost:3100',
  'http://127.0.0.1:8080',
  'https://flowdesk.example.com',
])('accepts exact APP_ORIGIN %s without changes', (appOrigin) => {
  expect(
    loadConfig({ DATABASE_URL: databaseUrl, APP_ORIGIN: appOrigin }).appOrigin,
  ).toBe(appOrigin);
});

it('reports a malformed APP_ORIGIN as a ZodError', () => {
  expect(() =>
    loadConfig({ DATABASE_URL: databaseUrl, APP_ORIGIN: 'invalid' }),
  ).toThrow(ZodError);
});
