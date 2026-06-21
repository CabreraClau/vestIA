/**
 * Tipos de evento permitidos en el funnel. Coinciden con el CHECK de la tabla
 * `analytics_events` en Supabase.
 */
export const ANALYTICS_EVENT_TYPES = [
  'landing_viewed',
  'demo_viewed',
  'garment_viewed',
  'try_on_opened',
  'photo_selected',
  'generation_started',
  'generation_succeeded',
  'generation_failed',
  'whatsapp_clicked',
] as const;

export type AnalyticsEventType = (typeof ANALYTICS_EVENT_TYPES)[number];

/**
 * Metadata NO sensible asociada a un evento. NUNCA debe contener PII ni datos
 * identificatorios del usuario final (nombre, email, teléfono, IP, imágenes...).
 */
export type AnalyticsMetadata = Record<string, string | number | boolean | null>;

/**
 * Evento del funnel listo para persistir. `storeId`, `garmentId` y
 * `tryOnRequestId` son opcionales (ej: landing_viewed puede no tener tienda).
 */
export interface AnalyticsEvent {
  storeId?: string;
  garmentId?: string;
  tryOnRequestId?: string;
  sessionId: string;
  eventType: AnalyticsEventType;
  metadata?: AnalyticsMetadata;
}

/** Type guard: valida que un string sea un AnalyticsEventType permitido. */
export function isAnalyticsEventType(value: unknown): value is AnalyticsEventType {
  return (
    typeof value === 'string' &&
    (ANALYTICS_EVENT_TYPES as readonly string[]).includes(value)
  );
}
