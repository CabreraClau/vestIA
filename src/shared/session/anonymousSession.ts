/**
 * Sesión anónima del navegador.
 *
 * Genera (una vez) y persiste un identificador anónimo en localStorage para
 * correlacionar el funnel de analítica SIN identificar al usuario. No contiene
 * PII y no depende de ningún backend.
 */
const STORAGE_KEY = 'mv_session_id';
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
let ephemeralSessionId: string | null = null;

function getEphemeralSessionId(): string {
  if (!ephemeralSessionId) {
    ephemeralSessionId = crypto.randomUUID();
  }
  return ephemeralSessionId;
}

export function getAnonymousSessionId(): string {
  if (typeof window === 'undefined') {
    return getEphemeralSessionId();
  }

  try {
    // Incluso leer window.localStorage puede lanzar en navegadores con el
    // almacenamiento bloqueado, por eso también queda dentro del try.
    const storage = window.localStorage;
    const existing = storage.getItem(STORAGE_KEY);
    if (existing && UUID_PATTERN.test(existing)) {
      return existing;
    }
    const created = crypto.randomUUID();
    storage.setItem(STORAGE_KEY, created);
    return created;
  } catch {
    // Si localStorage no está disponible (modo privado, etc.), igual devolvemos
    // un id efímero para no romper el flujo.
    return getEphemeralSessionId();
  }
}
