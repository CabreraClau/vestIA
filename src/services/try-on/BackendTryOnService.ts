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
    formData.append('garmentImageUrl', request.garmentImageUrl);
    formData.append('sessionId', getAnonymousSessionId());
    if (request.optionalPrompt) {
      formData.append('optionalPrompt', request.optionalPrompt);
    }

    try {
      const response = await fetch(`${this.apiUrl}/api/try-on`, {
        method: 'POST',
        body: formData,
      });

      const data = (await response.json()) as BackendResponse;

      return {
        status: data.status,
        resultImageUrl: data.resultImageUrl,
        message: data.message,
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
