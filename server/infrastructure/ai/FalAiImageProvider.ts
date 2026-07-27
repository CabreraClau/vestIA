import { ApiError, createFalClient, type FalClient } from '@fal-ai/client';
import type { GarmentCategory } from '../../domain/garment/Garment.js';
import type { TryOnResult } from '../../domain/try-on/TryOnResult.js';
import type { AiImageProvider, AiTryOnInput } from './AiImageProvider.js';

type FalGarmentCategory = 'tops' | 'bottoms' | 'one-pieces';

interface FalTryOnPayload {
  model_image: string;
  garment_image: string;
  category: FalGarmentCategory;
  mode: 'balanced';
  garment_photo_type: 'auto';
  moderation_level: 'permissive';
  num_samples: 1;
  output_format: 'jpeg';
  segmentation_free: true;
  sync_mode: true;
}

interface FalTryOnOutput {
  images?: Array<{ url?: unknown }>;
}

export interface FalSubscriptionOptions {
  readonly startTimeoutSeconds: number;
  readonly timeoutMs: number;
  readonly pollIntervalMs: number;
  readonly signal: AbortSignal;
  readonly onEnqueue: (requestId: string) => void;
}

export interface FalSubscriptionResult {
  readonly requestId: string;
  readonly data: FalTryOnOutput;
}

/** Puerto pequeño para probar el provider sin hacer llamadas reales. */
export interface FalQueueGateway {
  subscribe(
    input: FalTryOnPayload,
    options: FalSubscriptionOptions,
  ): Promise<FalSubscriptionResult>;
  cancel(requestId: string, signal: AbortSignal): Promise<void>;
}

interface FalAiImageProviderOptions {
  apiKey: string;
  model: string;
  timeoutMs: number;
  pollIntervalMs: number;
  retryCooldownMs?: number;
  gateway?: FalQueueGateway;
}

const CATEGORY_MAP: Record<GarmentCategory, FalGarmentCategory> = {
  remera: 'tops',
  buzo: 'tops',
  campera: 'tops',
  vestido: 'one-pieces',
  pantalon: 'bottoms',
};

const DATA_IMAGE_PATTERN = /^data:image\/(?:jpeg|png|webp);base64,/i;

/** Integración real con FASHN v1.6 mediante el SDK oficial de fal.ai. */
export class FalAiImageProvider implements AiImageProvider {
  readonly name = 'fal' as const;
  readonly model: string;

  private readonly timeoutMs: number;
  private readonly pollIntervalMs: number;
  private readonly retryCooldownMs: number;
  private readonly gateway: FalQueueGateway;

  constructor(options: FalAiImageProviderOptions) {
    this.model = options.model;
    this.timeoutMs = options.timeoutMs;
    this.pollIntervalMs = options.pollIntervalMs;
    this.retryCooldownMs = options.retryCooldownMs ?? 60_000;
    this.gateway =
      options.gateway ?? new FalSdkQueueGateway(options.apiKey, options.model);
  }

  async generateTryOnImage(input: AiTryOnInput): Promise<TryOnResult> {
    const payload: FalTryOnPayload = {
      model_image: toDataUri(input.userPhoto),
      garment_image: input.garmentImageUrl,
      category: CATEGORY_MAP[input.garmentCategory],
      mode: 'balanced',
      garment_photo_type: 'auto',
      moderation_level: 'permissive',
      num_samples: 1,
      output_format: 'jpeg',
      segmentation_free: true,
      // FASHN devuelve el resultado inline y no lo deja en el historial.
      sync_mode: true,
    };

    let providerRequestId: string | undefined;
    try {
      const signal = AbortSignal.timeout(this.timeoutMs);
      const subscription = this.gateway.subscribe(payload, {
        startTimeoutSeconds: Math.max(2, Math.ceil(this.timeoutMs / 1_000)),
        timeoutMs: this.timeoutMs,
        pollIntervalMs: this.pollIntervalMs,
        signal,
        onEnqueue: (requestId) => {
          if (!isSafeFalRequestId(requestId)) {
            throw new Error('fal-submit-response-invalid-request-id');
          }
          providerRequestId = requestId;
        },
      });
      const result = await withStrictTimeout(subscription, this.timeoutMs);

      if (result.requestId) {
        if (!isSafeFalRequestId(result.requestId)) {
          throw new Error('fal-result-response-invalid-request-id');
        }
        if (providerRequestId && result.requestId !== providerRequestId) {
          throw new Error('fal-result-response-mismatched-request-id');
        }
        providerRequestId = result.requestId;
      }
      if (!providerRequestId) {
        throw new Error('fal-result-response-without-request-id');
      }

      const imageUrl = result.data.images?.[0]?.url;
      if (typeof imageUrl !== 'string' || !DATA_IMAGE_PATTERN.test(imageUrl)) {
        logSafeFalWarning(
          `FASHN devolvió un resultado no inline ${providerRequestId}`,
          new Error('fal-result-image-invalid'),
        );
        return providerError(
          'La IA devolvió un resultado inválido. Probá nuevamente.',
          providerRequestId,
        );
      }

      return {
        status: 'success',
        resultImageUrl: imageUrl,
        providerRequestId,
        message: 'Prueba virtual generada con IA. El resultado es orientativo.',
      };
    } catch (error) {
      if (!providerRequestId) {
        logSafeFalWarning('no se pudo enviar la generación', error);
        return providerError(
          'No pudimos confirmar el inicio de la prueba. Esperá antes de reintentar.',
          undefined,
          this.retryCooldownMs,
        );
      }

      logSafeFalWarning(`falló la generación ${providerRequestId}`, error);
      await this.cancelSafely(providerRequestId);
      if (isFalDeadlineError(error)) {
        return providerError(
          'La generación demoró demasiado y solicitamos cancelarla. Esperá antes de reintentar.',
          providerRequestId,
          this.retryCooldownMs,
        );
      }
      return providerError(
        'No pudimos completar la prueba virtual. Intentá de nuevo más tarde.',
        providerRequestId,
        this.retryCooldownMs,
      );
    }
  }

