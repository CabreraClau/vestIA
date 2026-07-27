# MiVestimenta

Probador virtual para tiendas de ropa. El usuario elige una prenda, sube una foto y puede obtener un resultado simulado o generado con FASHN v1.6 a través de fal.ai.

## Stack

- React, Vite y TypeScript
- Express y Multer
- Supabase opcional
- SDK oficial `@fal-ai/client` / FASHN v1.6 opcional
- Tailwind CSS

## Arrancar

```bash
npm install
npm run dev
```

En otra terminal:

```bash
npm run dev:server
```

## Activar la IA real

La integración queda en modo mock mientras `FAL_KEY` esté vacía. Para activarla, crear una clave con alcance de API en fal.ai y pegarla únicamente en `.env`:

```env
AI_PROVIDER=fal
FAL_KEY=pega_aqui_tu_clave_real
FAL_MODEL=fal-ai/fashn/tryon/v1.6
```

Reiniciar el backend después del cambio. Nunca usar un nombre con prefijo `VITE_` para la clave.

El backend usa `fal.subscribe` del SDK oficial, permite como máximo un POST facturable por intento e intenta cancelar la solicitud si supera el timeout total. El endpoint también limita solicitudes por IP y sesión y bloquea generaciones simultáneas de una misma sesión.

## Verificaciones

```bash
npm test
npm run check:server
npm run build
```

Las pruebas usan dobles locales; nunca llaman a fal.ai ni consumen créditos.

## Privacidad

En modo mock la foto permanece en el navegador. En modo backend con fal activo se transmite temporalmente a fal.ai/FASHN para generar el resultado. MiVestimenta no persiste la foto original. La integración solicita que fal no guarde los payloads de entrada/salida y pide el resultado inline en lugar de entregar al navegador una URL pública del proveedor.

Antes de habilitar el servicio para público general se debe publicar un aviso de privacidad adecuado a la jurisdicción y añadir un límite de gasto persistente. Los límites actuales viven en memoria y están pensados para una única instancia piloto.

## Arquitectura

El proyecto usa un monolito modular: presentación en `src/features`, dominio en `src/domain`, servicios intercambiables en `src/services`, y backend por controladores, casos de uso e infraestructura en `server`.
