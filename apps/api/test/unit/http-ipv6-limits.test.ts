import { randomUUID } from 'node:crypto';
import type { ApiErrorBody, SessionInfo } from '@flowdesk/shared';
import type { FastifyInstance } from 'fastify';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadConfig, type Config } from '../../src/config.js';
import type { Db } from '../../src/db/client.js';
import {
  SessionService,
  type ResolvedSession,
} from '../../src/demo/session/session.service.js';
import { DemoSpaceService } from '../../src/demo/spaces/space.service.js';
import { buildApp } from '../../src/http/app.js';

const config = loadConfig({
  DATABASE_URL: 'postgresql://demo:example@localhost/demo',
  LOG_LEVEL: 'silent',
});
const apps: FastifyInstance[] = [];
const addressA = '2001:db8:1:1::1';
const addressB = '2001:db8:1:1:ffff::2';
const addressC = '2001:db8:1:2::1';

async function makeApp(limits: Partial<Config['demo']>) {
  const execute = vi.fn<Db['execute']>().mockResolvedValue({
    rows: [],
    rowCount: 1,
    command: 'SELECT',
    oid: 0,
    fields: [],
  });
  const app = await buildApp({
    config: { ...config, demo: { ...config.demo, ...limits } },
    db: { execute } as unknown as Db,
  });
  apps.push(app);
  return app;
}

function mockSpaceCreation() {
  const now = new Date('2026-11-23T02:30:00Z');
  const hardExpiresAt = new Date(now.getTime() + 7200_000);
  const session: ResolvedSession = {
    sessionId: randomUUID(),
    spaceId: randomUUID(),
    actor: {
      userId: randomUUID(),
      scopeId: randomUUID(),
      roles: ['requester'],
    },
    activeIdentity: 'employee',
    hardExpiresAt,
    lastSeenAt: now,
  };
  const info: SessionInfo = {
    activeIdentity: 'employee',
    user: {
      id: session.actor.userId,
      displayName: 'Employee',
      jobTitle: 'Employee',
    },
    roles: ['requester'],
    identities: [],
    expiresAt: hardExpiresAt.toISOString(),
  };
  vi.spyOn(SessionService.prototype, 'resolve').mockImplementation((token) =>
    Promise.resolve(
      token === 'created' ? { status: 'ok', session } : { status: 'missing' },
    ),
  );
  vi.spyOn(SessionService.prototype, 'info').mockResolvedValue(info);
  vi.spyOn(DemoSpaceService.prototype, 'create').mockResolvedValue({
    token: 'created',
    hardExpiresAt,
  });
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
  vi.restoreAllMocks();
});

function checkRateLimit(response: { statusCode: number; json: <T>() => T }) {
  expect(response.statusCode).toBe(429);
  expect(response.json<ApiErrorBody>().error.code).toBe('RATE_LIMITED');
}

function health(app: FastifyInstance, remoteAddress: string, cookie?: string) {
  return app.inject({
    url: '/api/v1/health',
    remoteAddress,
    headers:
      cookie === undefined ? undefined : { cookie: `fd_session=${cookie}` },
  });
}

describe.each([
  ['same /64', addressB, true],
  ['different /64', addressC, false],
] as const)('requests from the %s', (_subnet, secondAddress, limited) => {
  it('use the anonymous per-minute limit', async () => {
    const app = await makeApp({ rateLimitPerMin: 1, ipRateLimitPerMin: 100 });
    expect((await health(app, addressA)).statusCode).toBe(200);

    const second = await health(app, secondAddress);
    if (limited) checkRateLimit(second);
    else expect(second.statusCode).toBe(200);
  });

  it('use the global per-IP limit with different cookies', async () => {
    const app = await makeApp({ rateLimitPerMin: 100, ipRateLimitPerMin: 1 });
    expect((await health(app, addressA, 'first')).statusCode).toBe(200);

    const second = await health(app, secondAddress, 'second');
    if (limited) checkRateLimit(second);
    else expect(second.statusCode).toBe(200);
  });

  it('use the demo space creation limit', async () => {
    mockSpaceCreation();
    const app = await makeApp({
      rateLimitPerMin: 100,
      ipRateLimitPerMin: 100,
      spacesPerIpHour: 1,
    });
    const create = (remoteAddress: string) =>
      app.inject({
        method: 'POST',
        url: '/api/v1/demo/spaces',
        remoteAddress,
        headers: {
          origin: config.appOrigin,
          'content-type': 'application/json',
        },
        payload: { locale: 'en' },
      });
    expect((await create(addressA)).statusCode).toBe(201);

    const second = await create(secondAddress);
    if (limited) checkRateLimit(second);
    else expect(second.statusCode).toBe(201);
  });
});

it('shares the global per-IP limit between IPv4 and its mapped IPv6 address', async () => {
  const app = await makeApp({ rateLimitPerMin: 100, ipRateLimitPerMin: 1 });
  expect((await health(app, '::ffff:192.0.2.1', 'first')).statusCode).toBe(200);
  checkRateLimit(await health(app, '192.0.2.1', 'second'));
});