  private async cancelSafely(requestId: string): Promise<void> {
    try {
      const cancellation = this.gateway.cancel(
        requestId,
        AbortSignal.timeout(5_000),
      );
      await withStrictTimeout(cancellation, 5_000);
    } catch (error) {
      // Puede llegar después de que fal ya completó el trabajo.
      logSafeFalWarning(
        `no se pudo confirmar la cancelación ${requestId}`,
        error,
      );
    }
  }
}

/**
 * Adaptador del SDK oficial. `subscribe` se ocupa de submit/status/result y el
 * provider añade un deadline exterior porque la v1.10.1 no lo aplica al GET final.
 */
class FalSdkQueueGateway implements FalQueueGateway {
  private readonly cancelClient: FalClient;
  private readonly baseFetch: typeof fetch;

  constructor(
    private readonly apiKey: string,
    private readonly model: string,
  ) {
    const runtimeFetch = globalThis.fetch;
    this.baseFetch = (input, init) => runtimeFetch(input, init);
    this.cancelClient = createFalClient({
      credentials: apiKey,
      fetch: this.baseFetch,
    });
  }

  async subscribe(
    input: FalTryOnPayload,
    options: FalSubscriptionOptions,
  ): Promise<FalSubscriptionResult> {
    // @fal-ai/client reintenta algunos POST. Este cliente vive una sola
    // suscripción y el guard impide un segundo envío de red facturable.
    const subscribeClient = createFalClient({
      credentials: this.apiKey,
      fetch: singleSubmitFetch(this.baseFetch, options.signal),
    });
    const result = await subscribeClient.subscribe(this.model, {
      input,
      logs: false,
      mode: 'polling',
      pollInterval: options.pollIntervalMs,
      timeout: options.timeoutMs,
      startTimeout: options.startTimeoutSeconds,
      abortSignal: options.signal,
      onEnqueue: options.onEnqueue,
      storageSettings: { expiresIn: '1h' },
      headers: {
        'X-Fal-No-Retry': '1',
        'X-Fal-Store-IO': '0',
      },
    });
    return {
      requestId: result.requestId,
      data: result.data as FalTryOnOutput,
    };
  }

  async cancel(requestId: string, signal: AbortSignal): Promise<void> {
    await this.cancelClient.queue.cancel(this.model, {
      requestId,
      abortSignal: signal,
    });
  }
}

class FalSubmitRetryBlockedError extends Error {
  constructor() {
    super('fal-submit-retry-blocked');
    this.name = 'FalSubmitRetryBlockedError';
  }
}

class FalDeadlineError extends Error {
  constructor(timeoutMs: number) {
    super(`fal-client-deadline-${timeoutMs}ms`);
    this.name = 'FalDeadlineError';
  }
}

function toDataUri(photo: AiTryOnInput['userPhoto']): string {
  return `data:${photo.mimeType};base64,${photo.buffer.toString('base64')}`;
}

