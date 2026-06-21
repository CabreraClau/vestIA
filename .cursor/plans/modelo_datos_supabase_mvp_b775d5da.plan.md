---
name: Modelo datos Supabase MVP
overview: Diseno de base de datos minimo y normalizado para MiVestimenta en Supabase/Postgres (stores, garments, try_on_requests, analytics_events), con foco en privacidad (no guardar fotos personales) y medicion del funnel. Sin implementar codigo todavia.
todos:
  - id: stores
    content: Crear tabla stores (id, name, slug unique, whatsapp_phone, is_active, timestamps) con RLS
    status: pending
  - id: garments
    content: Crear tabla garments (FK store_id, category CHECK, image_path, is_active, sort_order) con RLS e indice (store_id,is_active)
    status: pending
  - id: tryon
    content: Crear tabla try_on_requests (FK store/garment, status, provider, result_image_path, session_id) sin datos de foto, con indices
    status: pending
  - id: analytics
    content: Crear tabla analytics_events (bigint identity, session_id, event_type CHECK del funnel, metadata jsonb) con politica INSERT-only anon e indices
    status: pending
  - id: storage
    content: "Crear buckets Storage: garments (publico) y try-on-results (privado, URL firmada); sin bucket de fotos originales"
    status: pending
  - id: cleanup
    content: Definir cleanup programado (pg_cron/Edge Function) para expirar resultados y filas viejas
    status: pending
  - id: seed
    content: "Plan de seed: 1 store demo + 3 garments reemplazando demoGarments.ts y WHATSAPP_PHONE de contact.ts"
    status: completed
isProject: false
---

# Diseno de base de datos inicial — MiVestimenta (Supabase/Postgres)

> Sin implementar codigo todavia. Este documento es el diseno + las explicaciones pedidas. El SQL incluido es ilustrativo del modelo fisico.

## Parte A — Explicaciones previas (antes del SQL)

### 1. Que problema resuelve cada tabla
- **stores**: identifica a cada tienda (multi-tenant). Hoy `WHATSAPP_PHONE` esta hardcodeado en `[src/shared/config/contact.ts](src/shared/config/contact.ts)`; con `stores` cada tienda tiene su nombre, slug y WhatsApp propios. Es la raiz de la que cuelga todo.
- **garments**: catalogo real de prendas por tienda. Reemplaza el mock `[src/features/catalog/data/demoGarments.ts](src/features/catalog/data/demoGarments.ts)`. Las prendas SI se persisten.
- **try_on_requests**: registro de cada intento de prueba virtual (el `POST /api/try-on` de `[server/controllers/TryOnController.ts](server/controllers/TryOnController.ts)`). Hoy `createRequestId()` genera un id que no se guarda; aca se persiste el resultado (solo URL/path) y el estado, NUNCA la foto del usuario.
- **analytics_events**: eventos del funnel para medir conversion sin login.

### 2. Relacion de cada tabla con el MVP
- `garments` -> alimenta `GarmentGrid`/`GarmentCard` (hoy via `demoGarments`).
- `try_on_requests` -> lo escribe el backend en cada generacion (mock o externa) desde `GenerateTryOnUseCase`.
- `analytics_events` -> instrumentacion nueva (cliente + backend) sobre el flujo Landing -> Demo -> Probarmelo -> WhatsApp.
- `stores` -> habilita probar con tiendas reales y mueve config por-tienda (WhatsApp) fuera del codigo.

### 3. Que datos NO conviene guardar (privacidad)
- **Foto original del usuario: NUNCA de forma permanente.** El backend ya usa `multer.memoryStorage()` (`[server/routes/tryOnRoutes.ts](server/routes/tryOnRoutes.ts)`): el buffer vive en memoria y se descarta. No crear bucket ni columna para la foto.
- **Resultado generado**: solo `url`/`path`, no el binario en la DB. Ojo: con IA real el resultado contiene la imagen del usuario (su cuerpo/cara) -> es dato sensible. Recomendacion: bucket privado + URL firmada de corta duracion + expiracion/cleanup, no publico.
- **Sin PII de usuarios finales**: nada de nombre, email, telefono o face embeddings.
- **Analytics sin datos identificatorios**: usar `session_id` anonimo (uuid del cliente), no guardar IP cruda ni fingerprint; geolocalizacion solo gruesa si hiciera falta (mejor: nada por ahora).

