/**
 * Foto del usuario tal como la maneja el backend.
 *
 * A diferencia del frontend (que usa `File` del navegador), aquí trabajamos con
 * el buffer en memoria entregado por multer. NUNCA se persiste en disco.
 */
export interface UserPhoto {
  buffer: Buffer;
  mimeType: string;
  sizeBytes: number;
}

/**
 * Datos validados que necesita el caso de uso para generar una prueba virtual.
 * Tipo puro de dominio: no depende de Express, multer ni de ninguna librería.
 */
export interface TryOnRequest {
  userPhoto: UserPhoto;
  garmentId: string;
  garmentImageUrl: string;
  optionalPrompt?: string;
  /** Identificador anónimo de sesión del cliente (para correlacionar el funnel). */
  sessionId?: string;
}
