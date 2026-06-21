import type { Request, Response } from 'express';
import type { GetStoreGarmentsUseCase } from '../application/use-cases/GetStoreGarmentsUseCase.js';
import { AppError } from '../shared/errors/AppError.js';
import { createRequestId } from '../shared/utils/createRequestId.js';

/**
 * Borde HTTP para el catálogo de prendas de una tienda.
 * Si Supabase no está configurado (useCase null), responde 503 seguro.
 */
export class GarmentController {
  constructor(private readonly getStoreGarments: GetStoreGarmentsUseCase | null) {}

  handleListByStore = async (req: Request, res: Response): Promise<void> => {
    if (!this.getStoreGarments) {
      res
        .status(503)
        .json({ status: 'error', message: 'El catálogo no está disponible en este momento.' });
      return;
    }

    const storeSlug = typeof req.params.storeSlug === 'string' ? req.params.storeSlug.trim() : '';

    try {
      if (!storeSlug) {
        throw new AppError('Falta el slug de la tienda.', 400);
      }

      const garments = await this.getStoreGarments.execute(storeSlug);
      res.status(200).json({ status: 'success', garments });
    } catch (error) {
      const requestId = createRequestId();
      const isAppError = error instanceof AppError;
      const statusCode = isAppError ? error.statusCode : 500;
      const message = isAppError
        ? error.safeMessage
        : 'No pudimos obtener el catálogo. Intentá de nuevo más tarde.';

      console.error(`[garments] ${requestId} error (${statusCode})`);
      res.status(statusCode).json({ status: 'error', message });
    }
  };
}
