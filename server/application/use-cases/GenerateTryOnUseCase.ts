import type { AiImageProvider } from '../../infrastructure/ai/AiImageProvider.js';
import type { TryOnRequest } from '../../domain/try-on/TryOnRequest.js';
import type { GarmentRepository } from '../../infrastructure/database/repositories/GarmentRepository.js';
import type { TryOnRequestRepository } from '../../infrastructure/database/repositories/TryOnRequestRepository.js';
import type { AnalyticsEventRepository } from '../../infrastructure/database/repositories/AnalyticsEventRepository.js';
import type { AnalyticsEventType } from '../../domain/analytics/AnalyticsEvent.js';
import { createRequestId } from '../../shared/utils/createRequestId.js';

/**
 * Dependencias de persistencia. Se inyectan SOLO cuando Supabase está
 * configurado; si es `null`, el caso de uso funciona como mock puro.
 */
export interface TryOnPersistence {
  garmentRepository: GarmentRepository;
  tryOnRequestRepository: TryOnRequestRepository;
  analyticsEventRepository: AnalyticsEventRepository;
}

/** Salida del caso de uso. `requestId` es el id real de try_on_requests cuando se persiste. */
export interface GenerateTryOnOutcome {
  requestId: string;
  status: 'success' | 'error';
  resultImageUrl?: string;
  message: string;
}

/**
 * Caso de uso: generar una prueba virtual.
 *
 * - Sin persistencia (Supabase no configurado): ejecuta el provider mock y
 *   devuelve un requestId generado, sin tocar la base.
 * - Con persistencia: registra try_on_requests (processing -> succeeded/failed)
 *   y eventos de analítica. Si Supabase falla en cualquier punto, hace fallback
 *   al flujo mock SIN persistencia, devolviendo una respuesta segura y logueando
 *   un warning (sin exponer detalles internos al cliente).
 */
export class GenerateTryOnUseCase {
  private readonly aiImageProvider: AiImageProvider;
  private readonly persistence: TryOnPersistence | null;

  constructor(aiImageProvider: AiImageProvider, persistence: TryOnPersistence | null = null) {
    this.aiImageProvider = aiImageProvider;
    this.persistence = persistence;
  }

  async execute(request: TryOnRequest): Promise<GenerateTryOnOutcome> {
    if (!this.persistence) {
      return this.runMockOnly(request);
    }

    try {
      return await this.runWithPersistence(request, this.persistence);
    } catch (error) {
      // Supabase falló (lookup o creación del registro): fallback a mock puro.
      logSafeWarning('fallback a mock por error de persistencia', error);
      return this.runMockOnly(request);
    }
  }

  /** Flujo mock sin tocar Supabase. */
  private async runMockOnly(request: TryOnRequest): Promise<GenerateTryOnOutcome> {
    const result = await this.aiImageProvider.generateTryOnImage(request);
    return {
      requestId: createRequestId(),
      status: result.status === 'success' ? 'success' : 'error',
      resultImageUrl: result.resultImageUrl,
      message: result.message,
    };
  }

  /** Flujo completo con persistencia en Supabase. */
  private async runWithPersistence(
    request: TryOnRequest,
    persistence: TryOnPersistence,
  ): Promise<GenerateTryOnOutcome> {
    const garment = await persistence.garmentRepository.findById(request.garmentId);
    if (!garment) {
      // No podemos resolver la tienda/prenda: degradamos a mock sin persistencia.
      throw new Error('garment-not-found');
    }

    const requestId = await persistence.tryOnRequestRepository.create({
      storeId: garment.storeId,
      garmentId: garment.id,
      status: 'processing',
      provider: 'mock',
      providerModel: 'mock',
      sessionId: request.sessionId,
      photoMime: request.userPhoto.mimeType,
      photoSizeBytes: request.userPhoto.sizeBytes,
    });

    const result = await this.aiImageProvider.generateTryOnImage(request);

    if (result.status === 'success') {
      // El mock no genera archivo real -> result_image_path queda null.
      await this.safeComplete(persistence, requestId, 'succeeded', { resultImagePath: null });
      await this.safeTrack(persistence, 'generation_succeeded', request, garment.storeId, requestId);

      return {
        requestId,
        status: 'success',
        resultImageUrl: result.resultImageUrl,
        message: result.message,
      };
    }

    await this.safeComplete(persistence, requestId, 'failed', {
      errorMessage: 'No pudimos generar la prueba virtual.',
    });
    await this.safeTrack(persistence, 'generation_failed', request, garment.storeId, requestId);

    return { requestId, status: 'error', message: result.message };
  }

  /** Actualiza el estado final sin romper la respuesta si Supabase falla. */
  private async safeComplete(
    persistence: TryOnPersistence,
    requestId: string,
    outcome: 'succeeded' | 'failed',
    payload: { resultImagePath?: string | null; errorMessage?: string | null },
  ): Promise<void> {
    try {
      if (outcome === 'succeeded') {
        await persistence.tryOnRequestRepository.markSucceeded(requestId, payload);
      } else {
        await persistence.tryOnRequestRepository.markFailed(requestId, payload);
      }
    } catch (error) {
      logSafeWarning(`no se pudo actualizar try_on_request a ${outcome}`, error);
    }
  }

  /** Inserta un evento de analítica sin romper la respuesta si Supabase falla. */
  private async safeTrack(
    persistence: TryOnPersistence,
    eventType: AnalyticsEventType,
    request: TryOnRequest,
    storeId: string,
    requestId: string,
  ): Promise<void> {
    // session_id es NOT NULL en la tabla: si no hay sessionId, no registramos.
    if (!request.sessionId) {
      return;
    }
    try {
      await persistence.analyticsEventRepository.insert({
        storeId,
        garmentId: request.garmentId,
        tryOnRequestId: requestId,
        sessionId: request.sessionId,
        eventType,
      });
    } catch (error) {
      logSafeWarning(`no se pudo registrar el evento ${eventType}`, error);
    }
  }
}

/**
 * Log de warning seguro: solo un mensaje corto y, a lo sumo, el message del
 * error. Nunca imágenes, buffers ni datos sensibles.
 */
function logSafeWarning(context: string, error: unknown): void {
  const detail = error instanceof Error ? error.message : 'desconocido';
  console.warn(`[try-on] ${context} (${detail})`);
}
