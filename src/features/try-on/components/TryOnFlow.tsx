import type { Garment } from '@/domain/garment/Garment';
import { Button } from '@/shared/components/Button';
import { useTryOnFlow } from '../hooks/useTryOnFlow';
import { PhotoUploadStep } from './PhotoUploadStep';
import { GeneratingStep } from './GeneratingStep';
import { TryOnResultStep } from './TryOnResultStep';

interface TryOnFlowProps {
  garment: Garment;
}

/**
 * Orquesta visualmente los pasos del flujo según el estado del hook.
 * Toda la lógica vive en useTryOnFlow; aquí solo decidimos qué paso mostrar.
 */
export function TryOnFlow({ garment }: TryOnFlowProps) {
  const { status, previewUrl, result, errorMessage, retryAfterMs, selectPhoto, submit, reset } =
    useTryOnFlow();

  if (status === 'generating') {
    return <GeneratingStep />;
  }

  if (status === 'success' && result) {
    return <TryOnResultStep garment={garment} result={result} onTryAnother={reset} />;
  }

  if (status === 'error') {
    return (
      <div className="space-y-5 py-6 text-center">
        <p className="text-base font-semibold text-ink">No pudimos generar tu prueba</p>
        <p role="alert" className="text-sm text-ink/70">
          {errorMessage ?? 'Ocurrió un error inesperado.'}
        </p>
        <div className="flex flex-col gap-3">
          <Button
            variant="primary"
            fullWidth
            disabled={retryAfterMs > 0}
            onClick={() => submit(garment)}
          >
            {retryAfterMs > 0
              ? `Reintentar en ${Math.ceil(retryAfterMs / 1_000)} s`
              : 'Reintentar'}
          </Button>
          <Button
            variant="secondary"
            fullWidth
            disabled={retryAfterMs > 0}
            onClick={reset}
          >
            Empezar de nuevo
          </Button>
        </div>
      </div>
    );
  }

  return (
    <PhotoUploadStep
      garment={garment}
      previewUrl={previewUrl}
      errorMessage={errorMessage}
      onSelectPhoto={selectPhoto}
      onSubmit={() => submit(garment)}
      canSubmit={status === 'photo-selected'}
    />
  );
}
