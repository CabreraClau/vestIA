/**
 * Categorías internas estables de prendas (minúscula, sin acentos).
 * La UI puede mostrar labels más lindos a partir de estos valores.
 */
export type GarmentCategory = 'remera' | 'buzo' | 'campera' | 'vestido' | 'pantalon';

/**
 * Prenda del catálogo de una tienda. Tipo puro de dominio del backend.
 * `imagePath` es el path dentro del bucket de Storage, no una URL completa.
 */
export interface Garment {
  id: string;
  storeId: string;
  name: string;
  category: GarmentCategory;
  color: string;
  description: string | null;
  imagePath: string;
  isActive: boolean;
  sortOrder: number;
}
