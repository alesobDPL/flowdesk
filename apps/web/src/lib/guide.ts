import type { DemoIdentity, TourRequest } from '@flowdesk/shared';

export type GuideAction =
  | { kind: 'switch'; identity: DemoIdentity }
  | { kind: 'form' }
  | { kind: 'request'; id: string };

export type GuideStep = {
  step: 1 | 2 | 4 | 5 | 6 | 7 | 8 | 9;
  message:
    | 'start'
    | 'create'
    | 'rejected'
    | 'toApprover'
    | 'approve'
    | 'toTechnician'
    | 'assign'
    | 'complete'
    | 'toEmployee'
    | 'review'
    | 'finished';
  action: GuideAction | null; // null at the destination
};

const switchTo = (identity: DemoIdentity): GuideAction => ({
  kind: 'switch',
  identity,
});

// Step 3 (checking the new request) happens on arrival, so it is never shown.
export function guideStep(
  request: TourRequest | null,
  identity: DemoIdentity,
  screen: { pathname: string; requestId?: string },
): GuideStep {
  if (request === null || request.status === 'rejected') {
    const rejected = request !== null;
    if (identity !== 'employee')
      return {
        step: 1,
        message: rejected ? 'rejected' : 'start',
        action: switchTo('employee'),
      };
    return {
      step: 2,
      message: rejected ? 'rejected' : 'create',
      action: screen.pathname === '/app/requests/new' ? null : { kind: 'form' },
    };
  }

  const here =
    screen.pathname === '/app/requests/[id]' && screen.requestId === request.id;
  const open: GuideAction | null = here
    ? null
    : { kind: 'request', id: request.id };

  if (request.status === 'pending_approval')
    return identity === 'approver'
      ? { step: 5, message: 'approve', action: open }
      : { step: 4, message: 'toApprover', action: switchTo('approver') };

  if (request.status === 'completed') {
    if (identity !== 'employee')
      return { step: 9, message: 'toEmployee', action: switchTo('employee') };
    return { step: 9, message: here ? 'finished' : 'review', action: open };
  }

  if (identity !== 'it_agent')
    return { step: 6, message: 'toTechnician', action: switchTo('it_agent') };
  return request.status === 'approved'
    ? { step: 7, message: 'assign', action: open }
    : { step: 8, message: 'complete', action: open };
}
