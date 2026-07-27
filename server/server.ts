import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import { env, hasFalCredentials, isSupabaseConfigured } from './shared/config/env.js';
import type { AiImageProvider } from './infrastructure/ai/AiImageProvider.js';
import { MockAiImageProvider } from './infrastructure/ai/MockAiImageProvider.js';
import { FalAiImageProvider } from './infrastructure/ai/FalAiImageProvider.js';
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
import { DemoTryOnGarmentCatalog } from './infrastructure/catalog/DemoTryOnGarmentCatalog.js';
import { SupabaseTryOnGarmentCatalog } from './infrastructure/catalog/SupabaseTryOnGarmentCatalog.js';
import { CompositeTryOnGarmentCatalog } from './infrastructure/catalog/CompositeTryOnGarmentCatalog.js';
import type { TryOnGarmentCatalog } from './application/ports/TryOnGarmentCatalog.js';

/**
 * Selecciona el proveedor de IA según configuración.
 * fal SOLO se usa si AI_PROVIDER=fal Y hay credenciales.
 * En cualquier otro caso cae al mock (default seguro).
 */
function createAiImageProvider(): AiImageProvider {
  if (env.aiProvider === 'fal' && hasFalCredentials()) {
    return new FalAiImageProvider({
      apiKey: env.falKey,
      model: env.falModel,
      timeoutMs: env.falTimeoutMs,
      pollIntervalMs: env.falPollIntervalMs,
      retryCooldownMs: env.falRetryCooldownMs,
    });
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
      garmentCatalog: new DemoTryOnGarmentCatalog() as TryOnGarmentCatalog,
      getStoreGarments: null as GetStoreGarmentsUseCase | null,
      trackEvent: null as TrackAnalyticsEventUseCase | null,
    };
  }

  const storeRepository = new StoreRepository(client);
  const garmentRepository = new GarmentRepository(client, env.supabaseGarmentsBucket);
  const tryOnRequestRepository = new TryOnRequestRepository(client);
  const analyticsEventRepository = new AnalyticsEventRepository(client);

  return {
    persistence: { tryOnRequestRepository, analyticsEventRepository },
    garmentCatalog: new CompositeTryOnGarmentCatalog([
      new DemoTryOnGarmentCatalog(),
      new SupabaseTryOnGarmentCatalog(garmentRepository),
    ]),
    getStoreGarments: new GetStoreGarmentsUseCase(storeRepository, garmentRepository),
    trackEvent: new TrackAnalyticsEventUseCase(analyticsEventRepository),
  };
}

function createApp() {
  const app = express();

  if (env.trustProxyHops > 0) {
    app.set('trust proxy', env.trustProxyHops);
  }

  app.use(
    cors({
      origin: env.frontendOrigin,
      allowedHeaders: ['Content-Type', 'X-Session-Id'],
      // El navegador necesita leerlo para deshabilitar reintentos mientras una
      // cancelación remota todavía podría estar en curso.
      exposedHeaders: ['Retry-After'],
    }),
  );
  // Parser JSON para endpoints como /api/analytics/events. No afecta a multer,
  // que maneja multipart/form-data en /api/try-on.
  app.use(express.json({ limit: '64kb' }));

  const aiImageProvider = createAiImageProvider();
  const { persistence, garmentCatalog, getStoreGarments, trackEvent } = createSupabaseWiring();

  const generateTryOn = new GenerateTryOnUseCase(aiImageProvider, garmentCatalog, persistence);
  const tryOnController = new TryOnController(generateTryOn);
  const garmentController = new GarmentController(getStoreGarments);
  const analyticsController = new AnalyticsController(trackEvent);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use(
    '/api',
    createTryOnRouter(tryOnController, {
      windowMs: env.tryOnRateLimitWindowMs,
      maxPerIp: env.tryOnRateLimitMaxPerIp,
      maxPerSession: env.tryOnRateLimitMaxPerSession,
    }),
  );
  app.use('/api', createGarmentRouter(garmentController));
  app.use('/api', createAnalyticsRouter(analyticsController));

  // Error handler global: nunca expone stack traces ni detalles internos.
  app.use((_err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    void _next; // Express identifica el error handler por sus cuatro parámetros.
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
    env.aiProvider === 'fal' && hasFalCredentials() ? `fal (${env.falModel})` : 'mock';
  const persistenceLabel = isSupabaseConfigured() ? 'supabase' : 'mock (sin persistencia)';
  console.log(`MiVestimenta backend escuchando en http://localhost:${env.port}`);
  console.log(`Proveedor de IA activo: ${providerLabel}`);
  console.log(`Persistencia: ${persistenceLabel}`);
});
