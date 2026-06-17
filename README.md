<<<<<<< HEAD
# MiVestimenta

Probador virtual con IA (simulada) para tiendas de ropa online. MVP frontend: el usuario elige una prenda, toca "Probármelo", sube una foto y ve un resultado simulado.

## Stack

- React + Vite + TypeScript
- Tailwind CSS
- React Router
- Three.js / React Three Fiber (solo para un detalle decorativo aislado)

## Arrancar

```bash
npm install
npm run dev
```

Build de producción:

```bash
npm run build
npm run preview
```

## Arquitectura: monolito modular en capas

```
src/
  app/        -> bootstrap de la app y routing
  pages/      -> pantallas (presentación)
  features/   -> módulos por dominio funcional (landing, catalog, try-on)
  domain/     -> tipos puros del negocio (Garment, TryOn*)
  services/   -> infraestructura (TryOnService + mock)
  shared/     -> componentes, config y utils reutilizables
```

- Presentación: `pages/`, `features/*/components/`, `shared/components/`.
- Aplicación: `features/try-on/hooks/useTryOnFlow.ts` (orquesta el flujo).
- Dominio: `domain/` (sin dependencias de React).
- Infraestructura: `services/` (mock intercambiable).

## Conectar IA real más adelante

La app depende de la interfaz `TryOnService`, nunca del mock directamente.

1. Crear `src/services/try-on/AiTryOnService.ts` que implemente `TryOnService`.
2. Cambiar una sola línea en [`src/services/try-on/tryOnServiceInstance.ts`](src/services/try-on/tryOnServiceInstance.ts):
   `export const tryOnService: TryOnService = new AiTryOnService(...)`.

No hace falta tocar pantallas ni el hook.

## Three.js aislado

Todo el 3D vive en `src/features/landing/components/ThreeGarmentPreview.tsx`, cargado con
`React.lazy` y envuelto en un `ErrorBoundary` + `Suspense` con un placeholder elegante.
Si se elimina ese archivo (y su uso en `HeroSection`), el resto de la app sigue funcionando.

## Contacto

El número/link de WhatsApp se centraliza en
[`src/shared/config/contact.ts`](src/shared/config/contact.ts). Actualizá `WHATSAPP_PHONE` ahí.

## Privacidad

En esta demo la foto **no se guarda ni se sube a ningún servidor**: se procesa solo en el
navegador (preview local con `URL.createObjectURL`, liberada con `URL.revokeObjectURL`).
=======
# vestIA
>>>>>>> a3f44fb8e4bc875e9c30f26933f59833313baaca