function providerError(
  message: string,
  providerRequestId?: string,
  retryAfterMs?: number,
): TryOnResult {
  return { status: 'error', message, providerRequestId, retryAfterMs };
}

async function withStrictTimeout<T>(
  operation: Promise<T>,
  timeoutMs: number,
): Promise<T> {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timeoutId = setTimeout(() => reject(new FalDeadlineError(timeoutMs)), timeoutMs);
  });

  try {
    return await Promise.race([operation, timeout]);
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

function singleSubmitFetch(
  baseFetch: typeof fetch,
  subscriptionSignal: AbortSignal,
): typeof fetch {
  let submitted = false;

  return async (input, init) => {
    if (getFetchMethod(input, init) === 'POST') {
      if (submitted) {
        throw new FalSubmitRetryBlockedError();
      }
      submitted = true;
    }
    return baseFetch(input, {
      ...init,
      // subscribe() 1.10.1 omite abortSignal en el GET final del resultado.
      // Aplicarlo acá hace que el deadline cubra también esa conexión.
      signal: combineAbortSignals(init?.signal, subscriptionSignal),
    });
  };
}

function combineAbortSignals(
  requestSignal: AbortSignal | null | undefined,
  subscriptionSignal: AbortSignal,
): AbortSignal {
  if (!requestSignal || requestSignal === subscriptionSignal) {
    return subscriptionSignal;
  }
  return AbortSignal.any([requestSignal, subscriptionSignal]);
}

function getFetchMethod(
  input: Parameters<typeof fetch>[0],
  init?: Parameters<typeof fetch>[1],
): string {
  if (init?.method) {
    return init.method.toUpperCase();
  }
  return input instanceof Request ? input.method.toUpperCase() : 'GET';
}

function isSafeFalRequestId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 200 &&
    /^[a-zA-Z0-9_-]+$/.test(value)
  );
}

function parseSafeFalError(value: unknown): {
  errorType?: string;
  detail?: string;
} {
  if (!value || typeof value !== 'object') {
    return {};
  }

  const record = value as Record<string, unknown>;
  let errorType =
    asSafeFalErrorText(record.error_type) ?? asSafeFalErrorText(record.type);
  let detail = asSafeFalErrorText(record.detail) ?? asSafeFalErrorText(record.message);

  if (Array.isArray(record.detail)) {
    const first = record.detail[0];
    if (first && typeof first === 'object') {
      const firstError = first as Record<string, unknown>;
      errorType = errorType ?? asSafeFalErrorText(firstError.type);
      detail = asSafeFalErrorText(firstError.msg);
    }
  }

  if (record.error && typeof record.error === 'object') {
    const nested = record.error as Record<string, unknown>;
    errorType = errorType ?? asSafeFalErrorText(nested.type);
    detail = detail ?? asSafeFalErrorText(nested.message);
  }

  return { errorType, detail };
}

function asSafeFalErrorText(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const normalized = value
    .slice(0, 2_048)
    .replace(/\s+/g, ' ')
    .trim();
  if (!normalized) {
    return undefined;
  }

  return normalized
    .replace(/data:[^\s,;]+;base64,[a-zA-Z0-9+/=_-]+/gi, '[redacted-data-uri]')
    .replace(/https?:\/\/[^\s"'<>]+/gi, '[redacted-url]')
    .replace(/\b(?:Key|Bearer)\s+[^\s,;]+/gi, '[redacted-credential]')
    .replace(/[a-zA-Z0-9_-]{8,}:[a-zA-Z0-9_-]{16,}/g, '[redacted-secret]')
    .slice(0, 160);
}

function isFalDeadlineError(error: unknown): boolean {
  if (error instanceof FalDeadlineError) {
    return true;
  }
  if (!error || typeof error !== 'object' || !('name' in error)) {
    return false;
  }
  return error.name === 'TimeoutError' || error.name === 'AbortError';
}

function logSafeFalWarning(context: string, error: unknown): void {
  const detail = describeSafeFalError(error);
  console.warn(`[fal] ${context} (${detail.slice(0, 200)})`);
}

function describeSafeFalError(error: unknown): string {
  if (error instanceof ApiError) {
    const safeError = parseSafeFalError(error.body);
    return [
      `fal-http-${error.status}`,
      safeError.errorType,
      safeError.detail,
      isSafeFalRequestId(error.requestId) && `request-${error.requestId}`,
    ]
      .filter(Boolean)
      .join(':');
  }
  const unsafeDetail = error instanceof Error ? error.message : String(error);
  return asSafeFalErrorText(unsafeDetail) ?? (error instanceof Error ? error.name : 'unknown-error');
}
