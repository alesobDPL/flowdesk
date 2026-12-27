import { randomUUID } from 'node:crypto';
import type {
  ApiErrorBody,
  DemoIdentity,
  EventType,
  RequestDetail,
  RequestStatus,
} from '@flowdesk/shared';
import { and, asc, eq } from 'drizzle-orm';
import type { FastifyInstance, LightMyRequestResponse } from 'fastify';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { loadConfig } from '../../src/config.js';
import {
  demoSpaces,
  requestEvents,
  requests,
  sessions,
  users,
} from '../../src/db/schema.js';
import { generateToken } from '../../src/demo/session/token.js';
import { buildApp } from '../../src/http/app.js';
import { newVisitor } from '../helpers/http.js';
import { getTestDb } from '../helpers/test-db.js';

const baseConfig = loadConfig({
  DATABASE_URL: 'postgresql://demo:example@localhost/demo',
  LOG_LEVEL: 'silent',
});
// Every race repeats many calls with one session per identity and a single IP.
const config = {
  ...baseConfig,
  demo: {
    ...baseConfig.demo,
    rateLimitPerMin: 10_000,
    ipRateLimitPerMin: 10_000,
  },
};
const now = new Date('2026-11-23T02:30:00Z');
const repetitions = 10;
const timeout = 60_000;

type Move = 'approve' | 'request_info' | 'resubmit' | 'cancel' | 'assign';

// Who performs each action and with which body.
const moves: Record<Move, { identity: DemoIdentity; body: object }> = {
  approve: { identity: 'approver', body: {} },
  request_info: {
    identity: 'approver',
    body: { message: 'Which team is this access for?' },
  },
  resubmit: {
    identity: 'employee',
    body: { message: 'It is for the marketing team.' },
  },
  cancel: {
    identity: 'employee',
    body: { reason: 'I no longer need this access.' },
  },
  assign: { identity: 'it_agent', body: {} },
};

// The move that records each event type.
const eventMoves: Partial<Record<EventType, Move>> = {
  approved: 'approve',
  info_requested: 'request_info',
  resubmitted: 'resubmit',
  cancelled: 'cancel',
  assigned: 'assign',
};

let app: FastifyInstance;
let cookies: Record<DemoIdentity, string>;
let inject: Awaited<ReturnType<typeof newVisitor>>['inject'];

beforeEach(async () => {
  const db = getTestDb();
  await db.delete(demoSpaces);
  app = await buildApp({ config, db, clock: () => now });
  const visitor = await newVisitor(app, 'en');
  inject = visitor.inject;
  const [space] = await db.select({ id: demoSpaces.id }).from(demoSpaces);
  if (!space) throw new Error('Demo space not found.');

  // A second and third session let every identity act at the same time.
  async function openSession(identity: DemoIdentity) {
    const [user] = await db
      .select({ id: users.id })
      .from(users)
      .where(
        and(eq(users.demoSpaceId, space!.id), eq(users.demoIdentity, identity)),
      );
    if (!user) throw new Error('Demo identity not found.');
    const { token, hash } = generateToken();
    await db.insert(sessions).values({
      id: randomUUID(),
      demoSpaceId: space!.id,
      tokenHash: hash,
      activeUserId: user.id,
      createdAt: now,
    });
    return `fd_session=${token}`;
  }
  cookies = {
    employee: visitor.cookie,
    approver: await openSession('approver'),
    it_agent: await openSession('it_agent'),
  };
});
afterEach(async () => {
  await app?.close();
});

function run(id: string, move: Move): Promise<LightMyRequestResponse> {
  const { identity, body } = moves[move];
  return inject({
    method: 'POST',
    url: `/api/v1/requests/${id}/${move}`,
    payload: body,
    headers: { cookie: cookies[identity] },
  });
}

async function succeed(id: string, move: Move) {
  expect((await run(id, move)).statusCode).toBe(200);
}

// The statuses in which the races start.
type Start = 'pending_approval' | 'needs_info' | 'approved';

async function requestIn(status: Start): Promise<string> {
  const response = await inject({
    method: 'POST',
    url: '/api/v1/requests',
    payload: {
      softwareName: 'Figma',
      accessLevel: 'edit',
      justification: 'I need to edit the team designs.',
    },
  });
  expect(response.statusCode).toBe(201);
  const { id } = response.json<RequestDetail>();
  switch (status) {
    case 'pending_approval':
      break;
    case 'needs_info':
      await succeed(id, 'request_info');
      break;
    case 'approved':
      await succeed(id, 'approve');
      break;
  }
  return id;
}

async function snapshot(id: string) {
  const db = getTestDb();
  const [row] = await db.select().from(requests).where(eq(requests.id, id));
  if (!row) throw new Error('Request not found.');
  // Same order as the history that the application shows.
  const events = await db
    .select()
    .from(requestEvents)
    .where(eq(requestEvents.requestId, id))
    .orderBy(asc(requestEvents.createdAt), asc(requestEvents.id));
  return { status: row.status, version: row.version, events };
}

