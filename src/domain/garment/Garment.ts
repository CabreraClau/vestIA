export type GarmentType = 'Remera' | 'Vestido' | 'Campera' | 'Pantalón' | 'Buzo';

/**
 * Entidad de dominio que representa una prenda del catálogo.
 * No depende de React ni de ningún servicio.
 */
export interface Garment {
  id: string;
  name: string;
  type: GarmentType;
  color: string;
  description: string;
  imageUrl: string;
}
