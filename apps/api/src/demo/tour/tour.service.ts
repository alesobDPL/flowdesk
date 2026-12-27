import type { TourProgress, TourRequest } from '@flowdesk/shared';
import { and, desc, eq, sql } from 'drizzle-orm';
import type { Db } from '../../db/client.js';
import { requestEvents, requests } from '../../db/schema.js';

// The furthest step of the tour ranks first.
const tourRank = sql`CASE ${requests.status}
  WHEN 'completed' THEN 1
  WHEN 'in_progress' THEN 2
  WHEN 'approved' THEN 3
  WHEN 'pending_approval' THEN 4
  WHEN 'needs_info' THEN 5
  WHEN 'rejected' THEN 6
  WHEN 'cancelled' THEN 6
END`;

// The most advanced visitor request, so creating another one does not restart
// the tour.
export async function getTourRequest(
  db: Db,
  scopeId: string,
): Promise<TourRequest | null> {
  const [request] = await db
    .select({ id: requests.id, code: requests.code, status: requests.status })
    .from(requests)
    .where(and(eq(requests.demoSpaceId, scopeId), eq(requests.isSample, false)))
    .orderBy(tourRank, desc(requests.createdAt), desc(requests.code))
    .limit(1);
  return request ?? null;
}

export async function getTourProgress(
  db: Db,
  scopeId: string,
): Promise<TourProgress> {
  const rows = await db
    .select({ requestId: requests.id, eventType: requestEvents.type })
    .from(requests)
    .leftJoin(
      requestEvents,
      and(
        eq(requestEvents.demoSpaceId, requests.demoSpaceId),
        eq(requestEvents.requestId, requests.id),
      ),
    )
    .where(
      and(eq(requests.demoSpaceId, scopeId), eq(requests.isSample, false)),
    );
  return {
    created: rows.length > 0,
    decided: rows.some(
      (row) => row.eventType === 'approved' || row.eventType === 'rejected',
    ),
    assigned: rows.some((row) => row.eventType === 'assigned'),
    completed: rows.some((row) => row.eventType === 'completed'),
  };
}
