---
name: Backend Supabase service_role
overview: Conectar solo el backend Express con Supabase via service_role para leer stores/garments reales, registrar try_on_requests y analytics_events del funnel, manteniendo la IA mock y un fallback automatico a mock puro cuando Supabase no este configurado. Sin IA real, sin auth, sin tocar el frontend mas alla de enviar sessionId.
todos:
  - id: dep
    content: Agregar @supabase/supabase-js y script seed:demo en package.json; actualizar .env.example con vars Supabase
    status: pending
  - id: env
    content: Extender server/shared/config/env.ts con supabaseUrl, serviceRoleKey, buckets e isSupabaseConfigured()
    status: pending
  - id: client
    content: Crear SupabaseAdminClient (singleton backend-only, null si no configurado)
    status: pending
  - id: domain
    content: Crear tipos de dominio Store, Garment y AnalyticsEvent (con union de eventType) en server/domain
    status: pending
  - id: repos
    content: Crear StoreRepository, GarmentRepository, TryOnRequestRepository y AnalyticsEventRepository
    status: pending
  - id: usecases
    content: Crear GetStoreGarmentsUseCase y TrackAnalyticsEventUseCase; modificar GenerateTryOnUseCase para persistir y devolver requestId real
    status: pending
  - id: controllers-routes
    content: Crear GarmentController/AnalyticsController + garmentRoutes/analyticsRoutes; modificar TryOnController (sessionId) y montar todo en server.ts con express.json()
    status: pending
  - id: frontend
    content: Crear helper getAnonymousSessionId y enviar sessionId desde BackendTryOnService (sin tocar la interfaz)
    status: pending
  - id: seed
    content: Crear server/scripts/seedDemoData.ts idempotente (1 tienda + 3 prendas)
    status: pending
  - id: verify
    content: Correr npm run check:server y npm run build; documentar pruebas de endpoints y verificacion en Supabase
    status: pending
isProject: false
---

# Conectar backend con Supabase (service_role) — incremental, IA mock

## Principio rector
Supabase es **opcional**. Si faltan `SUPABASE_URL` o `SUPABASE_SERVICE_ROLE_KEY`, el backend funciona como hoy (mock puro, sin tocar Supabase). Si estan configurados, se activan repos y persistencia. La `service_role` vive SOLO en `server/`.

## 1. Archivos que voy a CREAR

Backend:
- `server/infrastructure/database/SupabaseAdminClient.ts` — singleton del cliente admin (o `null` si no hay config).
- `server/infrastructure/database/repositories/StoreRepository.ts`
- `server/infrastructure/database/repositories/GarmentRepository.ts`
- `server/infrastructure/database/repositories/TryOnRequestRepository.ts`
- `server/infrastructure/database/repositories/AnalyticsEventRepository.ts`
- `server/application/use-cases/GetStoreGarmentsUseCase.ts`
- `server/application/use-cases/TrackAnalyticsEventUseCase.ts`
- `server/controllers/GarmentController.ts`
- `server/controllers/AnalyticsController.ts`
- `server/routes/garmentRoutes.ts`
- `server/routes/analyticsRoutes.ts`
- `server/scripts/seedDemoData.ts`
- Tipos de dominio livianos: `server/domain/store/Store.ts`, `server/domain/garment/Garment.ts`, `server/domain/analytics/AnalyticsEvent.ts` (incluye union `AnalyticsEventType` con los 9 valores).

Frontend (cambio minimo, decision tomada):
- `src/shared/session/anonymousSession.ts` — `getAnonymousSessionId()` con `localStorage` + `crypto.randomUUID()`.

## 2. Archivos que voy a MODIFICAR
- `[server/shared/config/env.ts](server/shared/config/env.ts)` — agregar `supabaseUrl`, `supabaseServiceRoleKey`, `garmentsBucket`, `resultsBucket` y `isSupabaseConfigured()`.
- `[server/server.ts](server/server.ts)` — `app.use(express.json())`; crear cliente Supabase (o null); instanciar repos + use cases condicionalmente; montar `garmentRoutes` y `analyticsRoutes`; mantener `createAiImageProvider()` (sigue mock).
- `[server/application/use-cases/GenerateTryOnUseCase.ts](server/application/use-cases/GenerateTryOnUseCase.ts)` — orquestar persistencia (crear/actualizar try_on_request + analytics) cuando hay repos; devolver `requestId` real.
- `[server/controllers/TryOnController.ts](server/controllers/TryOnController.ts)` — leer `sessionId` de `req.body`; usar el `requestId` que devuelve el use case.
- `[server/domain/try-on/TryOnRequest.ts](server/domain/try-on/TryOnRequest.ts)` — agregar `sessionId?: string`.
- `[package.json](package.json)` — dependencia `@supabase/supabase-js` y script `"seed:demo": "tsx server/scripts/seedDemoData.ts"`.
- `[.env.example](.env.example)` — nuevas variables Supabase con aviso de seguridad.
- `[src/services/try-on/BackendTryOnService.ts](src/services/try-on/BackendTryOnService.ts)` — adjuntar `sessionId` al `FormData` (sin cambiar la interfaz `TryOnService`).

`tryOnRoutes.ts` casi no cambia: `sessionId` es un campo de texto del multipart y llega por `req.body` tras multer.

