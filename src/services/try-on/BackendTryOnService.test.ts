import { afterEach, describe, expect, it, vi } from 'vitest';
import { BackendTryOnService } from './BackendTryOnService';

describe('BackendTryOnService', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('propaga Retry-After como cooldown para la interfaz', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          requestId: 'request-1',
          status: 'error',
          message: 'Esperá antes de reintentar.',
        }),
        {
          status: 502,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': '60',
          },
        },
      ),
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await new BackendTryOnService('http://api.test').generateTryOnResult({
      userPhoto: new File(['image'], 'photo.jpg', { type: 'image/jpeg' }),
      garmentId: 'garment-1',
      garmentImageUrl: 'https://example.com/garment.jpg',
    });

    expect(result).toMatchObject({ status: 'error', retryAfterMs: 60_000 });
  });
});
