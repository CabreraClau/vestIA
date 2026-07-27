import type {
  ResolvedTryOnGarment,
  TryOnGarmentCatalog,
} from '../../application/ports/TryOnGarmentCatalog.js';

/**
 * Copia deliberada del catálogo demo en el borde confiable del servidor.
 * Evita aceptar una URL de prenda arbitraria enviada por el navegador.
 */
const DEMO_GARMENTS: readonly ResolvedTryOnGarment[] = [
  {
    id: 'garment-1',
    category: 'vestido',
    imageUrl:
      'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'garment-2',
    category: 'campera',
    imageUrl:
      'https://images.unsplash.com/photo-1551537482-f2075a1d41f2?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'garment-3',
    category: 'buzo',
    imageUrl:
      'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=800&q=80',
  },
];

export class DemoTryOnGarmentCatalog implements TryOnGarmentCatalog {
  async findActiveById(id: string): Promise<ResolvedTryOnGarment | null> {
    return DEMO_GARMENTS.find((garment) => garment.id === id) ?? null;
  }
}
