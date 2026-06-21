import type { SupabaseClient } from '@supabase/supabase-js';
import type { AnalyticsEvent } from '../../../domain/analytics/AnalyticsEvent.js';

/**
 * Acceso de ESCRITURA a la tabla `analytics_events`.
 *
 * Solo INSERT: el backend nunca expone un SELECT público de eventos. La
 * validación de metadata (denylist, objeto plano, tamaño) se hace en el caso
 * de uso antes de llegar acá.
 */
export class AnalyticsEventRepository {
  constructor(private readonly client: SupabaseClient) {}

  async insert(event: AnalyticsEvent): Promise<void> {
    const { error } = await this.client.from('analytics_events').insert({
      store_id: event.storeId ?? null,
      garment_id: event.garmentId ?? null,
      try_on_request_id: event.tryOnRequestId ?? null,
      session_id: event.sessionId,
      event_type: event.eventType,
      metadata: event.metadata ?? null,
    });

    if (error) {
      throw error;
    }
  }
}
