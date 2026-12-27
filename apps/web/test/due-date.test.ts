import { describe, expect, it } from 'vitest';
import { dueNotice } from '../src/lib/due-date';

// 23:30 on 2026-11-22 in America/Santiago, already the 23rd in UTC.
const now = new Date('2026-11-23T02:30:00Z');

describe('dueNotice', () => {
  it.each([
    { neededBy: '2026-11-21', expected: 'overdue' },
    { neededBy: '2026-11-22', expected: 'today' },
    { neededBy: '2026-11-23', expected: null },
    { neededBy: null, expected: null },
  ] as const)(
    'returns $expected when needed by $neededBy',
    ({ neededBy, expected }) => {
      expect(dueNotice({ neededBy, status: 'approved' }, now)).toBe(expected);
    },
  );

  it.each([
    { status: 'pending_approval', expected: 'overdue' },
    { status: 'approved', expected: 'overdue' },
    { status: 'in_progress', expected: 'overdue' },
    { status: 'completed', expected: null },
    { status: 'rejected', expected: null },
    { status: 'needs_info', expected: 'overdue' },
    { status: 'cancelled', expected: null },
  ] as const)(
    'returns $expected for a past date on a $status request',
    ({ status, expected }) => {
      expect(dueNotice({ neededBy: '2026-11-21', status }, now)).toBe(expected);
    },
  );
});
