import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env, isSupabaseConfigured } from '../../shared/config/env.js';

/**
 * Cliente Supabase con service_role, EXCLUSIVO del backend.
 *
 * Seguridad:
 * - La service_role bypassa RLS, por eso este módulo SOLO se importa desde
 *   `server/`. Nunca debe llegar al frontend ni usarse con prefijo VITE_.
 * - No depende de React ni de ningún detalle del frontend.
 *
 * Si Supabase no está configurado (faltan SUPABASE_URL o
 * SUPABASE_SERVICE_ROLE_KEY), `getSupabaseAdmin()` devuelve `null` y el backend
 * sigue funcionando como mock puro.
 */
let cachedClient: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseConfigured()) {
    return null;
  }

  if (!cachedClient) {
    cachedClient = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }

  return cachedClient;
}
