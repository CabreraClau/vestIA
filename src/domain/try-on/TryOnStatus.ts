/**
 * Estados posibles del flujo de prueba virtual.
 *
 * En esta etapa NO hay subida real al servidor, por eso usamos
 * `photo-selected` (la foto fue elegida localmente) en lugar de `uploading`.
 *
 * - idle:           aún no se seleccionó foto
 * - photo-selected: hay una foto válida lista para generar
 * - generating:     el servicio está procesando la prueba virtual
 * - success:        hay un resultado disponible
 * - error:          ocurrió un error al generar
 */
export type TryOnStatus =
  | 'idle'
  | 'photo-selected'
  | 'generating'
  | 'success'
  | 'error';
