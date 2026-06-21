import type { SupabaseClient } from '@supabase/supabase-js';
import type { Store } from '../../../domain/store/Store.js';

interface StoreRow {
  id: string;
  name: string;
  slug: string;
  whatsapp_phone: string;
  logo_url: string | null;
  is_active: boolean;
}

function toStore(row: StoreRow): Store {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    whatsappPhone: row.whatsapp_phone,
    logoUrl: row.logo_url,
    isActive: row.is_active,
  };
}

const COLUMNS = 'id, name, slug, whatsapp_phone, logo_url, is_active';

/**
 * Acceso a la tabla `stores`. Usa el cliente admin (service_role) del backend.
 */
export class StoreRepository {
  constructor(private readonly client: SupabaseClient) {}

  /** Busca una tienda activa por slug. Devuelve null si no existe. */
  async findActiveBySlug(slug: string): Promise<Store | null> {
    const { data, error } = await this.client
      .from('stores')
      .select(COLUMNS)
      .eq('slug', slug)
      .eq('is_active', true)
      .maybeSingle();

    if (error) {
      throw error;
    }
    return data ? toStore(data as StoreRow) : null;
  }

  /** Busca una tienda por id. Devuelve null si no existe. */
  async findById(id: string): Promise<Store | null> {
    const { data, error } = await this.client
      .from('stores')
      .select(COLUMNS)
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw error;
    }
    return data ? toStore(data as StoreRow) : null;
  }
}
