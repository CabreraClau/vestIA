import { ApiError } from '@fal-ai/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FalAiImageProvider,
  type FalQueueGateway,
} from './FalAiImageProvider.js';

const MODEL = 'fal-ai/fashn/tryon/v1.6';
const REQUEST_ID = 'fal-request-1';
const SUBMIT_URL = `https://queue.fal.run/${MODEL}`;
const STATUS_URL = `https://queue.fal.run/fal-ai/fashn/requests/${REQUEST_ID}/status?logs=0`;
const RESULT_URL = `https://queue.fal.run/fal-ai/fashn/requests/${REQUEST_ID}`;
const CANCEL_URL = `${RESULT_URL}/cancel`;

function createInput() {
  return {
    userPhoto: {
      buffer: Buffer.from('fake-image'),
      mimeType: 'image/jpeg',
      sizeBytes: 10,
    },
    garmentImageUrl: 'https://example.com/garment.jpg',
    garmentCategory: 'vestido' as const,
  };
}

function queueResponse(requestId = REQUEST_ID) {
  return {
    status: 'IN_QUEUE',
    request_id: requestId,
    queue_position: 0,
    status_url: `https://queue.fal.run/fal-ai/fashn/requests/${requestId}/status`,
    response_url: `https://queue.fal.run/fal-ai/fashn/requests/${requestId}`,
    cancel_url: `https://queue.fal.run/fal-ai/fashn/requests/${requestId}/cancel`,
  };
}

function completedStatus(requestId = REQUEST_ID) {
  return {
    ...queueResponse(requestId),
    status: 'COMPLETED',
    logs: [],
  };
}

