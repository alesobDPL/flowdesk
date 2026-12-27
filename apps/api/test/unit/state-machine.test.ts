import {
  REQUEST_ACTIONS,
  REQUEST_STATUSES,
  type RequestAction,
  type RequestStatus,
} from '@flowdesk/shared';
import { describe, expect, it } from 'vitest';
import { nextStatus } from '../../src/core/requests/state-machine.js';

const table: [RequestStatus, RequestAction, RequestStatus | null][] = [
  ['pending_approval', 'approve', 'approved'],
  ['pending_approval', 'request_info', 'needs_info'],
  ['pending_approval', 'reject', 'rejected'],
  ['pending_approval', 'assign', null],
  ['pending_approval', 'release', null],
  ['pending_approval', 'complete', null],
  ['pending_approval', 'resubmit', null],
  ['pending_approval', 'cancel', 'cancelled'],
  ['needs_info', 'approve', null],
  ['needs_info', 'request_info', null],
  ['needs_info', 'reject', null],
  ['needs_info', 'assign', null],
  ['needs_info', 'release', null],
  ['needs_info', 'complete', null],
  ['needs_info', 'resubmit', 'pending_approval'],
  ['needs_info', 'cancel', 'cancelled'],
  ['rejected', 'approve', null],
  ['rejected', 'request_info', null],
  ['rejected', 'reject', null],
  ['rejected', 'assign', null],
  ['rejected', 'release', null],
  ['rejected', 'complete', null],
  ['rejected', 'resubmit', null],
  ['rejected', 'cancel', null],
  ['approved', 'approve', null],
  ['approved', 'request_info', null],
  ['approved', 'reject', null],
  ['approved', 'assign', 'in_progress'],
  ['approved', 'release', null],
  ['approved', 'complete', null],
  ['approved', 'resubmit', null],
  ['approved', 'cancel', 'cancelled'],
  ['in_progress', 'approve', null],
  ['in_progress', 'request_info', null],
  ['in_progress', 'reject', null],
  ['in_progress', 'assign', null],
  ['in_progress', 'release', 'approved'],
  ['in_progress', 'complete', 'completed'],
  ['in_progress', 'resubmit', null],
  ['in_progress', 'cancel', null],
  ['completed', 'approve', null],
  ['completed', 'request_info', null],
  ['completed', 'reject', null],
  ['completed', 'assign', null],
  ['completed', 'release', null],
  ['completed', 'complete', null],
  ['completed', 'resubmit', null],
  ['completed', 'cancel', null],
  ['cancelled', 'approve', null],
  ['cancelled', 'request_info', null],
  ['cancelled', 'reject', null],
  ['cancelled', 'assign', null],
  ['cancelled', 'release', null],
  ['cancelled', 'complete', null],
  ['cancelled', 'resubmit', null],
  ['cancelled', 'cancel', null],
];

describe('nextStatus', () => {
  it.each(table)('%s + %s → %s', (from, action, expected) => {
    expect(nextStatus(from, action)).toBe(expected);
  });

  it('covers every status and action', () => {
    const covered = new Set(table.map(([from, action]) => `${from} ${action}`));
    expect(covered.size).toBe(REQUEST_STATUSES.length * REQUEST_ACTIONS.length);
  });
});