// Every accepted call left one event, and the events chain up to the row.
async function expectConsistentHistory(
  id: string,
  before: Awaited<ReturnType<typeof snapshot>>,
  attempts: { move: Move; response: LightMyRequestResponse }[],
) {
  const after = await snapshot(id);
  const added = after.events.slice(before.events.length);
  const accepted = attempts.filter(
    ({ response }) => response.statusCode === 200,
  );
  expect(after.events.slice(0, before.events.length)).toEqual(before.events);
  expect(added.map((event) => eventMoves[event.type]).toSorted()).toEqual(
    accepted.map(({ move }) => move).toSorted(),
  );
  expect(after.version - before.version).toBe(accepted.length);
  let status: RequestStatus = before.status;
  for (const event of added) {
    expect(event.fromStatus).toBe(status);
    status = event.toStatus;
  }
  expect(after.status).toBe(status);
}

it.each<{ a: Move; b: Move; from: Start }>([
  { a: 'cancel', b: 'approve', from: 'pending_approval' },
  { a: 'cancel', b: 'request_info', from: 'pending_approval' },
  { a: 'cancel', b: 'resubmit', from: 'needs_info' },
  { a: 'cancel', b: 'assign', from: 'approved' },
])(
  '$a and $b keep the history consistent',
  async ({ a, b, from }) => {
    for (let repetition = 0; repetition < repetitions; repetition++) {
      const id = await requestIn(from);
      const before = await snapshot(id);
      const [first, second] = await Promise.all([run(id, a), run(id, b)]);
      const attempts = [
        { move: a, response: first },
        { move: b, response: second },
      ];
      expect(
        attempts.filter(({ response }) => response.statusCode === 200).length,
      ).toBeGreaterThan(0);
      for (const { move, response } of attempts) {
        if (response.statusCode === 200) continue;
        // IT cannot see a cancelled request, so taking it may also be a 404.
        const allowed = move === 'assign' ? [404, 409] : [409];
        expect(allowed).toContain(response.statusCode);
        expect(response.json<ApiErrorBody>().error.code).toBe(
          response.statusCode === 404 ? 'NOT_FOUND' : 'INVALID_TRANSITION',
        );
      }
      await expectConsistentHistory(id, before, attempts);
    }
  },
  timeout,
);

it.each<{ a: Move; b: Move; from: Start }>([
  { a: 'approve', b: 'request_info', from: 'pending_approval' },
  { a: 'resubmit', b: 'resubmit', from: 'needs_info' },
  { a: 'cancel', b: 'cancel', from: 'pending_approval' },
])(
  'exactly one wins: $a and $b',
  async ({ a, b, from }) => {
    for (let repetition = 0; repetition < repetitions; repetition++) {
      const id = await requestIn(from);
      const before = await snapshot(id);
      const [first, second] = await Promise.all([run(id, a), run(id, b)]);
      expect([first.statusCode, second.statusCode].toSorted()).toEqual([
        200, 409,
      ]);
      const loser = first.statusCode === 409 ? first : second;
      expect(loser.json<ApiErrorBody>().error.code).toBe('INVALID_TRANSITION');
      expect((await snapshot(id)).events).toHaveLength(
        before.events.length + 1,
      );
      await expectConsistentHistory(id, before, [
        { move: a, response: first },
        { move: b, response: second },
      ]);
    }
  },
  timeout,
);

it.each<{ first: Move; then: Move; from: Start; expected: number }>([
  { first: 'approve', then: 'cancel', from: 'pending_approval', expected: 200 },
  { first: 'cancel', then: 'approve', from: 'pending_approval', expected: 409 },
  {
    first: 'request_info',
    then: 'cancel',
    from: 'pending_approval',
    expected: 200,
  },
  {
    first: 'cancel',
    then: 'request_info',
    from: 'pending_approval',
    expected: 409,
  },
  { first: 'resubmit', then: 'cancel', from: 'needs_info', expected: 200 },
  { first: 'cancel', then: 'resubmit', from: 'needs_info', expected: 409 },
  { first: 'assign', then: 'cancel', from: 'approved', expected: 409 },
  { first: 'cancel', then: 'assign', from: 'approved', expected: 404 },
])(
  'in sequence: $first then $then',
  async ({ first, then, from, expected }) => {
    const id = await requestIn(from);
    const before = await snapshot(id);
    const winner = await run(id, first);
    expect(winner.statusCode).toBe(200);
    const follower = await run(id, then);
    expect(follower.statusCode).toBe(expected);
    await expectConsistentHistory(id, before, [
      { move: first, response: winner },
      { move: then, response: follower },
    ]);
  },
);
