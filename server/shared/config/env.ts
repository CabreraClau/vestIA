import 'dotenv/config';

export type AiProviderName = 'mock' | 'external';

function parseAiProvider(value: string | undefined): AiProviderName {
  return value === 'external' ? 'external' : 'mock';
}

/**
 * Configuración centralizada leída de variables de entorno.
 * Las claves sensibles (AI_API_KEY) viven SOLO acá, nunca llegan al frontend.
 */
export const env = {
  port: Number(process.env.PORT ?? 3001),
  frontendOrigin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173',
  aiProvider: parseAiProvider(process.env.AI_PROVIDER),
  aiApiKey: process.env.AI_API_KEY ?? '',
} as const;

/** Indica si hay credenciales para usar el proveedor externo de IA. */
export function hasExternalAiCredentials(): boolean {
  return env.aiApiKey.trim().length > 0;
}
