import { Router } from 'express';
import type { AnalyticsController } from '../controllers/AnalyticsController.js';

/**
 * Rutas de analítica del funnel.
 * POST /api/analytics/events
 */
export function createAnalyticsRouter(controller: AnalyticsController): Router {
  const router = Router();
  router.post('/analytics/events', controller.handleTrack);
  return router;
}
