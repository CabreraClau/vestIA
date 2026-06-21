import { Router } from 'express';
import type { GarmentController } from '../controllers/GarmentController.js';

/**
 * Rutas del catálogo de prendas.
 * GET /api/stores/:storeSlug/garments
 */
export function createGarmentRouter(controller: GarmentController): Router {
  const router = Router();
  router.get('/stores/:storeSlug/garments', controller.handleListByStore);
  return router;
}
