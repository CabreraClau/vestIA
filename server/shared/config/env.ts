import 'dotenv/config';

export type AiProviderName = 'mock' | 'fal';

function parseAiProvider(value: string | undefined): AiProviderName {
  return value === 'fal' ? 'fal' : 'mock';
}

function parsePositiveInteger(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
}

function parseNonNegativeInteger(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : fallback;
}

/**
 * Configuración centralizada leída de variables de entorno.
 * Las claves sensibles (FAL_KEY, SUPABASE_SERVICE_ROLE_KEY) viven SOLO acá,
 * nunca llegan al frontend.
 */
export const env = {
  port: Number(process.env.PORT ?? 3001),
  frontendOrigin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173',
  aiProvider: parseAiProvider(process.env.AI_PROVIDER),
  falKey: process.env.FAL_KEY ?? '',
  falModel: process.env.FAL_MODEL ?? 'fal-ai/fashn/tryon/v1.6',
  falTimeoutMs: parsePositiveInteger(process.env.FAL_TIMEOUT_MS, 60_000),
  falPollIntervalMs: parsePositiveInteger(process.env.FAL_POLL_INTERVAL_MS, 1_000),
  falRetryCooldownMs: parsePositiveInteger(process.env.FAL_RETRY_COOLDOWN_MS, 60_000),
  tryOnRateLimitWindowMs: parsePositiveInteger(
    process.env.TRY_ON_RATE_LIMIT_WINDOW_MS,
    15 * 60_000,
  ),
  tryOnRateLimitMaxPerIp: parsePositiveInteger(process.env.TRY_ON_RATE_LIMIT_MAX_PER_IP, 5),
  tryOnRateLimitMaxPerSession: parsePositiveInteger(
    process.env.TRY_ON_RATE_LIMIT_MAX_PER_SESSION,
    5,
  ),
  trustProxyHops: parseNonNegativeInteger(process.env.TRUST_PROXY_HOPS, 0),
  // Supabase (solo backend). La service_role bypassa RLS: nunca exponerla.
  supabaseUrl: process.env.SUPABASE_URL ?? '',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? '',
  supabaseGarmentsBucket: process.env.SUPABASE_GARMENTS_BUCKET ?? 'garments',
  supabaseResultsBucket: process.env.SUPABASE_RESULTS_BUCKET ?? 'try-on-results',
} as const;

/** Indica si hay credenciales para usar fal.ai. */
export function hasFalCredentials(): boolean {
  return env.falKey.trim().length > 0;
}

/**
 * Indica si Supabase está configurado. Si devuelve false, el backend funciona
 * como mock puro: no se instancian repos ni se persiste nada.
 */
export function isSupabaseConfigured(): boolean {
  return env.supabaseUrl.trim().length > 0 && env.supabaseServiceRoleKey.trim().length > 0;
}
