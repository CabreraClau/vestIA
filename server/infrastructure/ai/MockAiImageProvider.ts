import type { AiImageProvider } from './AiImageProvider.js';
import type { TryOnRequest } from '../../domain/try-on/TryOnRequest.js';
import type { TryOnResult } from '../../domain/try-on/TryOnResult.js';

const SIMULATED_DELAY_MS = 1500;

/**
 * Implementación simulada del proveedor de IA.
 *
 * - Simula una espera breve.
 * - Devuelve una imagen mock (reutiliza la URL de la prenda como placeholder).
 * - NO llama a ninguna API real.
 * - NO guarda archivos: el buffer recibido se ignora y se descarta con el request.
 */
export class MockAiImageProvider implements AiImageProvider {
  async generateTryOnImage(input: TryOnRequest): Promise<TryOnResult> {
    await delay(SIMULATED_DELAY_MS);

    return {
      status: 'success',
      resultImageUrl: input.garmentImageUrl,
      message:
        'Resultado simulado por el backend (mock). Con la IA real verías la prenda sobre tu foto.',
    };
  }
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
