import type { Request, Response } from 'express';
import type { GenerateTryOnUseCase } from '../application/use-cases/GenerateTryOnUseCase.js';
import type { TryOnRequest } from '../domain/try-on/TryOnRequest.js';
import { TemporaryImageStorage } from '../infrastructure/storage/TemporaryImageStorage.js';
import { AppError } from '../shared/errors/AppError.js';
import { createRequestId } from '../shared/utils/createRequestId.js';
import {
  TRY_ON_COOLDOWN_LOCAL,
  TRY_ON_SESSION_LOCAL,
} from '../middleware/tryOnProtection.js';

/**
 * Borde HTTP del caso de uso. Arma el TryOnRequest desde el request de Express,
 * valida la estructura básica y devuelve respuestas claras. Sin lógica de IA.
 */
export class TryOnController {
  private readonly generateTryOn: GenerateTryOnUseCase;
  private readonly temporaryStorage: TemporaryImageStorage;

  constructor(generateTryOn: GenerateTryOnUseCase) {
    this.generateTryOn = generateTryOn;
    this.temporaryStorage = new TemporaryImageStorage();
  }

  // Arrow function para preservar el `this` al usarse como handler de Express.
  handleTryOn = async (req: Request, res: Response): Promise<void> => {
    try {
      const request = this.buildRequest(req, res);

      try {
        this.temporaryStorage.assertValidImage(request.userPhoto);
      } catch {
        throw new AppError('El archivo no contiene una imagen válida.', 415);
      }

      // Solo metadatos NO sensibles; nunca el buffer de la imagen.
      const meta = this.temporaryStorage.describeSafely(request.userPhoto);
      console.log(`[try-on] recibido (mime=${meta.mimeType}, ${meta.sizeBytes} bytes)`);

      // El requestId real lo decide el caso de uso: id de try_on_requests cuando
      // hay persistencia, o un uuid generado en modo mock puro.
      const outcome = await this.generateTryOn.execute(request);

      if (outcome.status === 'error') {
        if (outcome.retryAfterMs) {
          res.locals[TRY_ON_COOLDOWN_LOCAL] = outcome.retryAfterMs;
          res.setHeader('Retry-After', String(Math.ceil(outcome.retryAfterMs / 1_000)));
        }
        res
          .status(502)
          .json({ requestId: outcome.requestId, status: 'error', message: outcome.message });
        return;
      }

      res.status(200).json({
        requestId: outcome.requestId,
        status: 'success',
        resultImageUrl: outcome.resultImageUrl,
        message: outcome.message,
      });
    } catch (error) {
      const requestId = createRequestId();
      const isAppError = error instanceof AppError;
      const statusCode = isAppError ? error.statusCode : 500;
      const message = isAppError
        ? error.safeMessage
        : 'No pudimos generar tu prueba virtual. Intentá de nuevo más tarde.';

      // Log interno mínimo (sin datos sensibles ni stack hacia el cliente).
      console.error(`[try-on] ${requestId} error (${statusCode})`);

      res.status(statusCode).json({ requestId, status: 'error', message });
    }
  };

  private buildRequest(req: Request, res: Response): TryOnRequest {
    const file = req.file;
    if (!file) {
      throw new AppError('Subí una foto para generar tu prueba virtual.', 400);
    }

    const garmentId = typeof req.body.garmentId === 'string' ? req.body.garmentId.trim() : '';
    const optionalPrompt =
      typeof req.body.optionalPrompt === 'string' && req.body.optionalPrompt.trim().length > 0
        ? req.body.optionalPrompt.trim()
        : undefined;
    const sessionId = String(res.locals[TRY_ON_SESSION_LOCAL] ?? '');

    if (!garmentId) {
      throw new AppError('Falta el identificador de la prenda.', 400);
    }
    if (garmentId.length > 100) {
      throw new AppError('El identificador de la prenda no es válido.', 400);
    }
    if (optionalPrompt && optionalPrompt.length > 500) {
      throw new AppError('La indicación adicional es demasiado larga.', 400);
    }
    if (!sessionId) {
      throw new AppError('Falta la sesión de la prueba virtual.', 400);
    }

    return {
      userPhoto: {
        buffer: file.buffer,
        mimeType: file.mimetype,
        sizeBytes: file.size,
      },
      garmentId,
      optionalPrompt,
      sessionId,
    };
  }
}
