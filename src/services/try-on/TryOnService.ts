import type { TryOnRequest } from '@/domain/try-on/TryOnRequest';
import type { TryOnResult } from '@/domain/try-on/TryOnResult';

/**
 * Puerto (interfaz) de la capa de infraestructura para la prueba virtual.
 *
 * La capa de presentación y de aplicación dependen SIEMPRE de esta interfaz,
 * nunca de una implementación concreta. Así podemos reemplazar el mock por una
 * `AiTryOnService` real más adelante sin tocar pantallas ni hooks.
 */
export interface TryOnService {
  generateTryOnResult(request: TryOnRequest): Promise<TryOnResult>;
}