### 4. Que se mide con analytics_events
Funnel completo y puntos de abandono:
`landing_viewed -> demo_viewed -> garment_viewed -> try_on_opened -> photo_selected -> generation_started -> generation_succeeded | generation_failed -> whatsapp_clicked`.
- Tasa de conversion por etapa y por tienda.
- Prendas mas vistas / mas probadas.
- Tasa de exito/fallo de generacion y tiempo de generacion.
- Click-through a WhatsApp (leads), principal senal de valor del MVP.

### 5. Cambios futuros (login, planes, creditos)
- **Login**: usar `auth.users` de Supabase + tabla `store_members` (rol por tienda) y `owner_id` en `stores`. Las RLS pasan de "lectura publica" a politicas por `auth.uid()`/pertenencia.
- **Planes**: tablas `plans` y `subscriptions` (tienda -> plan vigente).
- **Creditos**: `credit_ledger` (append-only) para saldo; `try_on_requests` gana `credits_cost` y se valida saldo antes de generar.
- **Facturacion/pagos/marketplace/panel admin**: fuera de alcance ahora.

## Parte B — Modelo conceptual

```mermaid
erDiagram
  stores ||--o{ garments : tiene
  stores ||--o{ try_on_requests : recibe
  garments ||--o{ try_on_requests : se_prueba_en
  stores ||--o{ analytics_events : genera
  garments ||--o{ analytics_events : referida_en
  try_on_requests ||--o{ analytics_events : detalla
```

Cardinalidades:
- stores 1 — N garments
- stores 1 — N try_on_requests
- garments 1 — N try_on_requests
- stores 1 — N analytics_events (store_id puede ser null en `landing_viewed`)
- garments 1 — N analytics_events (nullable)
- try_on_requests 1 — N analytics_events (nullable; los eventos `generation_*` apuntan a una request)
- `session_id` (uuid anonimo del navegador) correlaciona el funnel sin tabla de sesiones (se difiere una tabla `sessions`).

## Parte C — Modelo logico (tablas, atributos, claves, constraints)

- **stores**: `id` PK; `name` NOT NULL; `slug` UNIQUE NOT NULL; `whatsapp_phone` NOT NULL (solo digitos); `logo_url` null; `is_active` default true; `created_at`, `updated_at`.
- **garments**: `id` PK; `store_id` FK->stores ON DELETE CASCADE; `name` NOT NULL; `category` NOT NULL (CHECK en set); `color` NOT NULL; `description`; `image_path` NOT NULL (path en Storage) o `image_url`; `is_active` default true; `sort_order` default 0; `created_at`, `updated_at`.
- **try_on_requests**: `id` PK; `store_id` FK->stores; `garment_id` FK->garments ON DELETE SET NULL; `status` CHECK in (`pending`,`succeeded`,`failed`) default `pending`; `provider` CHECK in (`mock`,`external`); `result_image_path` null; `error_message` null; `session_id` null; `created_at`; `completed_at` null. (Sin columnas de la foto; opcional `photo_mime`/`photo_size_bytes` solo metadato no sensible para debug.)
- **analytics_events**: `id` PK (bigint identity, append-only); `store_id` FK->stores ON DELETE SET NULL null; `garment_id` FK->garments null; `try_on_request_id` FK->try_on_requests null; `session_id` NOT NULL; `event_type` CHECK en los 9 valores del funnel; `metadata` jsonb null; `created_at`.

