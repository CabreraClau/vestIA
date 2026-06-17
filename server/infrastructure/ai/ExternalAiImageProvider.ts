import type { AiImageProvider } from './AiImageProvider.js';
import type { TryOnRequest } from '../../domain/try-on/TryOnRequest.js';
import type { TryOnResult } from '../../domain/try-on/TryOnResult.js';
import { AppError } from '../../shared/errors/AppError.js';

/**
 * Esqueleto del proveedor de IA REAL. Preparado, pero NO activo todavía.
 *
 * - La API key se recibe por constructor desde la config de entorno
 *   (server/shared/config/env.ts). Nunca se hardcodea.
 * - La factory en server.ts solo lo selecciona si hay credenciales válidas.
 * - Hasta que se implemente la llamada real, lanza un AppError controlado.
 *
 * Integración futura (ejemplo): hacer fetch a la API de IA enviando la imagen
 * (input.userPhoto.buffer) y el prompt, y mapear la respuesta a TryOnResult.
 */
export class ExternalAiImageProvider implements AiImageProvider {
  private readonly apiKey: string;

  constructor(apiKey: string) {
    this.apiKey = apiKey;
  }

  async generateTryOnImage(_input: TryOnRequest): Promise<TryOnResult> {
    if (!this.apiKey) {
      throw new AppError('El proveedor de IA no está configurado.', 503);
    }

    // TODO: integrar la API real de IA aquí (no implementado en este MVP).
    throw new AppError('La generación con IA real todavía no está disponible.', 501);
  }
}