function jsonResponse(
  body: unknown,
  status = 200,
  headers?: Record<string, string>,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

describe('FalAiImageProvider', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('usa fal.subscribe y las rutas canónicas con un solo POST', async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(queueResponse()))
      .mockResolvedValueOnce(jsonResponse(completedStatus()))
      .mockResolvedValueOnce(
        jsonResponse(
          { images: [{ url: 'data:image/jpeg;base64,cmVzdWx0' }] },
          200,
          { 'x-fal-request-id': REQUEST_ID },
        ),
      );
    vi.stubGlobal('fetch', fetchMock);
    const provider = new FalAiImageProvider({
      apiKey: 'key-id:key-secret',
      model: MODEL,
      timeoutMs: 60_000,
      pollIntervalMs: 1,
    });

    const result = await provider.generateTryOnImage(createInput());

    expect(result).toMatchObject({
      status: 'success',
      providerRequestId: REQUEST_ID,
      resultImageUrl: 'data:image/jpeg;base64,cmVzdWx0',
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(
      fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST'),
    ).toHaveLength(1);

    const [submitUrl, submitInit] = fetchMock.mock.calls[0];
    expect(submitUrl).toBe(SUBMIT_URL);
    expect(submitInit?.method).toBe('POST');
    expect(submitInit?.headers).toMatchObject({
      Authorization: 'Key key-id:key-secret',
      'x-fal-no-retry': '1',
      'x-fal-store-io': '0',
      'x-fal-request-timeout': '60',
      'x-fal-object-lifecycle-preference': JSON.stringify({
        expiration_duration_seconds: 3_600,
      }),
    });
    expect(JSON.parse(String(submitInit?.body))).toMatchObject({
      model_image: 'data:image/jpeg;base64,ZmFrZS1pbWFnZQ==',
      garment_image: 'https://example.com/garment.jpg',
      category: 'one-pieces',
      mode: 'balanced',
      sync_mode: true,
    });
    expect(fetchMock.mock.calls[1]?.[0]).toBe(STATUS_URL);
    expect(fetchMock.mock.calls[2]?.[0]).toBe(RESULT_URL);
  });

  it('bloquea el retry interno del SDK antes de un segundo POST de red', async () => {
    vi.useFakeTimers();
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(jsonResponse({ message: 'temporary failure' }, 503));
    vi.stubGlobal('fetch', fetchMock);
    const provider = new FalAiImageProvider({
      apiKey: 'key-id:key-secret',
      model: MODEL,
      timeoutMs: 60_000,
      pollIntervalMs: 1,
    });

    const resultPromise = provider.generateTryOnImage(createInput());
    await vi.runAllTimersAsync();
    const result = await resultPromise;

    expect(result).toMatchObject({ status: 'error', retryAfterMs: 60_000 });
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(warning).toHaveBeenCalledWith(
      expect.stringContaining('fal-submit-retry-blocked'),
    );
  });

  it('registra un 403 útil y redacta fotos, URLs firmadas y credenciales', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const gateway: FalQueueGateway = {
      subscribe: vi.fn().mockRejectedValue(
        new ApiError({
          message: 'Forbidden',
          status: 403,
          requestId: 'safe-debug-id',
          body: {
            error: {
              type: 'authorization_error',
              message:
                'Model access denied data:image/jpeg;base64,contenido-sensible https://storage.test/photo.jpg?token=secreto Key clave-muy-secreta',
            },
          },
        }),
      ),
      cancel: vi.fn(),
    };
    const provider = new FalAiImageProvider({
      apiKey: 'test-only',
      model: MODEL,
      timeoutMs: 60_000,
      pollIntervalMs: 1,
      gateway,
    });

    const result = await provider.generateTryOnImage(createInput());

    expect(result).toMatchObject({ status: 'error', retryAfterMs: 60_000 });
    const log = warning.mock.calls.flat().join(' ');
    expect(log).toContain('fal-http-403:authorization_error:Model access denied');
    expect(log).toContain('[redacted-data-uri]');
    expect(log).toContain('[redacted-url]');
    expect(log).toContain('[redacted-credential]');
    expect(log).not.toContain('contenido-sensible');
    expect(log).not.toContain('token=secreto');
    expect(log).not.toContain('clave-muy-secreta');
    expect(gateway.cancel).not.toHaveBeenCalled();
  });

  it('redacta también rechazos inesperados que no son objetos Error', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const gateway: FalQueueGateway = {
      subscribe: vi
        .fn()
        .mockRejectedValue(
          'falló https://storage.test/private.jpg?token=secreto Bearer token-super-secreto',
        ),
      cancel: vi.fn(),
    };
    const provider = new FalAiImageProvider({
      apiKey: 'test-only',
      model: MODEL,
      timeoutMs: 60_000,
      pollIntervalMs: 1,
      gateway,
    });

    await provider.generateTryOnImage(createInput());

    const log = warning.mock.calls.flat().join(' ');
    expect(log).toContain('[redacted-url]');
    expect(log).toContain('[redacted-credential]');
    expect(log).not.toContain('token=secreto');
    expect(log).not.toContain('token-super-secreto');
  });

  it('mapea la entrada y devuelve el resultado inline sin red', async () => {
    const gateway: FalQueueGateway = {
      subscribe: vi.fn().mockImplementation(async (_input, options) => {
        options.onEnqueue(REQUEST_ID);
        return {
          requestId: REQUEST_ID,
          data: { images: [{ url: 'data:image/jpeg;base64,cmVzdWx0' }] },
        };
      }),
      cancel: vi.fn(),
    };
    const provider = new FalAiImageProvider({
      apiKey: 'test-only',
      model: MODEL,
      timeoutMs: 60_000,
      pollIntervalMs: 750,
      gateway,
    });

    const result = await provider.generateTryOnImage(createInput());

    expect(result).toMatchObject({
      status: 'success',
      providerRequestId: REQUEST_ID,
      resultImageUrl: 'data:image/jpeg;base64,cmVzdWx0',
    });
    expect(gateway.subscribe).toHaveBeenCalledWith(
      expect.objectContaining({
        category: 'one-pieces',
        mode: 'balanced',
        sync_mode: true,
        model_image: 'data:image/jpeg;base64,ZmFrZS1pbWFnZQ==',
      }),
      expect.objectContaining({
        startTimeoutSeconds: 60,
        timeoutMs: 60_000,
        pollIntervalMs: 750,
        signal: expect.any(AbortSignal),
        onEnqueue: expect.any(Function),
      }),
    );
    expect(gateway.cancel).not.toHaveBeenCalled();
  });

  it('usa la ruta canónica de cancelación si falla después de encolar', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(queueResponse()))
      .mockResolvedValueOnce(
        jsonResponse(
          {
            error: { type: 'authorization_error', message: 'Status denied' },
          },
          403,
        ),
      )
      .mockResolvedValueOnce(new Response(null, { status: 202 }));
    vi.stubGlobal('fetch', fetchMock);
    const provider = new FalAiImageProvider({
      apiKey: 'key-id:key-secret',
      model: MODEL,
      timeoutMs: 60_000,
      pollIntervalMs: 1,
    });

    const result = await provider.generateTryOnImage(createInput());

    expect(result).toMatchObject({
      status: 'error',
      providerRequestId: REQUEST_ID,
      retryAfterMs: 60_000,
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(fetchMock.mock.calls[2]?.[0]).toBe(CANCEL_URL);
    expect(fetchMock.mock.calls[2]?.[1]).toMatchObject({ method: 'PUT' });
    expect(warning.mock.calls.flat().join(' ')).toContain(
      'fal-http-403:authorization_error:Status denied',
    );
  });

  it('aplica el deadline también al GET final que el SDK deja sin signal', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let resultSignal: AbortSignal | null | undefined;
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(queueResponse()))
      .mockResolvedValueOnce(jsonResponse(completedStatus()))
      .mockImplementationOnce((_input, init) => {
        resultSignal = init?.signal;
        return new Promise<Response>((_resolve, reject) => {
          if (resultSignal?.aborted) {
            reject(resultSignal.reason);
            return;
          }
          resultSignal?.addEventListener(
            'abort',
            () => reject(resultSignal?.reason),
            { once: true },
          );
        });
      })
      .mockResolvedValueOnce(new Response(null, { status: 202 }));
    vi.stubGlobal('fetch', fetchMock);
    const provider = new FalAiImageProvider({
      apiKey: 'key-id:key-secret',
      model: MODEL,
      timeoutMs: 30,
      pollIntervalMs: 1,
    });

    const result = await provider.generateTryOnImage(createInput());

    expect(result).toMatchObject({
      status: 'error',
      providerRequestId: REQUEST_ID,
      retryAfterMs: 60_000,
    });
    expect(result.message).toContain('demoró demasiado');
    expect(resultSignal).toBeInstanceOf(AbortSignal);
    expect(resultSignal?.aborted).toBe(true);
    expect(fetchMock.mock.calls[3]?.[0]).toBe(CANCEL_URL);
    expect(warning.mock.calls.flat().join(' ')).not.toContain('key-id:key-secret');
  });

  it('corta estrictamente el timeout y cancela si ya fue encolado', async () => {
    vi.useFakeTimers();
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const gateway: FalQueueGateway = {
      subscribe: vi.fn().mockImplementation((_input, options) => {
        options.onEnqueue('fal-request-timeout');
        return new Promise(() => undefined);
      }),
      cancel: vi.fn().mockResolvedValue(undefined),
    };
    const provider = new FalAiImageProvider({
      apiKey: 'test-only',
      model: MODEL,
      timeoutMs: 1_000,
      pollIntervalMs: 250,
      gateway,
    });

    const resultPromise = provider.generateTryOnImage(createInput());
    await vi.advanceTimersByTimeAsync(1_000);
    const result = await resultPromise;

    expect(result).toMatchObject({
      status: 'error',
      providerRequestId: 'fal-request-timeout',
      retryAfterMs: 60_000,
    });
    expect(result.message).toContain('demoró demasiado');
    expect(gateway.cancel).toHaveBeenCalledOnce();
    expect(warning).toHaveBeenCalledWith(
      expect.stringContaining('fal-client-deadline-1000ms'),
    );
  });
});
