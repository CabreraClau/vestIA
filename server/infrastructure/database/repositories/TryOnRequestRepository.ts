import type { SupabaseClient } from '@supabase/supabase-js';

export type TryOnRequestStatus = 'pending' | 'processing' | 'succeeded' | 'failed';
export type TryOnProvider = 'mock' | 'external';

export interface CreateTryOnRequestInput {
  storeId: string;
  garmentId: string;
  status: Extract<TryOnRequestStatus, 'pending' | 'processing'>;
  provider: TryOnProvider;
  providerModel?: string;
  sessionId?: string;
  photoMime?: string;
  photoSizeBytes?: number;
}

export interface CompleteTryOnRequestInput {
  resultImagePath?: string | null;
  providerRequestId?: string | null;
  errorMessage?: string | null;
}

/**
 * Acceso a la tabla `try_on_requests`.
 *
 * Privacidad: NUNCA recibe ni guarda la foto original ni el buffer; solo
 * metadatos no sensibles (mime, tamaño) y el path del resultado (no la imagen).
 */
export class TryOnRequestRepository {
  constructor(private readonly client: SupabaseClient) {}

  /** Crea el registro inicial (status pending/processing) y devuelve su id. */
  async create(input: CreateTryOnRequestInput): Promise<string> {
    const { data, error } = await this.client
      .from('try_on_requests')
      .insert({
        store_id: input.storeId,
        garment_id: input.garmentId,
        status: input.status,
        provider: input.provider,
        provider_model: input.providerModel ?? null,
        session_id: input.sessionId ?? null,
        photo_mime: input.photoMime ?? null,
        photo_size_bytes: input.photoSizeBytes ?? null,
      })
      .select('id')
      .single();

    if (error) {
      throw error;
    }
    return (data as { id: string }).id;
  }

  /** Marca la request como succeeded y setea completed_at. */
  async markSucceeded(id: string, input: CompleteTryOnRequestInput): Promise<void> {
    const { error } = await this.client
      .from('try_on_requests')
      .update({
        status: 'succeeded',
        result_image_path: input.resultImagePath ?? null,
        provider_request_id: input.providerRequestId ?? null,
        completed_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (error) {
      throw error;
    }
  }

  /** Marca la request como failed con un mensaje de error seguro. */
  async markFailed(id: string, input: CompleteTryOnRequestInput): Promise<void> {
    const { error } = await this.client
      .from('try_on_requests')
      .update({
        status: 'failed',
        error_message: input.errorMessage ?? null,
        provider_request_id: input.providerRequestId ?? null,
        completed_at: new Date().toISOString(),
      })
      .eq('id', id);

    if (error) {
      throw error;
    }
  }
}
