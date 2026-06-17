import type { Request, Response } from 'express';
import type { GenerateTryOnUseCase } from '../application/use-cases/GenerateTryOnUseCase.js';
import type { TryOnRequest } from '../domain/try-on/TryOnRequest.js';
import { TemporaryImageStorage } from '../infrastructure/storage/TemporaryImageStorage.js';
import { AppError } from '../shared/errors/AppError.js';
import { createRequestId } from '../shared/utils/createRequestId.js';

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
    const requestId = createRequestId();

    try {
      const request = this.buildRequest(req);

      // Solo metadatos NO sensibles; nunca el buffer de la imagen.
      const meta = this.temporaryStorage.describeSafely(request.userPhoto);
      console.log(
        `[try-on] ${requestId} recibido (mime=${meta.mimeType}, ${meta.sizeBytes} bytes)`,
      );

      const result = await this.generateTryOn.execute(request);

      if (result.status === 'error') {
        res.status(502).json({ requestId, status: 'error', message: result.message });
        return;
      }

      res.status(200).json({
        requestId,
        status: 'success',
        resultImageUrl: result.resultImageUrl,
        message: result.message,
      });
    } catch (error) {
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

  private buildRequest(req: Request): TryOnRequest {
    const file = req.file;
    if (!file) {
      throw new AppError('Subí una foto para generar tu prueba virtual.', 400);
    }

    const garmentId = typeof req.body.garmentId === 'string' ? req.body.garmentId.trim() : '';
    const garmentImageUrl =
      typeof req.body.garmentImageUrl === 'string' ? req.body.garmentImageUrl.trim() : '';
    const optionalPrompt =
      typeof req.body.optionalPrompt === 'string' && req.body.optionalPrompt.trim().length > 0
        ? req.body.optionalPrompt.trim()
        : undefined;

    if (!garmentId) {
      throw new AppError('Falta el identificador de la prenda.', 400);
    }
    if (!garmentImageUrl) {
      throw new AppError('Falta la imagen de la prenda.', 400);
    }

    return {
      userPhoto: {
        buffer: file.buffer,
        mimeType: file.mimetype,
        sizeBytes: file.size,
      },
      garmentId,
      garmentImageUrl,
      optionalPrompt,
    };
  }
}
