import 'dotenv/config';

export type AiProviderName = 'mock' | 'external';

function parseAiProvider(value: string | undefined): AiProviderName {
  return value === 'external' ? 'external' : 'mock';
}

/**
 * Configuración centralizada leída de variables de entorno.
 * Las claves sensibles (AI_API_KEY, SUPABASE_SERVICE_ROLE_KEY) viven SOLO acá,
 * nunca llegan al frontend.
 */
export const env = {
  port: Number(process.env.PORT ?? 3001),
  frontendOrigin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173',
  aiProvider: parseAiProvider(process.env.AI_PROVIDER),
  aiApiKey: process.env.AI_API_KEY ?? '',
  // Supabase (solo backend). La service_role bypassa RLS: nunca exponerla.
  supabaseUrl: process.env.SUPABASE_URL ?? '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
  supabaseGarmentsBucket: process.env.SUPABASE_GARMENTS_BUCKET ?? 'garments',
  supabaseResultsBucket: process.env.SUPABASE_RESULTS_BUCKET ?? 'try-on-results',
} as const;

/** Indica si hay credenciales para usar el proveedor externo de IA. */
export function hasExternalAiCredentials(): boolean {
  return env.aiApiKey.trim().length > 0;
}

/**
 * Indica si Supabase está configurado. Si devuelve false, el backend funciona
 * como mock puro: no se instancian repos ni se persiste nada.
 */
export function isSupabaseConfigured(): boolean {
  return env.supabaseUrl.trim().length > 0 && env.supabaseServiceRoleKey.trim().length > 0;
}