## 3. Como el backend usa service_role sin exponerla
- Se lee solo desde `process.env` en `env.ts` (backend). Nunca con prefijo `VITE_`, asi Vite no la inyecta al bundle.
- `SupabaseAdminClient` se importa solo desde `server/`; jamas desde `src/`.
- Cliente creado con `createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } })`.
- El frontend nunca instala ni importa `@supabase/supabase-js`.

## 4. Lectura de prendas desde Supabase
`GET /api/stores/:storeSlug/garments`:

```mermaid
flowchart LR
  Req["GET /stores/:slug/garments"] --> Ctrl[GarmentController]
  Ctrl --> UC[GetStoreGarmentsUseCase]
  UC --> SR[StoreRepository.findBySlug]
  UC --> GR[GarmentRepository.listActiveByStoreId]
  GR --> URL["getPublicUrl(image_path) bucket garments"]
  UC --> DTO["JSON: id, storeId, name, category, color, description, imageUrl, sortOrder"]
```
- `StoreRepository.findBySlug` filtra `is_active = true`; si no existe -> 404 seguro.
- `GarmentRepository.listActiveByStoreId(storeId)` filtra `is_active = true`, ordena por `sort_order`.
- `image_path` se convierte a URL publica del bucket `garments` (`storage.from(bucket).getPublicUrl`).

## 5. Registro de try_on_requests
Flujo de `POST /api/try-on` (con Supabase configurado):
1. Validar `userPhoto`, `garmentId`, `garmentImageUrl`, `optionalPrompt`, `sessionId?` (como hoy).
2. `GarmentRepository.findById(garmentId)` para obtener `store_id` (y `garment_id`). Si no existe -> error seguro.
3. `TryOnRequestRepository.create` con `status: 'processing'`, `provider: 'mock'`, `provider_model: 'mock'`, `store_id`, `garment_id`, `session_id?`, `photo_mime`, `photo_size_bytes`. NUNCA el buffer.
4. Ejecutar `MockAiImageProvider`.
5. Exito -> `markSucceeded(id, { result_image_path: null, completed_at: now })` + analytics `generation_succeeded`. (El mock no genera archivo real -> `result_image_path` queda `null`; `resultImageUrl` de respuesta = `garmentImageUrl`).
6. Fallo -> `markFailed(id, { error_message seguro, completed_at: now })` + analytics `generation_failed`.
7. Responder `{ requestId, status, resultImageUrl, message }` donde **`requestId` = id real de `try_on_requests`**.

Sin Supabase configurado: se omite 2-3-5-6, `requestId = createRequestId()`, comportamiento mock identico al actual.
Si Supabase esta configurado pero falla: error seguro (sin detalles internos), no se rompe la respuesta al frontend.

## 6. Registro de analytics_events
`POST /api/analytics/events` (requiere `express.json()`):
- Body: `storeId?`, `garmentId?`, `tryOnRequestId?`, `sessionId` (obligatorio), `eventType` (obligatorio), `metadata?`.
- `TrackAnalyticsEventUseCase` valida `eventType` contra los 9 valores permitidos y valida que `metadata` sea objeto plano sin claves sensibles (denylist: `name`, `email`, `phone`, `telefono`, `ip`, `image`, `photo`, `foto`, etc.). Si hay clave sensible -> rechazo seguro.
- `AnalyticsEventRepository.insert(...)` (solo INSERT; nunca SELECT publico).
- Respuesta `{ status: "success" }` o error seguro.
- Sin Supabase configurado: no-op que igual responde `success` (la instrumentacion del frontend nunca rompe). Se documenta.

Internamente, los `generation_succeeded` / `generation_failed` del try-on se registran desde el backend con el `try_on_request_id` real.

## 7. Fuera de alcance (no se toca)
- IA real (sigue `MockAiImageProvider`; `ExternalAiImageProvider` queda como esta).
- Auth, pagos, creditos, suscripciones, panel admin, usuarios finales.
- Frontend directo a Supabase / `@supabase/supabase-js` en `src/`.
- Pantallas grandes del frontend (solo `BackendTryOnService` + helper de sesion).
- Guardado de fotos originales o buffers; logging de imagenes/datos sensibles.

## Variables de entorno (backend) — se agregan a `.env.example`
```
# --- Supabase (solo backend; NUNCA en el frontend) ---
SUPABASE_URL=
# SECRETO: jamas exponer al navegador ni usar prefijo VITE_
SUPABASE_SERVICE_ROLE_KEY=
SUPABASE_GARMENTS_BUCKET=garments
SUPABASE_RESULTS_BUCKET=try-on-results
```

## Seed idempotente
`server/scripts/seedDemoData.ts` (`npm run seed:demo`): crea tienda demo por `slug` si no existe y 3 prendas demo asociadas (categorias `remera`/`buzo`/`campera`), sin borrar nada, idempotente por checks previos.

## Verificacion post-implementacion
- `npm run check:server` y `npm run build` deben pasar.
- Configurar `.env` con `SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`.
- `npm run seed:demo` para datos demo.
- `npm run dev:server` (sigue mock para IA).
- Probar `GET /api/stores/:storeSlug/garments` (curl/navegador).
- Probar `POST /api/try-on` (multipart) y verificar fila en `try_on_requests` y evento en `analytics_events` en Supabase.

## Notas de compatibilidad
- Sin `.env` Supabase: backend = mock puro (no rompe `dev:server`).
- `@supabase/supabase-js` solo en deps del backend; frontend sin cambios de dependencias.