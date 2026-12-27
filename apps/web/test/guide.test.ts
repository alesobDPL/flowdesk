import {
  DEMO_IDENTITIES,
  REQUEST_STATUSES,
  type DemoIdentity,
  type RequestStatus,
  type TourRequest,
} from '@flowdesk/shared';
import { describe, expect, it } from 'vitest';
import en from '../messages/en.json';
import es from '../messages/es.json';
import { guideStep, type GuideStep } from '../src/lib/guide';

const tracked = (status: RequestStatus): TourRequest => ({
  id: 'tracked',
  code: 'FD-0006',
  status,
});
const list = { pathname: '/app/requests' };
const form = { pathname: '/app/requests/new' };
const detail = { pathname: '/app/requests/[id]', requestId: 'tracked' };
const otherDetail = { pathname: '/app/requests/[id]', requestId: 'other' };

const others = (identity: DemoIdentity) =>
  DEMO_IDENTITIES.filter((candidate) => candidate !== identity);
const switchTo = (identity: DemoIdentity) =>
  ({ kind: 'switch', identity }) as const;
const openTracked = { kind: 'request', id: 'tracked' } as const;

type Row = [
  status: RequestStatus | null,
  identities: DemoIdentity[],
  expected: GuideStep,
];

const rows: Row[] = [
  [
    null,
    others('employee'),
    { step: 1, message: 'start', action: switchTo('employee') },
  ],
  [
    null,
    ['employee'],
    { step: 2, message: 'create', action: { kind: 'form' } },
  ],
  [
    'rejected',
    others('employee'),
    { step: 1, message: 'rejected', action: switchTo('employee') },
  ],
  [
    'rejected',
    ['employee'],
    { step: 2, message: 'rejected', action: { kind: 'form' } },
  ],
  [
    'cancelled',
    others('employee'),
    { step: 1, message: 'cancelled', action: switchTo('employee') },
  ],
  [
    'cancelled',
    ['employee'],
    { step: 2, message: 'cancelled', action: { kind: 'form' } },
  ],
  [
    'needs_info',
    others('employee'),
    { step: 5, message: 'toRequester', action: switchTo('employee') },
  ],
  [
    'needs_info',
    ['employee'],
    { step: 5, message: 'resubmit', action: openTracked },
  ],
  [
    'pending_approval',
    others('approver'),
    { step: 4, message: 'toApprover', action: switchTo('approver') },
  ],
  [
    'pending_approval',
    ['approver'],
    { step: 5, message: 'approve', action: openTracked },
  ],
  [
    'approved',
    others('it_agent'),
    { step: 6, message: 'toTechnician', action: switchTo('it_agent') },
  ],
  [
    'in_progress',
    others('it_agent'),
    { step: 6, message: 'toTechnician', action: switchTo('it_agent') },
  ],
  [
    'approved',
    ['it_agent'],
    { step: 7, message: 'assign', action: openTracked },
  ],
  [
    'in_progress',
    ['it_agent'],
    { step: 8, message: 'complete', action: openTracked },
  ],
  [
    'completed',
    others('employee'),
    { step: 9, message: 'toEmployee', action: switchTo('employee') },
  ],
  [
    'completed',
    ['employee'],
    { step: 9, message: 'review', action: openTracked },
  ],
];

describe('guideStep', () => {
  it.each(rows)('%s as %j', (status, identities, expected) => {
    for (const identity of identities)
      expect(
        guideStep(status && tracked(status), identity, list),
        identity,
      ).toEqual(expected);
  });

  it.each([null, 'rejected', 'cancelled'] as const)(
    'has no step 2 action on the form (%s)',
    (status) => {
      const step = guideStep(status && tracked(status), 'employee', form);
      expect(step.step).toBe(2);
      expect(step.action).toBeNull();
    },
  );

  it.each([
    ['pending_approval', 'approver', 5],
    ['needs_info', 'employee', 5],
    ['approved', 'it_agent', 7],
    ['in_progress', 'it_agent', 8],
  ] as const)(
    'has no action on the tracked detail only (%s)',
    (status, identity, number) => {
      const here = guideStep(tracked(status), identity, detail);
      expect(here.step).toBe(number);
      expect(here.action).toBeNull();
      expect(guideStep(tracked(status), identity, otherDetail).action).toEqual(
        openTracked,
      );
    },
  );

  it('covers every status', () => {
    const sentToTechnician = new Set<RequestStatus>();
    for (const status of REQUEST_STATUSES)
      for (const identity of DEMO_IDENTITIES) {
        const { message, action } = guideStep(tracked(status), identity, list);
        const label = `${status} as ${identity}`;
        expect(es.guide.messages, label).toHaveProperty(message);
        expect(en.guide.messages, label).toHaveProperty(message);
        if (action?.kind === 'switch' && action.identity === 'it_agent')
          sentToTechnician.add(status);
      }
    expect([...sentToTechnician]).toEqual(['approved', 'in_progress']);
  });

  it('finishes when the employee opens the completed request', () => {
    expect(guideStep(tracked('completed'), 'employee', detail)).toEqual({
      step: 9,
      message: 'finished',
      action: null,
    });
    expect(guideStep(tracked('completed'), 'employee', otherDetail)).toEqual({
      step: 9,
      message: 'review',
      action: openTracked,
    });
  });
});
