import type { GarmentCategory } from '../../domain/garment/Garment.js';

/** Prenda aprobada por el backend para usar en una generación. */
export interface ResolvedTryOnGarment {
  id: string;
  storeId?: string;
  imageUrl: string;
  category: GarmentCategory;
}

export interface TryOnGarmentCatalog {
  findActiveById(id: string): Promise<ResolvedTryOnGarment | null>;
}
