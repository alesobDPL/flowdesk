import type { RequestDetail, RequestStatus } from '@flowdesk/shared';

export const STAGES = ['request', 'decision', 'fulfillment', 'access'] as const;
export type Stage = (typeof STAGES)[number];
export type StageState = 'done' | 'current' | 'pending' | 'stopped' | 'skipped';

// A cancelled request also depends on whether it had been decided: see stagesOf.
export const stagesByStatus: Record<
  Exclude<RequestStatus, 'cancelled'>,
  Record<Stage, StageState>
> = {
  pending_approval: {
    request: 'done',
    decision: 'current',
    fulfillment: 'pending',
    access: 'pending',
  },
  needs_info: {
    request: 'done',
    decision: 'current',
    fulfillment: 'pending',
    access: 'pending',
  },
  approved: {
    request: 'done',
    decision: 'done',
    fulfillment: 'current',
    access: 'pending',
  },
  in_progress: {
    request: 'done',
    decision: 'done',
    fulfillment: 'current',
    access: 'pending',
  },
  completed: {
    request: 'done',
    decision: 'done',
    fulfillment: 'done',
    access: 'done',
  },
  rejected: {
    request: 'done',
    decision: 'stopped',
    fulfillment: 'skipped',
    access: 'skipped',
  },
};

export function stagesOf(
  request: Pick<RequestDetail, 'status' | 'decidedAt'>,
): Record<Stage, StageState> {
  if (request.status !== 'cancelled') return stagesByStatus[request.status];
  const decided = request.decidedAt !== null;
  return {
    request: 'done',
    decision: decided ? 'done' : 'stopped',
    fulfillment: decided ? 'stopped' : 'skipped',
    access: 'skipped',
  };
}
