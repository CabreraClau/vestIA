/**
 * Tienda (raíz multi-tenant). Tipo puro de dominio del backend.
 */
export interface Store {
  id: string;
  name: string;
  slug: string;
  whatsappPhone: string;
  logoUrl: string | null;
  isActive: boolean;
}
