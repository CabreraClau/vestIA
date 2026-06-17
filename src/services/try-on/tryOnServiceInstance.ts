import type { TryOnService } from './TryOnService';
import { MockTryOnService } from './MockTryOnService';
import { BackendTryOnService } from './BackendTryOnService';

/**
 * Único punto de la app donde se decide qué implementación de `TryOnService`
 * se usa. Se elige según la variable de entorno `VITE_TRY_ON_MODE`:
 *
 *   - 'backend' -> BackendTryOnService (habla con el backend Express)
 *   - cualquier otro valor o ausente -> MockTryOnService (DEFAULT)
 *
 * El default es SIEMPRE mock: el flujo funciona sin configurar nada ni levantar
 * el backend. Para conectar la IA real más adelante no se toca este archivo:
 * se cambia el proveedor del lado del backend (AI_PROVIDER).
 */
function createTryOnService(): TryOnService {
  const mode = import.meta.env.VITE_TRY_ON_MODE;
  const apiUrl = import.meta.env.VITE_API_URL as string | undefined;

  if (mode === 'backend') {
    return new BackendTryOnService(apiUrl);
  }

  return new MockTryOnService();
}

export const tryOnService: TryOnService = createTryOnService();
