/**
 * Configuración de contacto centralizada.
 *
 * El número y el link de WhatsApp se definen UNA sola vez aquí.
 * Ningún componente debe hardcodear el número: todos usan `buildWhatsAppLink`.
 */

/** Número en formato internacional, solo dígitos (sin +, espacios ni guiones). */
export const WHATSAPP_PHONE = '59896546574';

const DEFAULT_MESSAGE =
  'Hola, me interesa el probador virtual con IA de MiVestimenta.';

/**
 * Construye un link `https://wa.me/...` con un mensaje opcional pre-cargado.
 */
export function buildWhatsAppLink(message: string = DEFAULT_MESSAGE): string {
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${WHATSAPP_PHONE}?text=${encoded}`;
}
