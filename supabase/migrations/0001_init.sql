-- =============================================================================
-- MiVestimenta - Migracion inicial (MVP)
-- Alcance: stores, garments, try_on_requests, analytics_events.
-- Fuera de alcance: auth, pagos, suscripciones, creditos, panel admin,
--                   usuarios finales.
-- Privacidad: NO se guardan fotos originales de usuarios. Los resultados se
--             guardan solo como path en un bucket privado (URL firmada).
-- =============================================================================

-- gen_random_uuid() esta disponible en Supabase (pgcrypto).
create extension if not exists pgcrypto;

-- -----------------------------------------------------------------------------
-- Trigger util: mantiene updated_at al dia.
-- -----------------------------------------------------------------------------
create or replace function set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =============================================================================
-- stores: tienda (raiz multi-tenant).
-- =============================================================================
create table stores (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  slug           text not null unique,
  -- Solo digitos en formato internacional (sin +, espacios ni guiones).
  whatsapp_phone text not null check (whatsapp_phone ~ '^[0-9]{8,15}$'),
  logo_url       text,
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create trigger trg_stores_updated_at
  before update on stores
  for each row execute function set_updated_at();

-- =============================================================================
-- garments: catalogo de prendas por tienda (se persisten).
-- category usa valores internos estables en minuscula y sin acentos.
-- =============================================================================
create table garments (
  id          uuid primary key default gen_random_uuid(),
  store_id    uuid not null references stores(id) on delete cascade,
  name        text not null,
  category    text not null check (category in ('remera','buzo','campera','vestido','pantalon')),
  color       text not null,
  description text,
  -- Path dentro del bucket "garments" (no URL completa).
  image_path  text not null,
  is_active   boolean not null default true,
  sort_order  integer not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create index idx_garments_store_active on garments (store_id, is_active);

create trigger trg_garments_updated_at
  before update on garments
  for each row execute function set_updated_at();

-- =============================================================================
-- try_on_requests: un registro por intento de prueba virtual.
-- NO guarda la foto del usuario (solo metadatos no sensibles opcionales).
-- result_image_path apunta al bucket PRIVADO "try-on-results".
-- provider_request_id / provider_model: trazabilidad del job externo
-- (fal.ai, FASHN, etc.) para debugging, soporte y auditoria minima.
-- =============================================================================
create table try_on_requests (
  id                  uuid primary key default gen_random_uuid(),
  store_id            uuid not null references stores(id) on delete cascade,
  garment_id          uuid references garments(id) on delete set null,
  status              text not null default 'pending'
                        check (status in ('pending','processing','succeeded','failed')),
  provider            text not null default 'mock'
                        check (provider in ('mock','fal','fashn','external')),
  provider_request_id text,
  provider_model      text,
  -- Path del resultado en bucket privado; servir con URL firmada de corta duracion.
  result_image_path   text,
  error_message       text,
  -- Identificador anonimo de sesion (uuid generado por el cliente).
  session_id          uuid,
  -- Metadatos NO sensibles de la foto, solo para debug (nunca el binario).
  photo_mime          text,
  photo_size_bytes    integer,
  created_at          timestamptz not null default now(),
  completed_at        timestamptz
);

create index idx_tryon_store_created on try_on_requests (store_id, created_at desc);
create index idx_tryon_garment        on try_on_requests (garment_id);
create index idx_tryon_status         on try_on_requests (status);

-- =============================================================================
-- analytics_events: eventos del funnel (append-only).
-- metadata (jsonb) SOLO para datos NO sensibles. NUNCA guardar: nombre, email,
-- telefono, IP cruda, datos biometricos, imagenes ni info identificatoria del
-- usuario final. La validacion del contenido se hace en frontend/backend.
-- =============================================================================
create table analytics_events (
  id                bigint generated always as identity primary key,
  store_id          uuid references stores(id) on delete set null,
  garment_id        uuid references garments(id) on delete set null,
  try_on_request_id uuid references try_on_requests(id) on delete set null,
  session_id        uuid not null,
  event_type        text not null check (event_type in (
                      'landing_viewed','demo_viewed','garment_viewed','try_on_opened',
                      'photo_selected','generation_started','generation_succeeded',
                      'generation_failed','whatsapp_clicked')),
  -- Solo datos no sensibles (ej: { "step": 2, "duration_ms": 1800 }).
  metadata jsonb not null default '{}'::jsonb,
  created_at        timestamptz not null default now()
);

create index idx_events_store_created on analytics_events (store_id, created_at);
create index idx_events_type_created  on analytics_events (event_type, created_at);
create index idx_events_session       on analytics_events (session_id);

-- =============================================================================
-- RLS (Row Level Security)
-- =============================================================================
alter table stores            enable row level security;
alter table garments          enable row level security;
alter table try_on_requests   enable row level security;
alter table analytics_events  enable row level security;

-- stores: lectura publica solo de tiendas activas. Escritura solo service_role
-- (el rol service_role bypassa RLS; no se definen policies de write para anon).
create policy "stores_public_read"
  on stores for select
  to anon, authenticated
  using (is_active = true);

-- garments: lectura publica solo de prendas activas. Escritura via backend.
create policy "garments_public_read"
  on garments for select
  to anon, authenticated
  using (
  is_active = true
  and exists (
    select 1
    from stores
    where stores.id = garments.store_id
      and stores.is_active = true
  )
);

-- try_on_requests: sin acceso para anon/authenticated. Las escribe y lee el
-- backend con service_role (que bypassa RLS). RLS habilitado sin policies => denegado.

-- analytics_events: para el MVP se acepta INSERT anonimo (los primeros eventos
-- del funnel ocurren antes de tocar el backend). anon puede INSERT pero NO SELECT.
-- event_type esta limitado por el CHECK de la columna.
create policy "analytics_anon_insert"
  on analytics_events for insert
  to anon, authenticated
  with check (true);
-- (No se define policy de SELECT => anon/authenticated no pueden leer eventos.)

-- =============================================================================
-- Storage buckets
--   garments        -> publico (imagenes de prendas, persistentes)
--   try-on-results  -> PRIVADO (resultados; pueden contener imagen de la persona)
--   (NO existe bucket para fotos originales: nunca se persisten)
-- =============================================================================
insert into storage.buckets (id, name, public)
values ('garments', 'garments', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('try-on-results', 'try-on-results', false)
on conflict (id) do nothing;

-- Lectura publica de objetos del bucket de prendas.
create policy "garments_objects_public_read"
  on storage.objects for select
  to anon, authenticated
  using (bucket_id = 'garments');

-- Bucket try-on-results: privado. Sin policies para anon => acceso solo via
-- URL firmada generada por el backend (service_role). Escrituras: service_role.
