import type {
  CreateRequestInput,
  DemoIdentity,
  RequestStatus,
  TourRequest,
} from '@flowdesk/shared';
import { and, eq } from 'drizzle-orm';
import { beforeEach, expect, it } from 'vitest';
import { loadConfig } from '../../src/config.js';
import { RequestService } from '../../src/core/requests/service.js';
import { demoSpaces, requestEvents, requests } from '../../src/db/schema.js';
import { createDemoScopeHooks } from '../../src/demo/limits/scope-hooks.js';
import { SessionService } from '../../src/demo/session/session.service.js';
import { DemoSpaceService } from '../../src/demo/spaces/space.service.js';
import { getTourRequest } from '../../src/demo/tour/tour.service.js';
import { getTestDb } from '../helpers/test-db.js';

const config = loadConfig({
  DATABASE_URL: 'postgresql://demo:example@localhost/demo',
});
const clock = () => new Date('2026-11-22T15:00:00.123Z');
const input: CreateRequestInput = {
  softwareName: 'Demo Editor',
  accessLevel: 'edit',
  accessDetail: null,
  justification: 'I need to edit the shared campaign documents.',
  neededBy: null,
  comments: null,
};
let token: string;
let spaceId: string;
let sessions: SessionService;
let service: RequestService;

async function actor(identity: DemoIdentity, sessionToken = token) {
  const current = await sessions.resolve(sessionToken);
  if (current.status !== 'ok') throw new Error('Expected an active session.');
  await sessions.switchIdentity(current.session, identity);
  const switched = await sessions.resolve(sessionToken);
  if (switched.status !== 'ok') throw new Error('Expected an active session.');
  return switched.session.actor;
}

beforeEach(async () => {
  const db = getTestDb();
  await db.delete(demoSpaces);
  ({ token } = await new DemoSpaceService(db, config, clock).create('en'));
  sessions = new SessionService(db, config, clock);
  spaceId = (await actor('employee')).scopeId;
  service = new RequestService(db, createDemoScopeHooks(config));
});

// Creates a visitor request and moves it to the given status.
async function visitorRequest(status: RequestStatus): Promise<TourRequest> {
  const { id, code } = await service.create(await actor('employee'), input);
  if (status === 'rejected') {
    await service.reject(await actor('approver'), id, {
      reason: 'An existing editor covers this need.',
    });
  } else if (status !== 'pending_approval') {
    await service.approve(await actor('approver'), id, { comment: null });
    if (status !== 'approved') {
      const agent = await actor('it_agent');
      await service.assign(agent, id);
      if (status === 'completed')
        await service.complete(agent, id, { note: null });
    }
  }
  return { id, code, status };
}

async function remove(id: string) {
  const db = getTestDb();
  await db.delete(requestEvents).where(eq(requestEvents.requestId, id));
  await db.delete(requests).where(eq(requests.id, id));
}

async function setCreatedAt(id: string, createdAt: Date) {
  await getTestDb()
    .update(requests)
    .set({ createdAt })
    .where(eq(requests.id, id));
}

it('is null without visitor requests', async () => {
  const db = getTestDb();
  expect(await getTourRequest(db, spaceId)).toBeNull();
  const [sample] = await db
    .select()
    .from(requests)
    .where(
      and(eq(requests.demoSpaceId, spaceId), eq(requests.code, 'FD-0005')),
    );
  if (!sample) throw new Error('Expected the pending sample.');
  await service.approve(await actor('approver'), sample.id, { comment: null });
  expect(await getTourRequest(db, spaceId)).toBeNull();
});

it('returns the most advanced request', async () => {
  const ranked: TourRequest[] = [];
  for (const status of [
    'completed',
    'in_progress',
    'approved',
    'pending_approval',
    'rejected',
  ] as const)
    ranked.push(await visitorRequest(status));
  for (const winner of ranked) {
    expect(await getTourRequest(getTestDb(), spaceId)).toEqual(winner);
    await remove(winner.id);
  }
  expect(await getTourRequest(getTestDb(), spaceId)).toBeNull();
});

it('prefers the newest request on a tie', async () => {
  const lowerCode = await visitorRequest('pending_approval');
  const higherCode = await visitorRequest('pending_approval');
  // The lower code gets the later date, so the date has to win over the code.
  await setCreatedAt(lowerCode.id, new Date('2026-11-22T16:00:00Z'));
  await setCreatedAt(higherCode.id, new Date('2026-11-22T15:00:00Z'));
  expect(await getTourRequest(getTestDb(), spaceId)).toEqual(lowerCode);
  // On the same date, the higher code wins.
  await setCreatedAt(higherCode.id, new Date('2026-11-22T16:00:00Z'));
  expect(await getTourRequest(getTestDb(), spaceId)).toEqual(higherCode);
});

it('is isolated by space', async () => {
  const db = getTestDb();
  const { token: otherToken } = await new DemoSpaceService(
    db,
    config,
    clock,
  ).create('es');
  const other = await actor('employee', otherToken);
  const request = await visitorRequest('pending_approval');
  expect(await getTourRequest(db, spaceId)).toEqual(request);
  expect(await getTourRequest(db, other.scopeId)).toBeNull();
});
