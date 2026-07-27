import type {
  ResolvedTryOnGarment,
  TryOnGarmentCatalog,
} from '../../application/ports/TryOnGarmentCatalog.js';
import type { GarmentRepository } from '../database/repositories/GarmentRepository.js';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class SupabaseTryOnGarmentCatalog implements TryOnGarmentCatalog {
  constructor(private readonly repository: GarmentRepository) {}

  async findActiveById(id: string): Promise<ResolvedTryOnGarment | null> {
    if (!UUID_PATTERN.test(id)) {
      return null;
    }

    const garment = await this.repository.findActiveWithActiveStoreById(id);
    if (!garment) {
      return null;
    }

    return {
      id: garment.id,
      storeId: garment.storeId,
      imageUrl: this.repository.buildPublicUrl(garment.imagePath),
      category: garment.category,
    };
  }
}
