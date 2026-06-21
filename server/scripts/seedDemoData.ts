import { getSupabaseAdmin } from '../infrastructure/database/SupabaseAdminClient.js';
import type { GarmentCategory } from '../domain/garment/Garment.js';

/**
 * Seed de datos demo (idempotente).
 *
 * - Crea una tienda demo si no existe (por slug).
 * - Crea 3 prendas demo asociadas si no existen (por store_id + name).
 * - NO borra datos existentes.
 *
 * Sobre las imágenes:
 *   `image_path` apunta a paths dentro del bucket público `garments`. Estas
 *   imágenes DEBEN existir en Supabase Storage para que se vean en la UI
 *   (subirlas manualmente por ahora: la subida automática NO está implementada).
 *   Paths demo usados: demo/remera.jpg, demo/buzo.jpg, demo/campera.jpg.
 */

const DEMO_STORE = {
  name: 'MiVestimenta Demo',
  slug: 'demo',
  whatsapp_phone: '59896546574',
};

interface DemoGarment {
  name: string;
  category: GarmentCategory;
  color: string;
  description: string;
  image_path: string;
  sort_order: number;
}

const DEMO_GARMENTS: DemoGarment[] = [
  {
    name: 'Remera Oversize Negra',
    category: 'remera',
    color: 'Negro',
    description: 'Remera oversize de algodón premium, caída relajada para looks urbanos.',
    image_path: 'demo/remera.jpg',
    sort_order: 1,
  },
  {
    name: 'Buzo Beige Urbano',
    category: 'buzo',
    color: 'Beige arena',
    description: 'Buzo beige de corte urbano, abrigado y combinable con todo.',
    image_path: 'demo/buzo.jpg',
    sort_order: 2,
  },
  {
    name: 'Campera Denim Clásica',
    category: 'campera',
    color: 'Azul denim',
    description: 'Campera de jean estructurada, un clásico atemporal.',
    image_path: 'demo/campera.jpg',
    sort_order: 3,
  },
];

async function seed(): Promise<void> {
  const client = getSupabaseAdmin();
  if (!client) {
    console.error(
      'Supabase no está configurado. Definí SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY en .env antes de correr el seed.',
    );
    process.exitCode = 1;
    return;
  }

  // 1) Tienda demo (idempotente por slug).
  const existingStore = await client
    .from('stores')
    .select('id')
    .eq('slug', DEMO_STORE.slug)
    .maybeSingle();

  if (existingStore.error) {
    throw existingStore.error;
  }

  let storeId: string;
  if (existingStore.data) {
    storeId = (existingStore.data as { id: string }).id;
    console.log(`Tienda demo ya existe (slug=${DEMO_STORE.slug}).`);
  } else {
    const created = await client.from('stores').insert(DEMO_STORE).select('id').single();
    if (created.error) {
      throw created.error;
    }
    storeId = (created.data as { id: string }).id;
    console.log(`Tienda demo creada (slug=${DEMO_STORE.slug}).`);
  }

  // 2) Prendas demo (idempotente por store_id + name).
  for (const garment of DEMO_GARMENTS) {
    const existing = await client
      .from('garments')
      .select('id')
      .eq('store_id', storeId)
      .eq('name', garment.name)
      .maybeSingle();

    if (existing.error) {
      throw existing.error;
    }

    if (existing.data) {
      console.log(`Prenda ya existe: ${garment.name}`);
      continue;
    }

    const inserted = await client.from('garments').insert({ ...garment, store_id: storeId });
    if (inserted.error) {
      throw inserted.error;
    }
    console.log(`Prenda creada: ${garment.name}`);
  }

  console.log('Seed demo completado.');
}

seed().catch((error: unknown) => {
  const detail = error instanceof Error ? error.message : 'desconocido';
  console.error(`Error en el seed demo: ${detail}`);
  process.exitCode = 1;
});
