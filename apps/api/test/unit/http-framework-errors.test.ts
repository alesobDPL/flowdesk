import type { FastifyInstance, InjectOptions } from 'fastify';
import { afterEach, expect, it } from 'vitest';
import { loadConfig } from '../../src/config.js';
import type { Db } from '../../src/db/client.js';
import { buildApp } from '../../src/http/app.js';

const config = loadConfig({
  DATABASE_URL: 'postgresql://demo:example@localhost/demo',
  LOG_LEVEL: 'silent',
});
const apps: FastifyInstance[] = [];

afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.close()));
});

it.each<{ request: InjectOptions; status: number; message: string }>([
  {
    request: { url: '/api/v1/requests/%ZZ' },
    status: 400,
    message: 'Invalid URL.',
  },
  {
    request: { url: `/api/v1/requests/${'a'.repeat(101)}` },
    status: 414,
    message: 'URL parameter is too long.',
  },
  {
    request: {
      method: 'POST',
      url: '/api/v1/demo/spaces',
      headers: {
        origin: config.appOrigin,
        'content-type': 'application/json',
        'content-length': '99',
      },
      payload: { locale: 'en' },
    },
    status: 400,
    message: 'Invalid request body.',
  },
])(
  'returns the standard $status error for $message',
  async ({ request, status, message }) => {
    const app = await buildApp({ config, db: {} as Db });
    apps.push(app);

    const response = await app.inject(request);

    expect(response.statusCode).toBe(status);
    expect(response.body).not.toContain('%ZZ');
    expect(response.json()).toStrictEqual({
      error: { code: 'VALIDATION_ERROR', message, details: {} },
    });
  },
);
