import type { RequestAction, RequestStatus } from '@flowdesk/shared';

const transitions: Record<
  RequestStatus,
  Partial<Record<RequestAction, RequestStatus>>
> = {
  pending_approval: {
    approve: 'approved',
    request_info: 'needs_info',
    reject: 'rejected',
    cancel: 'cancelled',
  },
  needs_info: { resubmit: 'pending_approval', cancel: 'cancelled' },
  rejected: {},
  approved: { assign: 'in_progress', cancel: 'cancelled' },
  in_progress: { release: 'approved', complete: 'completed' },
  completed: {},
  cancelled: {},
};

export function nextStatus(
  from: RequestStatus,
  action: RequestAction,
): RequestStatus | null {
  return transitions[from][action] ?? null;
}
