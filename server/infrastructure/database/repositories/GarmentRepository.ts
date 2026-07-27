import type { SupabaseClient } from '@supabase/supabase-js';
import type { Garment, GarmentCategory } from '../../../domain/garment/Garment.js';

interface GarmentRow {
  id: string;
  store_id: string;
  name: string;
  category: GarmentCategory;
  color: string;
  description: string | null;
  image_path: string;
  is_active: boolean;
  sort_order: number;
}

function toGarment(row: GarmentRow): Garment {
  return {
    id: row.id,
    storeId: row.store_id,
    name: row.name,
    category: row.category,
    color: row.color,
    description: row.description,
    imagePath: row.image_path,
    isActive: row.is_active,
    sortOrder: row.sort_order,
  };
}

const COLUMNS =
  'id, store_id, name, category, color, description, image_path, is_active, sort_order';
const ACTIVE_WITH_STORE_COLUMNS = `${COLUMNS}, stores!inner(is_active)`;

/**
 * Acceso a la tabla `garments` y resolución de URLs públicas del bucket de
 * imágenes de prendas.
 */
export class GarmentRepository {
  constructor(
    private readonly client: SupabaseClient,
    private readonly garmentsBucket: string,
  ) {}

  /** Lista prendas activas de una tienda, ordenadas por sort_order. */
  async listActiveByStoreId(storeId: string): Promise<Garment[]> {
    const { data, error } = await this.client
      .from('garments')
      .select(COLUMNS)
      .eq('store_id', storeId)
      .eq('is_active', true)
      .order('sort_order', { ascending: true });

    if (error) {
      throw error;
    }
    return (data as GarmentRow[]).map(toGarment);
  }

  /** Busca una prenda por id (sin filtrar por activa). Devuelve null si no existe. */
  async findById(id: string): Promise<Garment | null> {
    const { data, error } = await this.client
      .from('garments')
      .select(COLUMNS)
      .eq('id', id)
      .maybeSingle();

    if (error) {
      throw error;
    }
    return data ? toGarment(data as GarmentRow) : null;
  }

  /**
   * Resuelve una prenda cobrable solo si tanto ella como su tienda siguen
   * activas. El filtro es explícito porque este repositorio usa service_role y
   * por eso no depende de RLS para aplicar esta regla de negocio.
   */
  async findActiveWithActiveStoreById(id: string): Promise<Garment | null> {
    const { data, error } = await this.client
      .from('garments')
      .select(ACTIVE_WITH_STORE_COLUMNS)
      .eq('id', id)
      .eq('is_active', true)
      .eq('stores.is_active', true)
      .maybeSingle();

    if (error) {
      throw error;
    }
    return data ? toGarment(data as unknown as GarmentRow) : null;
  }

  /**
   * Convierte un image_path del bucket `garments` en una URL pública.
   * El bucket de prendas es público, por eso usamos getPublicUrl.
   */
  buildPublicUrl(imagePath: string): string {
    const { data } = this.client.storage.from(this.garmentsBucket).getPublicUrl(imagePath);
    return data.publicUrl;
  }
}
