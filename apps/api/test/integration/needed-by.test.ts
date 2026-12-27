import type { Page, RequestSummary } from '@flowdesk/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { loadConfig } from '../../src/config.js';
import { demoSpaces, requests } from '../../src/db/schema.js';
import { buildApp } from '../../src/http/app.js';
import { newVisitor } from '../helpers/http.js';
import { getTestDb } from '../helpers/test-db.js';

const config = loadConfig({
  DATABASE_URL: 'postgresql://demo:example@localhost/demo',
  LOG_LEVEL: 'silent',
});
// 23:30 on November 22 in Santiago, already November 23 in UTC.
const now = new Date('2026-11-23T02:30:00Z');
const expected = {
  'FD-0001': '2026-11-15',
  'FD-0002': null,
  'FD-0003': '2026-11-21',
  'FD-0004': '2026-11-22',
  'FD-0005': '2026-11-27',
};
let app: FastifyInstance;
let visitor: Awaited<ReturnType<typeof newVisitor>>;

beforeEach(async () => {
  await getTestDb().delete(demoSpaces);
  app = await buildApp({ config, db: getTestDb(), clock: () => now });
  visitor = await newVisitor(app, 'en');
});
afterEach(async () => {
  await app?.close();
});

const byCode = (rows: { code: string; neededBy: string | null }[]) =>
  Object.fromEntries(rows.map((row) => [row.code, row.neededBy]));

it('samples carry dates relative to the Santiago day', async () => {
  const rows = await getTestDb()
    .select({ code: requests.code, neededBy: requests.neededBy })
    .from(requests);
  expect(byCode(rows)).toEqual(expected);
});

it('lists return neededBy', async () => {
  const response = await visitor.inject({ url: '/api/v1/requests?view=mine' });
  expect(response.statusCode).toBe(200);
  const { items } = response.json<Page<RequestSummary>>();
  for (const item of items) expect(item).toHaveProperty('neededBy');
  expect(byCode(items)).toEqual(expected);
});
