import type { StoreRepository } from '../../infrastructure/database/repositories/StoreRepository.js';
import type { GarmentRepository } from '../../infrastructure/database/repositories/GarmentRepository.js';
import type { GarmentCategory } from '../../domain/garment/Garment.js';
import { AppError } from '../../shared/errors/AppError.js';

/** Datos mínimos de prenda que expone el endpoint público. */
export interface GarmentDto {
  id: string;
  storeId: string;
  name: string;
  category: GarmentCategory;
  color: string;
  description: string | null;
  imageUrl: string;
  sortOrder: number;
}

/**
 * Caso de uso: listar las prendas activas de una tienda (por slug).
 * Resuelve la URL pública de cada imagen desde el bucket `garments`.
 */
export class GetStoreGarmentsUseCase {
  constructor(
    private readonly storeRepository: StoreRepository,
    private readonly garmentRepository: GarmentRepository,
  ) {}

  async execute(storeSlug: string): Promise<GarmentDto[]> {
    const store = await this.storeRepository.findActiveBySlug(storeSlug);
    if (!store) {
      throw new AppError('Tienda no encontrada.', 404);
    }

    const garments = await this.garmentRepository.listActiveByStoreId(store.id);

    return garments.map((garment) => ({
      id: garment.id,
      storeId: garment.storeId,
      name: garment.name,
      category: garment.category,
      color: garment.color,
      description: garment.description,
      imageUrl: this.garmentRepository.buildPublicUrl(garment.imagePath),
      sortOrder: garment.sortOrder,
    }));
  }
}
