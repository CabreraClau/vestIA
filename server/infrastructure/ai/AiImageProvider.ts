import type { GarmentCategory } from '../../domain/garment/Garment.js';
import type { UserPhoto } from '../../domain/try-on/TryOnRequest.js';
import type { TryOnResult } from '../../domain/try-on/TryOnResult.js';

export type AiProviderName = 'mock' | 'fal';

/** Datos ya validados y resueltos por el backend antes de llamar al proveedor. */
export interface AiTryOnInput {
  userPhoto: UserPhoto;
  garmentImageUrl: string;
  garmentCategory: GarmentCategory;
  optionalPrompt?: string;
}

/**
 * Puerto de infraestructura para generar la imagen de prueba virtual.
 *
 * El caso de uso depende SIEMPRE de esta interfaz, nunca de una implementación
 * concreta. Así se puede cambiar mock <-> proveedor real sin tocar la capa de
 * aplicación ni los controllers.
 */
export interface AiImageProvider {
  readonly name: AiProviderName;
  readonly model: string;
  generateTryOnImage(input: AiTryOnInput): Promise<TryOnResult>;
}
