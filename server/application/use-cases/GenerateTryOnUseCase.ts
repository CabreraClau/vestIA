import type { AiImageProvider } from '../../infrastructure/ai/AiImageProvider.js';
import type { TryOnRequest } from '../../domain/try-on/TryOnRequest.js';
import type { TryOnResult } from '../../domain/try-on/TryOnResult.js';

/**
 * Caso de uso: generar una prueba virtual.
 *
 * Coordina el flujo con datos YA validados y delega la generación en un
 * `AiImageProvider`. No sabe si el proveedor es mock o real, ni conoce Express,
 * multer ni detalles HTTP.
 */
export class GenerateTryOnUseCase {
  private readonly aiImageProvider: AiImageProvider;

  constructor(aiImageProvider: AiImageProvider) {
    this.aiImageProvider = aiImageProvider;
  }

  execute(request: TryOnRequest): Promise<TryOnResult> {
    return this.aiImageProvider.generateTryOnImage(request);
  }
}
