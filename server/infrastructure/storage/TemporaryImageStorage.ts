import type { UserPhoto } from '../../domain/try-on/TryOnRequest.js';

/**
 * Manejo TEMPORAL de la imagen del usuario.
 *
 * Política de privacidad de este MVP:
 * - La foto vive solo en memoria (buffer de multer) durante el request.
 * - NO se escribe en disco, NO se sube a ningún almacenamiento, NO se persiste.
 * - El buffer se descarta automáticamente cuando termina el request (GC).
 * - NO se loguea el contenido del buffer ni datos sensibles.
 *
 * Esta clase existe para dejar explícita esa política y centralizar cualquier
 * manejo temporal futuro (p. ej. validaciones de la imagen en memoria).
 */
export class TemporaryImageStorage {
  /**
   * Devuelve solo metadatos NO sensibles, seguros para loguear.
   * Nunca expone ni registra el buffer de la imagen.
   */
  describeSafely(photo: UserPhoto): { mimeType: string; sizeBytes: number } {
    return { mimeType: photo.mimeType, sizeBytes: photo.sizeBytes };
  }
}
