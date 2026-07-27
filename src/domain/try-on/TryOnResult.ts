/**
 * Resultado devuelto por el servicio de prueba virtual.
 */
export interface TryOnResult {
  status: 'success' | 'error';
  resultImageUrl?: string;
  message: string;
  /** Espera solicitada por el backend cuando un trabajo remoto podría seguir vivo. */
  retryAfterMs?: number;
}
