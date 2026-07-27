import type {
  ResolvedTryOnGarment,
  TryOnGarmentCatalog,
} from '../../application/ports/TryOnGarmentCatalog.js';

export class CompositeTryOnGarmentCatalog implements TryOnGarmentCatalog {
  constructor(private readonly catalogs: readonly TryOnGarmentCatalog[]) {}

  async findActiveById(id: string): Promise<ResolvedTryOnGarment | null> {
    for (const catalog of this.catalogs) {
      const garment = await catalog.findActiveById(id);
      if (garment) {
        return garment;
      }
    }
    return null;
  }
}
