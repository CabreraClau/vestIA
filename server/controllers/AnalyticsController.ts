import type { Request, Response } from 'express';
import type { TrackAnalyticsEventUseCase } from '../application/use-cases/TrackAnalyticsEventUseCase.js';
import { AppError } from '../shared/errors/AppError.js';

/**
 * Borde HTTP para registrar eventos del funnel.
 *
 * Reglas:
 * - Si Supabase no está configurado (useCase null): no-op success.
 * - Si la analítica falla al insertar: no-op success + warning seguro.
 * - La analítica NUNCA debe romper el flujo del usuario.
 * - Los errores de validación de entrada SÍ devuelven un error seguro (400).
 */
export class AnalyticsController {
  constructor(private readonly trackEvent: TrackAnalyticsEventUseCase | null) {}

  handleTrack = async (req: Request, res: Response): Promise<void> => {
    // Supabase no configurado: no-op.
    if (!this.trackEvent) {
      res.status(200).json({ status: 'success' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;

    try {
      await this.trackEvent.execute({
        storeId: asOptionalString(body.storeId),
        garmentId: asOptionalString(body.garmentId),
        tryOnRequestId: asOptionalString(body.tryOnRequestId),
        sessionId: typeof body.sessionId === 'string' ? body.sessionId : '',
        eventType: typeof body.eventType === 'string' ? body.eventType : '',
        metadata: body.metadata,
      });

      res.status(200).json({ status: 'success' });
    } catch (error) {
      // Error de validación del cliente: respuesta segura.
      if (error instanceof AppError) {
        res.status(error.statusCode).json({ status: 'error', message: error.safeMessage });
        return;
      }

      // Fallo de la analítica (ej: Supabase caído): no-op success + warning.
      const detail = error instanceof Error ? error.message : 'desconocido';
      console.warn(`[analytics] evento no registrado (${detail})`);
      res.status(200).json({ status: 'success' });
    }
  };
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0 ? value.trim() : undefined;
}
