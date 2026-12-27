import {
  APP_TIME_ZONE,
  TERMINAL_STATUSES,
  todayIn,
  type RequestStatus,
} from '@flowdesk/shared';

export function dueNotice(
  request: { neededBy: string | null; status: RequestStatus },
  now: Date,
): 'overdue' | 'today' | null {
  const { neededBy, status } = request;
  if (!neededBy || TERMINAL_STATUSES.includes(status)) return null;
  // Both sides are YYYY-MM-DD calendar dates, so they compare as strings.
  const today = todayIn(APP_TIME_ZONE, now);
  if (neededBy < today) return 'overdue';
  return neededBy === today ? 'today' : null;
}
