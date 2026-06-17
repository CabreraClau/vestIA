/**
 * Datos que necesita el servicio de prueba virtual para generar un resultado.
 * Modela el contrato que consumirá tanto el mock como la futura IA real.
 */
export interface TryOnRequest {
  userPhoto: File;
  garmentId: string;
  garmentImageUrl: string;
  optionalPrompt?: string;
}
