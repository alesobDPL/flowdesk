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
    | 'cancelled'
    | 'toApprover'
    | 'approve'
    | 'toRequester'
    | 'resubmit'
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

// No request to follow: none yet, or the tracked one was closed without access.
function startOver(
  identity: DemoIdentity,
  pathname: string,
  closed?: 'rejected' | 'cancelled',
): GuideStep {
  if (identity !== 'employee')
    return {
      step: 1,
      message: closed ?? 'start',
      action: switchTo('employee'),
    };
  return {
    step: 2,
    message: closed ?? 'create',
    action: pathname === '/app/requests/new' ? null : { kind: 'form' },
  };
}

// Step 3 (checking the new request) happens on arrival, so it is never shown.
export function guideStep(
  request: TourRequest | null,
  identity: DemoIdentity,
  screen: { pathname: string; requestId?: string },
): GuideStep {
  if (request === null) return startOver(identity, screen.pathname);

  const here =
    screen.pathname === '/app/requests/[id]' && screen.requestId === request.id;
  const open: GuideAction | null = here
    ? null
    : { kind: 'request', id: request.id };

  switch (request.status) {
    case 'rejected':
    case 'cancelled':
      return startOver(identity, screen.pathname, request.status);
    case 'pending_approval':
      return identity === 'approver'
        ? { step: 5, message: 'approve', action: open }
        : { step: 4, message: 'toApprover', action: switchTo('approver') };
    // A detour within the decision step: the employee owes a reply.
    case 'needs_info':
      return identity === 'employee'
        ? { step: 5, message: 'resubmit', action: open }
        : { step: 5, message: 'toRequester', action: switchTo('employee') };
    case 'approved':
    case 'in_progress':
      if (identity !== 'it_agent')
        return {
          step: 6,
          message: 'toTechnician',
          action: switchTo('it_agent'),
        };
      return request.status === 'approved'
        ? { step: 7, message: 'assign', action: open }
        : { step: 8, message: 'complete', action: open };
    case 'completed':
      if (identity !== 'employee')
        return {
          step: 9,
          message: 'toEmployee',
          action: switchTo('employee'),
        };
      return { step: 9, message: here ? 'finished' : 'review', action: open };
  }
}
