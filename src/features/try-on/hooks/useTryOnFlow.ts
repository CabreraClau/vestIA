import { useCallback, useEffect, useRef, useState } from 'react';
import type { Garment } from '@/domain/garment/Garment';
import type { TryOnResult } from '@/domain/try-on/TryOnResult';
import type { TryOnStatus } from '@/domain/try-on/TryOnStatus';
import { tryOnService } from '@/services/try-on/tryOnServiceInstance';

const ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_SIZE_MB = 10;

interface UseTryOnFlowResult {
  status: TryOnStatus;
  previewUrl: string | null;
  result: TryOnResult | null;
  errorMessage: string | null;
  selectPhoto: (file: File | null) => void;
  submit: (garment: Garment) => Promise<void>;
  reset: () => void;
}

/**
 * Capa de aplicación: orquesta el flujo de prueba virtual.
 *
 * Responsabilidades:
 * - Validar la foto seleccionada localmente.
 * - Generar y liberar (revokeObjectURL) la preview local de la foto.
 * - Coordinar la llamada al `TryOnService` (interfaz, no implementación).
 * - Exponer estados claros para la UI: idle / photo-selected / generating / success / error.
 *
 * NO contiene JSX ni conoce detalles visuales.
 */
export function useTryOnFlow(): UseTryOnFlowResult {
  const [status, setStatus] = useState<TryOnStatus>('idle');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [result, setResult] = useState<TryOnResult | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Mantenemos la URL actual en una ref para poder revocarla sin recrear callbacks.
  const previewUrlRef = useRef<string | null>(null);

  const revokePreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
  }, []);

  const selectPhoto = useCallback(
    (file: File | null) => {
      // Siempre liberamos la preview anterior antes de crear una nueva.
      revokePreview();

      if (!file) {
        setSelectedFile(null);
        setPreviewUrl(null);
        setStatus('idle');
        setErrorMessage(null);
        return;
      }

      // Errores de validación: se muestran inline en el paso de subida,
      // NO usamos el estado 'error' (reservado para fallos de generación).
      if (!ACCEPTED_TYPES.includes(file.type)) {
        setSelectedFile(null);
        setPreviewUrl(null);
        setStatus('idle');
        setErrorMessage('Formato no soportado. Subí una imagen JPG, PNG o WEBP.');
        return;
      }

      if (file.size > MAX_SIZE_MB * 1024 * 1024) {
        setSelectedFile(null);
        setPreviewUrl(null);
        setStatus('idle');
        setErrorMessage(`La imagen es muy pesada (máx. ${MAX_SIZE_MB} MB).`);
        return;
      }

      const url = URL.createObjectURL(file);
      previewUrlRef.current = url;
      setPreviewUrl(url);
      setSelectedFile(file);
      setErrorMessage(null);
      setStatus('photo-selected');
    },
    [revokePreview],
  );

  const submit = useCallback(
    async (garment: Garment) => {
      if (!selectedFile) {
        setStatus('idle');
        setErrorMessage('Primero subí una foto para generar tu prueba virtual.');
        return;
      }

      setStatus('generating');
      setErrorMessage(null);

      try {
        const tryOnResult = await tryOnService.generateTryOnResult({
          userPhoto: selectedFile,
          garmentId: garment.id,
          garmentImageUrl: garment.imageUrl,
        });

        if (tryOnResult.status === 'error') {
          setStatus('error');
          setErrorMessage(tryOnResult.message);
          return;
        }

        setResult(tryOnResult);
        setStatus('success');
      } catch {
        setStatus('error');
        setErrorMessage('Ocurrió un error inesperado. Probá de nuevo en unos segundos.');
      }
    },
    [selectedFile],
  );

  const reset = useCallback(() => {
    revokePreview();
    setSelectedFile(null);
    setPreviewUrl(null);
    setResult(null);
    setErrorMessage(null);
    setStatus('idle');
  }, [revokePreview]);

  // Liberar memoria si el componente se desmonta con una preview activa.
  useEffect(() => revokePreview, [revokePreview]);

  return {
    status,
    previewUrl,
    result,
    errorMessage,
    selectPhoto,
    submit,
    reset,
  };
}
