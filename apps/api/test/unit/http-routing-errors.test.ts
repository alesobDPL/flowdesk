import type { ApiErrorBody } from '@flowdesk/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../../src/config.js';
import type { Db } from '../../src/db/client.js';
import { buildApp } from '../../src/http/app.js';
import { serializeRequest } from '../../src/http/logging.js';

const config = loadConfig({
  DATABASE_URL: 'postgresql://demo:example@localhost/demo',
  LOG_LEVEL: 'silent',
});
const apps: FastifyInstance[] = [];
const proxy = '127.0.0.1';

async function makeApp({
  trustProxyCidr = null,
  ipRateLimitPerMin = config.demo.ipRateLimitPerMin,
}: {
  trustProxyCidr?: string | null;
  ipRateLimitPerMin?: number;
} = {}) {
  const app = await buildApp({
    config: {
      ...config,
      trustProxyCidr,
      demo: { ...config.demo, ipRateLimitPerMin },
    },
    db: {} as Db,
  });
  apps.push(app);
  return app;
}

function get(app: FastifyInstance, url: string, forwardedFor: string) {
  return app.inject({
    url,
    remoteAddress: proxy,
    headers: { 'x-forwarded-for': forwardedFor },
  });
}

// Fastify logs each request through a child of the application logger.
function captureLogs(app: FastifyInstance) {
  const info = vi.fn<(entry: unknown, message?: string) => void>();
  const logger = {
    level: 'info',
    info,
    error: vi.fn(),
    warn: vi.fn(),
    debug: vi.fn(),
    trace: vi.fn(),
    fatal: vi.fn(),
    silent: vi.fn(),
    child: () => logger,
  };
  vi.spyOn(app.log, 'child').mockReturnValue(logger);
  return () =>
    info.mock.calls
      .filter(([, message]) => message === 'incoming request')
      .map(([entry]) =>
        serializeRequest((entry as { req: FastifyRequest }).req),
      );
}

function checkRateLimit(response: { statusCode: number; json: <T>() => T }) {
  expect(response.statusCode).toBe(429);
  expect(response.json<ApiErrorBody>().error.code).toBe('RATE_LIMITED');
}

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
  vi.restoreAllMocks();
});

describe.each([
  { name: 'a badly encoded URL', url: '/api/v1/requests/%ZZ', status: 400 },
  {
    name: 'a parameter that is too long',
    url: `/api/v1/requests/${'a'.repeat(101)}`,
    status: 414,
  },
])('with $name', ({ url, status }) => {
  it('consumes the client IP budget', async () => {
    const app = await makeApp({
      trustProxyCidr: `${proxy}/32`,
      ipRateLimitPerMin: 1,
    });
    expect((await get(app, url, '198.51.100.1')).statusCode).toBe(status);

    checkRateLimit(await get(app, url, '198.51.100.1'));
    checkRateLimit(await get(app, '/api/v1/unknown', '198.51.100.1'));
    expect((await get(app, url, '198.51.100.2')).statusCode).toBe(status);
  });

  it('ignores forwarded IPs from an untrusted peer', async () => {
    const app = await makeApp({ ipRateLimitPerMin: 1 });
    expect((await get(app, url, '198.51.100.1')).statusCode).toBe(status);

    checkRateLimit(await get(app, url, '198.51.100.2'));
  });

  it('logs the client IP once behind a trusted proxy', async () => {
    const app = await makeApp({ trustProxyCidr: `${proxy}/32` });
    const incoming = captureLogs(app);

    await get(app, url, '198.51.100.1');

    expect(incoming()).toStrictEqual([
      { method: 'GET', url, ip: '198.51.100.0/24' },
    ]);
  });

  it('logs the peer IP without a trusted proxy', async () => {
    const app = await makeApp();
    const incoming = captureLogs(app);

    await get(app, url, '198.51.100.1');

    expect(incoming()).toStrictEqual([
      { method: 'GET', url, ip: '127.0.0.0/24' },
    ]);
  });

  it('keeps the error for a POST without Origin', async () => {
    const app = await makeApp();

    const response = await app.inject({
      method: 'POST',
      url,
      remoteAddress: proxy,
    });

    expect(response.statusCode).toBe(status);
    expect(response.json<ApiErrorBody>().error.code).toBe('VALIDATION_ERROR');
  });
});

it('handles a method without routes', async () => {
  const app = await makeApp();

  const response = await app.inject({
    method: 'PATCH',
    url: '/%ZZ',
    remoteAddress: proxy,
  });

  expect(response.statusCode).toBe(400);
  expect(response.json()).toStrictEqual({
    error: { code: 'VALIDATION_ERROR', message: 'Invalid URL.', details: {} },
  });
});
