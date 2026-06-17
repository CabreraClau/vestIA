/**
 * Une clases condicionales de forma segura (filtra falsy).
 * Versión mínima sin dependencias externas.
 */
export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