Notas de normalizacion: sin columnas multivaluadas; `event_type` como CHECK (extensible) en vez de tabla lookup para no sobreingenierizar; si crece la taxonomia, se promueve a tabla `event_types`.

## Parte D — Modelo fisico (Supabase/Postgres)

### Tipos recomendados
- PK: `uuid default gen_random_uuid()` (stores/garments/try_on_requests); `bigint generated always as identity` para `analytics_events`.
- Texto: `text`; `slug`/`whatsapp_phone` con `citext`/CHECK; timestamps `timestamptz default now()`; flags `boolean`; `metadata jsonb`.
- Enums via `text + CHECK` (categoria, status, provider, event_type) para evitar migraciones de `ALTER TYPE`.

DDL ilustrativo (resumen):

```sql
create table stores (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  whatsapp_phone text not null check (whatsapp_phone ~ '^[0-9]{8,15}$'),
  logo_url text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table garments (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  name text not null,
  category text not null check (category in ('Remera','Buzo','Campera','Vestido','Pantalon')),
  color text not null,
  description text,
  image_path text not null,
  is_active boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table try_on_requests (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references stores(id) on delete cascade,
  garment_id uuid references garments(id) on delete set null,
  status text not null default 'pending' check (status in ('pending','succeeded','failed')),
  provider text not null default 'mock' check (provider in ('mock','external')),
  result_image_path text,
  error_message text,
  session_id uuid,
  photo_mime text,
  photo_size_bytes int,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create table analytics_events (
  id bigint generated always as identity primary key,
  store_id uuid references stores(id) on delete set null,
  garment_id uuid references garments(id) on delete set null,
  try_on_request_id uuid references try_on_requests(id) on delete set null,
  session_id uuid not null,
  event_type text not null check (event_type in (
    'landing_viewed','demo_viewed','garment_viewed','try_on_opened',
    'photo_selected','generation_started','generation_succeeded',
    'generation_failed','whatsapp_clicked')),
  metadata jsonb,
  created_at timestamptz not null default now()
);
```

### Indices minimos
- `garments (store_id, is_active)`
- `try_on_requests (store_id, created_at desc)`, `try_on_requests (garment_id)`, `try_on_requests (status)`
- `analytics_events (store_id, created_at)`, `analytics_events (event_type, created_at)`, `analytics_events (session_id)`

### Politicas de privacidad (RLS)
- RLS habilitado en TODAS las tablas.
- `stores`/`garments`: SELECT publico (anon) solo `is_active = true`; escritura solo `service_role` (backend) -> sin politica de write para anon.
- `try_on_requests`: sin acceso anon; las escribe el backend con `service_role` (que ademas bypassa RLS).
- `analytics_events`: politica INSERT-only para `anon` (los eventos de cliente como `landing_viewed` ocurren antes de tocar el backend); sin SELECT para anon. Alternativa: enrutar todo por el backend (menos confianza en el cliente). Recomendado: INSERT anon acotado.

### Buckets de Storage
- `garments` (publico, lectura anon; escritura admin/service_role): imagenes de prendas, persistentes.
- `try-on-results` (PRIVADO): resultados via URL firmada de corta duracion; no publico porque pueden contener la imagen del usuario. Guardar solo `result_image_path` en la DB.
- **Sin bucket para fotos originales** (no se persisten nunca).
- Supabase Storage no tiene TTL nativo -> cleanup programado (Edge Function / `pg_cron`) que borra objetos de `try-on-results` y filas viejas.

## Parte E — Que dejar para despues
- Auth (dueños de tienda y/o usuarios), `store_members`, `owner_id` en stores.
- `plans`, `subscriptions`, `credit_ledger` + `credits_cost` en try_on_requests.
- Pagos/facturacion, marketplace, panel admin complejo, historial completo de clientes.
- Tabla `sessions`/`event_types` si la analitica crece.
- Migracion de RLS de "lectura publica" a politicas por `auth.uid()` cuando entre login.