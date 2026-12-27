import type { RequestStatus } from '@flowdesk/shared';

export const STAGES = ['request', 'decision', 'fulfillment', 'access'] as const;
export type Stage = (typeof STAGES)[number];
export type StageState = 'done' | 'current' | 'pending' | 'stopped' | 'skipped';

export const stagesByStatus: Record<
  RequestStatus,
  Record<Stage, StageState>
> = {
  pending_approval: {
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
