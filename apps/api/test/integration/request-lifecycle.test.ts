import { randomUUID } from 'node:crypto';
import type {
  ApiErrorBody,
  CreateRequestInput,
  DemoIdentity,
  ErrorCode,
  RequestDetail,
  RequestStatus,
} from '@flowdesk/shared';
import { asc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadConfig } from '../../src/config.js';
import type { Actor } from '../../src/core/actor.js';
import {
  findRequest,
  updateRequest,
  type RequestRow,
} from '../../src/core/requests/repository.js';
import { RequestService } from '../../src/core/requests/service.js';
import { demoSpaces, requestEvents, requests } from '../../src/db/schema.js';
import { buildApp } from '../../src/http/app.js';
import { insertSpace } from '../helpers/factories.js';
import { newVisitor } from '../helpers/http.js';
import { getTestDb } from '../helpers/test-db.js';

const config = loadConfig({
  DATABASE_URL: 'postgresql://demo:example@localhost/demo',
  LOG_LEVEL: 'silent',
});
const now = new Date('2026-11-23T02:30:00Z');
const input = {
  softwareName: 'Figma',
  accessLevel: 'edit',
  justification: 'I need to edit the team designs.',
};
const question = 'Which team is this access for?';
const answer = 'It is for the marketing team.';
const cancelReason = 'I no longer need this access.';
const rejectReason = 'There is no budget for this tool.';
const approval = 'Approved for the team.';

