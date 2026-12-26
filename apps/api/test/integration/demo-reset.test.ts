import { eq } from 'drizzle-orm';
import { beforeEach, expect, it } from 'vitest';
import { loadConfig } from '../../src/config.js';
import { demoSpaces } from '../../src/db/schema.js';
import {
  SessionService,
  type ResolvedSession,
} from '../../src/demo/session/session.service.js';
import {
  DemoCapacityError,
  DemoSpaceService,
} from '../../src/demo/spaces/space.service.js';
import { getTestDb } from '../helpers/test-db.js';

const now = new Date('2026-11-22T15:00:00.123Z');
const clock = () => now;
const config = loadConfig({
  DATABASE_URL: 'postgresql://demo:example@localhost/demo',
});
let spaces: DemoSpaceService;
let limited: DemoSpaceService;
let service: SessionService;

beforeEach(async () => {
  const db = getTestDb();
  await db.delete(demoSpaces);
  spaces = new DemoSpaceService(db, config, clock);
  limited = new DemoSpaceService(
    db,
    { ...config, demo: { ...config.demo, maxActiveSpaces: 1 } },
    clock,
  );
  service = new SessionService(db, config, clock);
});

async function resolved(token: string): Promise<ResolvedSession> {
  const result = await service.resolve(token);
  if (result.status !== 'ok')
    throw new Error(`Unexpected session: ${result.status}`);
  return result.session;
}

it('a rejected reset keeps the previous space', async () => {
  const { token } = await spaces.create('es');
  await spaces.create('en');
  const previous = await resolved(token);

  await expect(limited.reset(previous, 'en')).rejects.toBeInstanceOf(
    DemoCapacityError,
  );

  expect(await service.resolve(token)).toEqual({
    status: 'ok',
    session: previous,
  });
  const rows = await getTestDb().select().from(demoSpaces);
  expect(rows.map(({ status }) => status)).toEqual(['active', 'active']);
});

it('a reset keeps its slot against a concurrent create', async () => {
  const { token } = await limited.create('es');
  const previous = await resolved(token);

  const [replacement, creation] = await Promise.allSettled([
    limited.reset(previous, 'en'),
    limited.create('en'),
  ]);

  expect(replacement.status).toBe('fulfilled');
  expect(creation.status === 'rejected' && creation.reason).toBeInstanceOf(
    DemoCapacityError,
  );
  const active = await getTestDb()
    .select()
    .from(demoSpaces)
    .where(eq(demoSpaces.status, 'active'));
  expect(active).toHaveLength(1);
});
