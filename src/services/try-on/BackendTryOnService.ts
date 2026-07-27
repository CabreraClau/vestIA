import type { TryOnRequest } from '@/domain/try-on/TryOnRequest';
import type { TryOnResult } from '@/domain/try-on/TryOnResult';
import { getAnonymousSessionId } from '@/shared/session/anonymousSession';
import type { TryOnService } from './TryOnService';

const DEFAULT_API_URL = 'http://localhost:3001';

interface BackendResponse {
  requestId: string;
  status: 'success' | 'error';
  resultImageUrl?: string;
  message: string;
}

/**
 * Implementación de TryOnService que delega en el backend (POST /api/try-on).
 *
 * Envía la foto y los datos como multipart/form-data y adapta la respuesta del
 * backend al contrato TryOnResult del frontend. Si el backend no está levantado
 * o falla, devuelve un TryOnResult de error (no lanza), para no romper la UI.
 */
export class BackendTryOnService implements TryOnService {
  private readonly apiUrl: string;

  constructor(apiUrl: string = DEFAULT_API_URL) {
    this.apiUrl = apiUrl;
  }

  async generateTryOnResult(request: TryOnRequest): Promise<TryOnResult> {
    const formData = new FormData();
    formData.append('userPhoto', request.userPhoto);
    formData.append('garmentId', request.garmentId);
    if (request.optionalPrompt) {
      formData.append('optionalPrompt', request.optionalPrompt);
    }

    try {
      const response = await fetch(`${this.apiUrl}/api/try-on`, {
        method: 'POST',
        headers: {
          'X-Session-Id': getAnonymousSessionId(),
        },
        body: formData,
      });

      const data = (await response.json()) as BackendResponse;

      if (data.status !== 'success' && data.status !== 'error') {
        throw new Error('invalid-backend-response');
      }

      return {
        status: data.status,
        resultImageUrl: data.resultImageUrl,
        message: data.message,
        retryAfterMs: parseRetryAfterMs(response.headers.get('Retry-After')),
      };
    } catch {
      return {
        status: 'error',
        message:
          'No pudimos conectar con el servidor. Verificá que el backend esté levantado e intentá de nuevo.',
      };
    }
  }
}

function parseRetryAfterMs(header: string | null): number | undefined {
  if (!header) {
    return undefined;
  }

  const seconds = Number(header);
  return Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds * 1_000) : undefined;
}
