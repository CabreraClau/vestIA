import type { UserPhoto } from '../../domain/try-on/TryOnRequest.js';

/**
 * Manejo TEMPORAL de la imagen del usuario.
 *
 * Política de privacidad de este MVP:
 * - La foto vive solo en memoria (buffer de multer) durante el request.
 * - NO se escribe en disco ni se persiste en almacenamiento de MiVestimenta.
 * - En modo fal se transmite inline al proveedor para procesarla.
 * - El buffer se descarta automáticamente cuando termina el request (GC).
 * - NO se loguea el contenido del buffer ni datos sensibles.
 *
 * Esta clase existe para dejar explícita esa política y centralizar cualquier
 * manejo temporal futuro (p. ej. validaciones de la imagen en memoria).
 */
export class TemporaryImageStorage {
  assertValidImage(photo: UserPhoto): void {
    const bytes = photo.buffer;
    const isJpeg =
      photo.mimeType === 'image/jpeg' &&
      bytes.length >= 3 &&
      bytes[0] === 0xff &&
      bytes[1] === 0xd8 &&
      bytes[2] === 0xff;
    const isPng =
      photo.mimeType === 'image/png' &&
      bytes.length >= 8 &&
      bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
    const isWebp =
      photo.mimeType === 'image/webp' &&
      bytes.length >= 12 &&
      bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
      bytes.subarray(8, 12).toString('ascii') === 'WEBP';

    if (!isJpeg && !isPng && !isWebp) {
      throw new Error('invalid-image-signature');
    }
  }

  /**
   * Devuelve solo metadatos NO sensibles, seguros para loguear.
   * Nunca expone ni registra el buffer de la imagen.
   */
  describeSafely(photo: UserPhoto): { mimeType: string; sizeBytes: number } {
    return { mimeType: photo.mimeType, sizeBytes: photo.sizeBytes };
  }
}
