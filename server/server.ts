import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import { env, hasExternalAiCredentials, isSupabaseConfigured } from './shared/config/env.js';
import type { AiImageProvider } from './infrastructure/ai/AiImageProvider.js';
import { MockAiImageProvider } from './infrastructure/ai/MockAiImageProvider.js';
import { ExternalAiImageProvider } from './infrastructure/ai/ExternalAiImageProvider.js';
import {
  GenerateTryOnUseCase,
  type TryOnPersistence,
} from './application/use-cases/GenerateTryOnUseCase.js';
import { GetStoreGarmentsUseCase } from './application/use-cases/GetStoreGarmentsUseCase.js';
import { TrackAnalyticsEventUseCase } from './application/use-cases/TrackAnalyticsEventUseCase.js';
import { TryOnController } from './controllers/TryOnController.js';
import { GarmentController } from './controllers/GarmentController.js';
import { AnalyticsController } from './controllers/AnalyticsController.js';
import { createTryOnRouter } from './routes/tryOnRoutes.js';
import { createGarmentRouter } from './routes/garmentRoutes.js';
import { createAnalyticsRouter } from './routes/analyticsRoutes.js';
import { getSupabaseAdmin } from './infrastructure/database/SupabaseAdminClient.js';
import { StoreRepository } from './infrastructure/database/repositories/StoreRepository.js';
import { GarmentRepository } from './infrastructure/database/repositories/GarmentRepository.js';
import { TryOnRequestRepository } from './infrastructure/database/repositories/TryOnRequestRepository.js';
import { AnalyticsEventRepository } from './infrastructure/database/repositories/AnalyticsEventRepository.js';
import { createRequestId } from './shared/utils/createRequestId.js';

/**
 * Selecciona el proveedor de IA según configuración.
 * El externo SOLO se usa si AI_PROVIDER=external Y hay credenciales.
 * En cualquier otro caso cae al mock (default seguro).
 */
function createAiImageProvider(): AiImageProvider {
  if (env.aiProvider === 'external' && hasExternalAiCredentials()) {
    return new ExternalAiImageProvider(env.aiApiKey);
  }
  return new MockAiImageProvider();
}

/**
 * Arma las dependencias que usan Supabase. Si no está configurado, devuelve
 * `null` en todo y el backend funciona como mock puro.
 */
function createSupabaseWiring() {
  const client = getSupabaseAdmin();
  if (!client) {
    return {
      persistence: null as TryOnPersistence | null,
      getStoreGarments: null as GetStoreGarmentsUseCase | null,
      trackEvent: null as TrackAnalyticsEventUseCase | null,
    };
  }

  const storeRepository = new StoreRepository(client);
  const garmentRepository = new GarmentRepository(client, env.supabaseGarmentsBucket);
  const tryOnRequestRepository = new TryOnRequestRepository(client);
  const analyticsEventRepository = new AnalyticsEventRepository(client);

  return {
    persistence: { garmentRepository, tryOnRequestRepository, analyticsEventRepository },
    getStoreGarments: new GetStoreGarmentsUseCase(storeRepository, garmentRepository),
    trackEvent: new TrackAnalyticsEventUseCase(analyticsEventRepository),
  };
}

function createApp() {
  const app = express();

  app.use(cors({ origin: env.frontendOrigin }));
  // Parser JSON para endpoints como /api/analytics/events. No afecta a multer,
  // que maneja multipart/form-data en /api/try-on.
  app.use(express.json({ limit: '64kb' }));

  const aiImageProvider = createAiImageProvider();
  const { persistence, getStoreGarments, trackEvent } = createSupabaseWiring();

  const generateTryOn = new GenerateTryOnUseCase(aiImageProvider, persistence);
  const tryOnController = new TryOnController(generateTryOn);
  const garmentController = new GarmentController(getStoreGarments);
  const analyticsController = new AnalyticsController(trackEvent);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', createTryOnRouter(tryOnController));
  app.use('/api', createGarmentRouter(garmentController));
  app.use('/api', createAnalyticsRouter(analyticsController));

  // Error handler global: nunca expone stack traces ni detalles internos.
  app.use((_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    res.status(500).json({
      requestId: createRequestId(),
      status: 'error',
      message: 'Ocurrió un error inesperado.',
    });
  });

  return app;
}

const app = createApp();

app.listen(env.port, () => {
  const providerLabel =
    env.aiProvider === 'external' && hasExternalAiCredentials() ? 'external' : 'mock';
  const persistenceLabel = isSupabaseConfigured() ? 'supabase' : 'mock (sin persistencia)';
  console.log(`MiVestimenta backend escuchando en http://localhost:${env.port}`);
  console.log(`Proveedor de IA activo: ${providerLabel}`);
  console.log(`Persistencia: ${persistenceLabel}`);
});
