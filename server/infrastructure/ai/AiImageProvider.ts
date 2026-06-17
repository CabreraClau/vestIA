import type { TryOnRequest } from '../../domain/try-on/TryOnRequest.js';
import type { TryOnResult } from '../../domain/try-on/TryOnResult.js';

/**
 * Puerto de infraestructura para generar la imagen de prueba virtual.
 *
 * El caso de uso depende SIEMPRE de esta interfaz, nunca de una implementación
 * concreta. Así se puede cambiar mock <-> proveedor real sin tocar la capa de
 * aplicación ni los controllers.
 */
export interface AiImageProvider {
  generateTryOnImage(input: TryOnRequest): Promise<TryOnResult>;
}
