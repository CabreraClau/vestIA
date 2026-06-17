import type { Garment } from '@/domain/garment/Garment';

/**
 * Catálogo mock para la demo. En una versión real vendría de una API.
 */
export const demoGarments: Garment[] = [
  {
    id: 'garment-1',
    name: 'Vestido Lino Verano',
    type: 'Vestido',
    color: 'Beige arena',
    description: 'Vestido midi de lino liviano, ideal para días cálidos y looks relajados.',
    imageUrl:
      'https://images.unsplash.com/photo-1572804013309-59a88b7e92f1?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'garment-2',
    name: 'Campera Denim Clásica',
    type: 'Campera',
    color: 'Azul índigo',
    description: 'Campera de jean estructurada con caída moderna, combina con todo.',
    imageUrl:
      'https://images.unsplash.com/photo-1551537482-f2075a1d41f2?auto=format&fit=crop&w=800&q=80',
  },
  {
    id: 'garment-3',
    name: 'Buzo Oversize Algodón',
    type: 'Buzo',
    color: 'Gris melange',
    description: 'Buzo oversize de algodón premium, abrigado y cómodo para el día a día.',
    imageUrl:
      'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=800&q=80',
  },
];
