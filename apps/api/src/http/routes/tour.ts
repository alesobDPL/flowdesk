import type { TourState } from '@flowdesk/shared';
import type { FastifyInstance } from 'fastify';
import type { Db } from '../../db/client.js';
import {
  getTourProgress,
  getTourRequest,
} from '../../demo/tour/tour.service.js';

export function registerTour(app: FastifyInstance, db: Db): void {
  app.get(
    '/demo/tour',
    { preHandler: app.requireSession },
    async (request): Promise<TourState> => {
      const { scopeId } = request.demoSession!.actor;
      const [progress, toured] = await Promise.all([
        getTourProgress(db, scopeId),
        getTourRequest(db, scopeId),
      ]);
      return { ...progress, request: toured };
    },
  );
}
