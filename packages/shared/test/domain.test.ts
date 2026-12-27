import { expect, it } from 'vitest';
import {
  ERROR_CODES,
  EVENT_TYPES,
  LIST_VIEWS,
  REQUEST_ACTIONS,
  REQUEST_STATUSES,
  TERMINAL_STATUSES,
} from '../src/index.js';

it('declares the seven statuses of the design and the three final ones', () => {
  expect(REQUEST_STATUSES).toEqual([
    'pending_approval',
    'needs_info',
    'rejected',
    'approved',
    'in_progress',
    'completed',
    'cancelled',
  ]);
  expect(TERMINAL_STATUSES).toEqual(['rejected', 'completed', 'cancelled']);
});

it('declares the actions, event types and list views in order', () => {
  expect(REQUEST_ACTIONS).toEqual([
    'approve',
    'request_info',
    'reject',
    'assign',
    'release',
    'complete',
    'resubmit',
    'cancel',
  ]);
  expect(EVENT_TYPES).toEqual([
    'created',
    'info_requested',
    'resubmitted',
    'approved',
    'rejected',
    'assigned',
    'released',
    'completed',
    'cancelled',
  ]);
  expect(LIST_VIEWS).toEqual([
    'mine',
    'approvals_pending',
    'approvals_waiting',
    'approvals_decided',
    'queue',
    'assigned',
    'completed',
  ]);
});

it('declares the error codes of design section 8', () => {
  expect(ERROR_CODES).toHaveLength(12);
});
