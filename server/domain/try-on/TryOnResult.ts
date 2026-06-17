import type { TryOnStatus } from './TryOnStatus.js';

/**
 * Resultado de la generación de la prueba virtual.
 * Tipo puro de dominio, sin dependencias de infraestructura.
 */
export interface TryOnResult {
  status: TryOnStatus;
  resultImageUrl?: string;
  message: string;
}
