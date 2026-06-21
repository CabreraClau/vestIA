/**
 * Sesión anónima del navegador.
 *
 * Genera (una vez) y persiste un identificador anónimo en localStorage para
 * correlacionar el funnel de analítica SIN identificar al usuario. No contiene
 * PII y no depende de ningún backend.
 */
const STORAGE_KEY = 'mv_session_id';

export function getAnonymousSessionId(): string {
  if (typeof window === 'undefined' || !window.localStorage) {
    return crypto.randomUUID();
  }

  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing) {
      return existing;
    }
    const created = crypto.randomUUID();
    window.localStorage.setItem(STORAGE_KEY, created);
    return created;
  } catch {
    // Si localStorage no está disponible (modo privado, etc.), igual devolvemos
    // un id efímero para no romper el flujo.
    return crypto.randomUUID();
  }
}
