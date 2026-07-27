import type { TryOnStatus } from './TryOnStatus.js';

/**
 * Resultado de la generación de la prueba virtual.
 * Tipo puro de dominio, sin dependencias de infraestructura.
 */
export interface TryOnResult {
  status: TryOnStatus;
  resultImageUrl?: string;
  /** Identificador remoto del proveedor, usado solo para trazabilidad interna. */
  providerRequestId?: string;
  /** Cooldown defensivo cuando la cancelación remota no puede garantizarse. */
  retryAfterMs?: number;
  message: string;
}