type NewAction = 'request_info' | 'resubmit' | 'cancel';
const validBodies: Record<NewAction, Record<string, string>> = {
  request_info: { message: question },
  resubmit: { message: answer },
  cancel: { reason: cancelReason },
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

async function switchTo(identity: DemoIdentity) {
  const response = await visitor.inject({
    method: 'PUT',
    url: '/api/v1/session/identity',
    payload: { identity },
  });
  expect(response.statusCode).toBe(200);
}

function post(id: string, action: string, payload: object = {}) {
  return visitor.inject({
    method: 'POST',
    url: `/api/v1/requests/${id}/${action}`,
    payload,
  });
}

// Runs an action as the given identity and requires it to succeed.
async function act(
  identity: DemoIdentity,
  id: string,
  action: string,
  payload: object = {},
): Promise<RequestDetail> {
  await switchTo(identity);
  const response = await post(id, action, payload);
  expect(response.statusCode).toBe(200);
  return response.json<RequestDetail>();
}

async function createRequest(): Promise<RequestDetail> {
  await switchTo('employee');
  const response = await visitor.inject({
    method: 'POST',
    url: '/api/v1/requests',
    payload: input,
  });
  expect(response.statusCode).toBe(201);
  return response.json<RequestDetail>();
}

async function assigned(id: string): Promise<RequestDetail> {
  await act('approver', id, 'approve', { comment: approval });
  return act('it_agent', id, 'assign');
}

async function reach(
  status: RequestStatus,
  id: string,
): Promise<RequestDetail> {
  switch (status) {
    case 'pending_approval': {
      await switchTo('employee');
      const response = await visitor.inject({ url: `/api/v1/requests/${id}` });
      return response.json<RequestDetail>();
    }
    case 'needs_info':
      return act('approver', id, 'request_info', validBodies.request_info);
    case 'rejected':
      return act('approver', id, 'reject', { reason: rejectReason });
    case 'approved':
      return act('approver', id, 'approve', { comment: approval });
    case 'in_progress':
      return assigned(id);
    case 'completed':
      await assigned(id);
      return act('it_agent', id, 'complete');
    case 'cancelled':
      return act('employee', id, 'cancel', validBodies.cancel);
  }
}

async function requestIn(status: RequestStatus): Promise<RequestDetail> {
  const created = await createRequest();
  const request = await reach(status, created.id);
  expect(request.status).toBe(status);
  return request;
}

async function stored(id: string): Promise<RequestRow> {
  const [row] = await getTestDb()
    .select()
    .from(requests)
    .where(eq(requests.id, id));
  if (!row) throw new Error('Request not found.');
  return row;
}

function storedEvents(id: string) {
  return getTestDb()
    .select()
    .from(requestEvents)
    .where(eq(requestEvents.requestId, id))
    .orderBy(asc(requestEvents.id));
}

function history(request: RequestDetail) {
  return request.events.map((event) => [
    event.type,
    event.actor.id,
    event.fromStatus,
    event.toStatus,
    event.note,
  ]);
}

it('asks, answers and approves twice over', async () => {
  const created = await createRequest();
  const employeeId = created.requester.id;
  const approverId = created.approver.id;
  const secondQuestion = 'Which project do you need to open?';
  const secondAnswer = 'The campaigns project, for my team.';
  for (const [asked, replied] of [
    [question, answer],
    [secondQuestion, secondAnswer],
  ]) {
    expect(
      await act('approver', created.id, 'request_info', { message: asked }),
    ).toMatchObject({
      status: 'needs_info',
      decidedAt: null,
      decisionComment: null,
    });
    expect(
      await act('employee', created.id, 'resubmit', { message: replied }),
    ).toMatchObject({
      status: 'pending_approval',
      decidedAt: null,
      decisionComment: null,
    });
  }
  const approved = await act('approver', created.id, 'approve', {
    comment: approval,
  });
  expect(approved).toMatchObject({
    status: 'approved',
    decisionComment: approval,
  });
  expect(approved.decidedAt).not.toBeNull();
  expect(history(approved)).toEqual([
    ['created', employeeId, null, 'pending_approval', null],
    ['info_requested', approverId, 'pending_approval', 'needs_info', question],
    ['resubmitted', employeeId, 'needs_info', 'pending_approval', answer],
    [
      'info_requested',
      approverId,
      'pending_approval',
      'needs_info',
      secondQuestion,
    ],
    ['resubmitted', employeeId, 'needs_info', 'pending_approval', secondAnswer],
    ['approved', approverId, 'pending_approval', 'approved', approval],
  ]);
  expect((await stored(created.id)).version).toBe(5);
});

it.each<{ status: RequestStatus; reason: string | null }>([
  { status: 'pending_approval', reason: cancelReason },
  { status: 'pending_approval', reason: null },
  { status: 'needs_info', reason: cancelReason },
  { status: 'needs_info', reason: null },
  { status: 'approved', reason: cancelReason },
  { status: 'approved', reason: null },
])('cancels from $status (reason: $reason)', async ({ status, reason }) => {
  const before = await requestIn(status);
  const cancelled = await act(
    'employee',
    before.id,
    'cancel',
    reason === null ? {} : { reason },
  );
  expect(cancelled).toMatchObject({
    status: 'cancelled',
    assignee: null,
    decidedAt: before.decidedAt,
    decisionComment: before.decisionComment,
    allowedActions: [],
  });
  expect(cancelled.decidedAt === null).toBe(status !== 'approved');
  expect(cancelled.events).toHaveLength(before.events.length + 1);
  expect(history(cancelled).at(-1)).toEqual([
    'cancelled',
    before.requester.id,
    status,
    'cancelled',
    reason,
  ]);
});

it('cannot cancel in progress, and can after a release', async () => {
  const taken = await requestIn('in_progress');
  const row = await stored(taken.id);
  const events = await storedEvents(taken.id);
  await switchTo('employee');
  const refused = await post(taken.id, 'cancel', validBodies.cancel);
  expect(refused.statusCode).toBe(409);
  expect(refused.json<ApiErrorBody>().error.code).toBe('INVALID_TRANSITION');
  expect(await stored(taken.id)).toEqual(row);
  expect(await storedEvents(taken.id)).toEqual(events);

  await act('it_agent', taken.id, 'release', {
    reason: 'Another technician will handle this.',
  });
  const cancelled = await act(
    'employee',
    taken.id,
    'cancel',
    validBodies.cancel,
  );
  expect(cancelled).toMatchObject({
    status: 'cancelled',
    assignee: null,
    decidedAt: taken.decidedAt,
    decisionComment: approval,
  });
  expect(cancelled.events.map((event) => event.type)).toEqual([
    'created',
    'approved',
    'assigned',
    'released',
    'cancelled',
  ]);
});

type Rejection = {
  action: NewAction;
  code: ErrorCode;
  statusCode: number;
  identity: DemoIdentity;
  status: RequestStatus;
  body: Record<string, string>;
  fields?: Record<string, string[]>;
};

function invalidText(
  action: NewAction,
  identity: DemoIdentity,
  status: RequestStatus,
  field: 'message' | 'reason',
  length: number,
  fieldCode: 'too_short' | 'too_long',
): Rejection {
  return {
    action,
    code: 'VALIDATION_ERROR',
    statusCode: 400,
    identity,
    status,
    body: { [field]: 'a'.repeat(length) },
    fields: { [field]: [fieldCode] },
  };
}

function refusal(
  action: NewAction,
  code: 'FORBIDDEN' | 'NOT_FOUND' | 'INVALID_TRANSITION',
  identity: DemoIdentity,
  status: RequestStatus,
): Rejection {
  const statusCodes = {
    FORBIDDEN: 403,
    NOT_FOUND: 404,
    INVALID_TRANSITION: 409,
  };
  return {
    action,
    code,
    statusCode: statusCodes[code],
    identity,
    status,
    body: validBodies[action],
  };
}

it.each<Rejection>([
  invalidText(
    'request_info',
    'approver',
    'pending_approval',
    'message',
    9,
    'too_short',
  ),
  invalidText(
    'request_info',
    'approver',
    'pending_approval',
    'message',
    501,
    'too_long',
  ),
  invalidText('resubmit', 'employee', 'needs_info', 'message', 9, 'too_short'),
  invalidText('resubmit', 'employee', 'needs_info', 'message', 501, 'too_long'),
  invalidText(
    'cancel',
    'employee',
    'pending_approval',
    'reason',
    501,
    'too_long',
  ),
  refusal('request_info', 'FORBIDDEN', 'employee', 'pending_approval'),
  refusal('resubmit', 'FORBIDDEN', 'approver', 'needs_info'),
  refusal('cancel', 'FORBIDDEN', 'approver', 'pending_approval'),
  refusal('request_info', 'NOT_FOUND', 'it_agent', 'needs_info'),
  refusal('request_info', 'NOT_FOUND', 'it_agent', 'cancelled'),
  refusal('resubmit', 'NOT_FOUND', 'it_agent', 'needs_info'),
  refusal('resubmit', 'NOT_FOUND', 'it_agent', 'cancelled'),
  refusal('cancel', 'NOT_FOUND', 'it_agent', 'needs_info'),
  refusal('cancel', 'NOT_FOUND', 'it_agent', 'cancelled'),
  refusal('request_info', 'INVALID_TRANSITION', 'approver', 'needs_info'),
  refusal('resubmit', 'INVALID_TRANSITION', 'employee', 'pending_approval'),
  refusal('cancel', 'INVALID_TRANSITION', 'employee', 'rejected'),
])(
  'rejects $action with $code ($identity on $status)',
  async ({ action, code, statusCode, identity, status, body, fields }) => {
    const target = await requestIn(status);
    await switchTo(identity);
    const row = await stored(target.id);
    const events = await storedEvents(target.id);
    const response = await post(target.id, action, body);
    expect(response.statusCode).toBe(statusCode);
    const { error } = response.json<ApiErrorBody>();
    expect(error.code).toBe(code);
    if (fields) expect(error.details).toEqual({ fields });
    expect(await stored(target.id)).toEqual(row);
    expect(await storedEvents(target.id)).toEqual(events);
  },
);

it('the UPDATE itself checks the actor', async () => {
  const db = getTestDb();
  const created = await createRequest();
  const pending = await stored(created.id);
  const { demoSpaceId: scopeId, requesterId, approverId } = pending;
  function update(
    userId: string,
    current: RequestRow,
    action: NewAction,
    status: RequestStatus,
  ) {
    const actor: Actor = { userId, scopeId, roles: [] };
    return db.transaction((tx) =>
      updateRequest(tx, actor, current, action, { status }, new Date()),
    );
  }

  for (const userId of [approverId, randomUUID()])
    expect(
      await update(userId, pending, 'cancel', 'cancelled'),
    ).toBeUndefined();
  for (const userId of [requesterId, randomUUID()])
    expect(
      await update(userId, pending, 'request_info', 'needs_info'),
    ).toBeUndefined();
  expect(await stored(created.id)).toEqual(pending);

  // The rightful actor proves that only the actor condition was missing.
  expect(
    await update(approverId, pending, 'request_info', 'needs_info'),
  ).toMatchObject({ status: 'needs_info' });
  const waiting = await findRequest(db, scopeId, created.id);
  if (!waiting) throw new Error('Request not found.');
  for (const userId of [approverId, randomUUID()])
    expect(
      await update(userId, waiting, 'resubmit', 'pending_approval'),
    ).toBeUndefined();
  expect(await stored(created.id)).toEqual(waiting);
  expect(
    await update(requesterId, waiting, 'resubmit', 'pending_approval'),
  ).toMatchObject({ status: 'pending_approval' });
});

describe('through the service on an empty space', () => {
  const data: CreateRequestInput = {
    softwareName: 'Figma',
    accessLevel: 'edit',
    accessDetail: null,
    justification: 'I need to edit the team designs.',
    neededBy: null,
    comments: null,
  };

  it('approver views follow the decision', async () => {
    const db = getTestDb();
    const space = await insertSpace(db);
    const scopeId = space.spaceId;
    const employee: Actor = {
      userId: space.employeeId,
      scopeId,
      roles: ['requester'],
    };
    const approver: Actor = {
      userId: space.approverId,
      scopeId,
      roles: ['approver'],
    };
    const agent: Actor = {
      userId: space.agentId,
      scopeId,
      roles: ['it_agent'],
    };
    let sequence = 0;
    const service = new RequestService(db, {
      reserveCreation: () => Promise.resolve(),
      allocateCode: () => Promise.resolve(`FD-${++sequence}`),
    });
    const create = () => service.create(employee, data);

    const pending = await create();
    const waiting = await create();
    const approved = await create();
    const rejected = await create();
    const cancelledUndecided = await create();
    const cancelledApproved = await create();
    await service.requestInfo(approver, waiting.id, { message: question });
    await service.approve(approver, approved.id, { comment: null });
    await service.reject(approver, rejected.id, { reason: rejectReason });
    await service.cancel(employee, cancelledUndecided.id, { reason: null });
    await service.approve(approver, cancelledApproved.id, { comment: null });
    await service.cancel(employee, cancelledApproved.id, { reason: null });

    async function ids(
      view: 'approvals_pending' | 'approvals_waiting' | 'approvals_decided',
    ) {
      const page = await service.list(approver, { view });
      return page.items.map((item) => item.id).toSorted();
    }
    expect(await ids('approvals_pending')).toEqual([pending.id]);
    expect(await ids('approvals_waiting')).toEqual([waiting.id]);
    expect(await ids('approvals_decided')).toEqual(
      [approved.id, rejected.id, cancelledApproved.id].toSorted(),
    );
    expect(await service.get(approver, cancelledUndecided.id)).toMatchObject({
      status: 'cancelled',
      allowedActions: [],
    });
    for (const other of [employee, agent])
      await expect(
        service.list(other, { view: 'approvals_waiting' }),
      ).rejects.toMatchObject({ code: 'FORBIDDEN' });
  });
});

it('cancelling does not give quota back', async () => {
  await app.close();
  app = await buildApp({
    config: { ...config, demo: { ...config.demo, maxRequests: 1 } },
    db: getTestDb(),
    clock: () => now,
  });
  visitor = await newVisitor(app, 'en');
  const created = await createRequest();
  await act('employee', created.id, 'cancel');
  const response = await visitor.inject({
    method: 'POST',
    url: '/api/v1/requests',
    payload: input,
  });
  expect(response.statusCode).toBe(422);
  expect(response.json<ApiErrorBody>().error.code).toBe('QUOTA_EXCEEDED');
});
