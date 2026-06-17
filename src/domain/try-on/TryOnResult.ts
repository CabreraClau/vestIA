/**
 * Resultado devuelto por el servicio de prueba virtual.
 */
export interface TryOnResult {
  status: 'success' | 'error';
  resultImageUrl?: string;
  message: string;
}
