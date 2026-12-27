import type { ApiErrorBody } from '@flowdesk/shared';
import { eq } from 'drizzle-orm';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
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
const now = new Date('2026-11-23T02:30:00Z');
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

async function sample(code: string) {
  const [row] = await getTestDb()
    .select()
    .from(requests)
    .where(eq(requests.code, code));
  if (!row) throw new Error('Sample not found.');
  return row;
}

function expectInvalidField(response: LightMyRequestResponse, field: string) {
  expect(response.statusCode).toBe(400);
  expect(response.json<ApiErrorBody>().error).toMatchObject({
    code: 'VALIDATION_ERROR',
    details: { fields: { [field]: ['custom'] } },
  });
}

it('returns 400 when softwareName contains U+0000', async () => {
  const response = await visitor.inject({
    method: 'POST',
    url: '/api/v1/requests',
    payload: {
      softwareName: 'Fig\u0000ma',
      accessLevel: 'edit',
      justification: 'I need to edit the team designs.',
    },
  });
  expectInvalidField(response, 'softwareName');
});

it.each([
  ['approve', 'comment', 'approver', 'FD-0005'],
  ['reject', 'reason', 'approver', 'FD-0005'],
  ['release', 'reason', 'it_agent', 'FD-0004'],
  ['complete', 'note', 'it_agent', 'FD-0004'],
])(
  'returns 400 for %s with U+0000 and preserves status and version',
  async (action, field, identity, code) => {
    const switched = await visitor.inject({
      method: 'PUT',
      url: '/api/v1/session/identity',
      payload: { identity },
    });
    expect(switched.statusCode).toBe(200);

    const target = await sample(code);
    if (identity === 'it_agent') {
      const assigned = await visitor.inject({
        method: 'POST',
        url: `/api/v1/requests/${target.id}/assign`,
      });
      expect(assigned.statusCode).toBe(200);
    }
    const { status, version } = await sample(code);

    const response = await visitor.inject({
      method: 'POST',
      url: `/api/v1/requests/${target.id}/${action}`,
      payload: { [field]: 'Team\u0000design access' },
    });

    expectInvalidField(response, field);
    expect(await sample(code)).toMatchObject({ status, version });
  },
);

it.each([
  ['request_info', 'message', 'approver'],
  ['resubmit', 'message', 'employee'],
  ['cancel', 'reason', 'employee'],
])(
  'returns 400 for %s with U+0000 and preserves status and version',
  async (action, field, identity) => {
    async function switchTo(next: string) {
      const switched = await visitor.inject({
        method: 'PUT',
        url: '/api/v1/session/identity',
        payload: { identity: next },
      });
      expect(switched.statusCode).toBe(200);
    }

    const target = await sample('FD-0005');
    if (action === 'resubmit') {
      await switchTo('approver');
      const asked = await visitor.inject({
        method: 'POST',
        url: `/api/v1/requests/${target.id}/request_info`,
        payload: { message: 'Which team is this access for?' },
      });
      expect(asked.statusCode).toBe(200);
    }
    await switchTo(identity);
    const { status, version } = await sample('FD-0005');

    const response = await visitor.inject({
      method: 'POST',
      url: `/api/v1/requests/${target.id}/${action}`,
      payload: { [field]: 'Team\u0000design access' },
    });

    expectInvalidField(response, field);
    expect(await sample('FD-0005')).toMatchObject({ status, version });
  },
);

it('returns 400 when the search query contains U+0000', async () => {
  const response = await visitor.inject({
    url: '/api/v1/requests?view=mine&q=a%00b',
  });
  expectInvalidField(response, 'q');
});
