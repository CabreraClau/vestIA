import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import { env, hasExternalAiCredentials } from './shared/config/env.js';
import type { AiImageProvider } from './infrastructure/ai/AiImageProvider.js';
import { MockAiImageProvider } from './infrastructure/ai/MockAiImageProvider.js';
import { ExternalAiImageProvider } from './infrastructure/ai/ExternalAiImageProvider.js';
import { GenerateTryOnUseCase } from './application/use-cases/GenerateTryOnUseCase.js';
import { TryOnController } from './controllers/TryOnController.js';
import { createTryOnRouter } from './routes/tryOnRoutes.js';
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

function createApp() {
  const app = express();

  app.use(cors({ origin: env.frontendOrigin }));

  const aiImageProvider = createAiImageProvider();
  const generateTryOn = new GenerateTryOnUseCase(aiImageProvider);
  const controller = new TryOnController(generateTryOn);

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api', createTryOnRouter(controller));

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
  console.log(`MiVestimenta backend escuchando en http://localhost:${env.port}`);
  console.log(`Proveedor de IA activo: ${providerLabel}`);
});
