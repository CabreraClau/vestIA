import type { TryOnRequest } from '@/domain/try-on/TryOnRequest';
import type { TryOnResult } from '@/domain/try-on/TryOnResult';
import type { TryOnService } from './TryOnService';

const SIMULATED_DELAY_MS = 1800;

/**
 * Implementación simulada del servicio de prueba virtual.
 *
 * - Simula una espera breve.
 * - Devuelve un resultado mock con una imagen placeholder.
 * - NO llama a ninguna API real.
 * - NO sube archivos a ningún servidor (la foto nunca sale del navegador).
 *
 * La generación de la preview local de la foto NO es responsabilidad de este
 * servicio: vive en la capa de aplicación (useTryOnFlow / PhotoUploadStep).
 */
export class MockTryOnService implements TryOnService {
  async generateTryOnResult(request: TryOnRequest): Promise<TryOnResult> {
    await delay(SIMULATED_DELAY_MS);

    if (!request.userPhoto) {
      return {
        status: 'error',
        message: 'No se recibió ninguna foto para generar la prueba virtual.',
      };
    }

    // Resultado mock: en producción aquí llegaría la imagen generada por IA.
    // Usamos la imagen de la prenda como placeholder del resultado.
    return {
      status: 'success',
      resultImageUrl: request.garmentImageUrl,
      message: 'Esta es una simulación. Con la versión completa verías la prenda sobre tu propia foto.',
    };
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
