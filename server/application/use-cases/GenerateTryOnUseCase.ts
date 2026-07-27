import type { TryOnGarmentCatalog } from '../ports/TryOnGarmentCatalog.js';
import type { AnalyticsEventType } from '../../domain/analytics/AnalyticsEvent.js';
import type { TryOnRequest } from '../../domain/try-on/TryOnRequest.js';
import type { AiImageProvider } from '../../infrastructure/ai/AiImageProvider.js';
import type { AnalyticsEventRepository } from '../../infrastructure/database/repositories/AnalyticsEventRepository.js';
import type { TryOnRequestRepository } from '../../infrastructure/database/repositories/TryOnRequestRepository.js';
import { AppError } from '../../shared/errors/AppError.js';
import { createRequestId } from '../../shared/utils/createRequestId.js';

export interface TryOnPersistence {
  tryOnRequestRepository: TryOnRequestRepository;
  analyticsEventRepository: AnalyticsEventRepository;
}

export interface GenerateTryOnOutcome {
  requestId: string;
  status: 'success' | 'error';
  resultImageUrl?: string;
  retryAfterMs?: number;
  message: string;
}

/**
 * Resuelve una prenda confiable, registra trazabilidad cuando corresponde y
 * llama exactamente una vez al proveedor seleccionado.
 */
export class GenerateTryOnUseCase {
  constructor(
    private readonly aiImageProvider: AiImageProvider,
    private readonly garmentCatalog: TryOnGarmentCatalog,
    private readonly persistence: TryOnPersistence | null = null,
  ) {}

  async execute(request: TryOnRequest): Promise<GenerateTryOnOutcome> {
    const garment = await this.garmentCatalog.findActiveById(request.garmentId);
    if (!garment) {
      throw new AppError('La prenda seleccionada no está disponible.', 404);
    }

    let requestId = createRequestId();
    let wasPersisted = false;

    if (this.persistence && garment.storeId) {
      try {
        requestId = await this.persistence.tryOnRequestRepository.create({
          storeId: garment.storeId,
          garmentId: garment.id,
          status: 'processing',
          provider: this.aiImageProvider.name,
          providerModel: this.aiImageProvider.model,
          sessionId: request.sessionId,
          photoMime: request.userPhoto.mimeType,
          photoSizeBytes: request.userPhoto.sizeBytes,
        });
        wasPersisted = true;
      } catch (error) {
        // La persistencia no debe causar una segunda llamada al proveedor.
        logSafeWarning('no se pudo crear try_on_request; continúa sin persistencia', error);
      }
    }

    let result;
    try {
      result = await this.aiImageProvider.generateTryOnImage({
        userPhoto: request.userPhoto,
        garmentImageUrl: garment.imageUrl,
        garmentCategory: garment.category,
        optionalPrompt: request.optionalPrompt,
      });
    } catch (error) {
      logSafeWarning('el proveedor lanzó un error inesperado', error);
      if (wasPersisted && this.persistence) {
        await this.safeComplete(this.persistence, requestId, 'failed', {
          errorMessage: 'No pudimos generar la prueba virtual.',
        });
      }
      return {
        requestId,
        status: 'error',
        message: 'No pudimos generar la prueba virtual. Intentá de nuevo más tarde.',
      };
    }

    if (result.status === 'success') {
      if (wasPersisted && this.persistence && garment.storeId) {
        await this.safeComplete(this.persistence, requestId, 'succeeded', {
          resultImagePath: null,
          providerRequestId: result.providerRequestId,
        });
        await this.safeTrack(
          this.persistence,
          'generation_succeeded',
          request,
          garment.storeId,
          requestId,
        );
      }

      return {
        requestId,
        status: 'success',
        resultImageUrl: result.resultImageUrl,
        message: result.message,
      };
    }

    if (wasPersisted && this.persistence && garment.storeId) {
      await this.safeComplete(this.persistence, requestId, 'failed', {
        errorMessage: result.message,
        providerRequestId: result.providerRequestId,
      });
      await this.safeTrack(
        this.persistence,
        'generation_failed',
        request,
        garment.storeId,
        requestId,
      );
    }

    return {
      requestId,
      status: 'error',
      message: result.message,
      retryAfterMs: result.retryAfterMs,
    };
  }

  private async safeComplete(
    persistence: TryOnPersistence,
    requestId: string,
    outcome: 'succeeded' | 'failed',
    payload: {
      resultImagePath?: string | null;
      providerRequestId?: string | null;
      errorMessage?: string | null;
    },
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

  private async safeTrack(
    persistence: TryOnPersistence,
    eventType: AnalyticsEventType,
    request: TryOnRequest,
    storeId: string,
    requestId: string,
  ): Promise<void> {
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

function logSafeWarning(context: string, error: unknown): void {
  const detail = error instanceof Error ? error.message : 'desconocido';
  console.warn(`[try-on] ${context} (${detail.slice(0, 200)})`);
}
