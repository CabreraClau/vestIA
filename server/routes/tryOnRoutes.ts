import { Router } from 'express';
import type { Request, Response } from 'express';
import multer from 'multer';
import type { TryOnController } from '../controllers/TryOnController.js';
import {
  createTryOnRateLimiters,
  SessionGenerationGuard,
  TRY_ON_COOLDOWN_LOCAL,
  TRY_ON_SESSION_LOCAL,
  validateTryOnSession,
  type TryOnProtectionOptions,
} from '../middleware/tryOnProtection.js';
import { AppError } from '../shared/errors/AppError.js';
import { createRequestId } from '../shared/utils/createRequestId.js';

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_SIZE_BYTES, files: 1, fields: 3 },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new AppError('Formato no soportado. Subí una imagen JPG, PNG o WEBP.', 415));
    }
  },
});

export function createTryOnRouter(
  controller: TryOnController,
  protection: TryOnProtectionOptions,
): Router {
  const router = Router();
  const uploadSingle = upload.single('userPhoto');
  const guard = new SessionGenerationGuard();
  const { ipLimiter, sessionLimiter } = createTryOnRateLimiters(protection);

  router.post(
    '/try-on',
    (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    },
    ipLimiter,
    validateTryOnSession,
    sessionLimiter,
    async (req: Request, res: Response) => {
      const sessionId = String(res.locals[TRY_ON_SESSION_LOCAL]);
      const acquisition = guard.tryAcquire(sessionId);
      if (acquisition !== 'acquired') {
        if (acquisition === 'cooldown') {
          const retryAfterMs = guard.getCooldownRemainingMs(sessionId);
          res.setHeader('Retry-After', String(Math.max(1, Math.ceil(retryAfterMs / 1_000))));
        }
        res.status(409).json({
          requestId: createRequestId(),
          status: 'error',
          message:
            acquisition === 'cooldown'
              ? 'Esperá el tiempo indicado antes de iniciar otra prueba virtual.'
              : 'Ya hay una prueba virtual en curso para esta sesión.',
        });
        return;
      }

      try {
        await runUpload(uploadSingle, req, res);
        await controller.handleTryOn(req, res);
      } catch (error) {
        handleUploadError(error, res);
      } finally {
        // Se libera al terminar el proveedor, aunque el navegador se haya desconectado.
        const cooldownMs = Number(res.locals[TRY_ON_COOLDOWN_LOCAL] ?? 0);
        guard.release(sessionId, Number.isFinite(cooldownMs) ? cooldownMs : 0);
      }
    },
  );

  return router;
}

function runUpload(
  uploadSingle: ReturnType<typeof upload.single>,
  req: Request,
  res: Response,
): Promise<void> {
  return new Promise((resolve, reject) => {
    uploadSingle(req, res, (error: unknown) => {
      if (error) reject(error);
      else resolve();
    });
  });
}

function handleUploadError(error: unknown, res: Response): void {
  if (res.headersSent) {
    return;
  }

  const requestId = createRequestId();
  if (error instanceof multer.MulterError) {
    const message =
      error.code === 'LIMIT_FILE_SIZE'
        ? 'La imagen es muy pesada (máx. 10 MB).'
        : 'No pudimos procesar la imagen enviada.';
    res.status(400).json({ requestId, status: 'error', message });
    return;
  }

  if (error instanceof AppError) {
    res.status(error.statusCode).json({ requestId, status: 'error', message: error.safeMessage });
    return;
  }

  res.status(400).json({
    requestId,
    status: 'error',
    message: 'No pudimos procesar la solicitud.',
  });
}
