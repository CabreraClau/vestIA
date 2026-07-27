import { useId, useRef } from 'react';
import type { Garment } from '@/domain/garment/Garment';
import { Button } from '@/shared/components/Button';

interface PhotoUploadStepProps {
  garment: Garment;
  previewUrl: string | null;
  errorMessage: string | null;
  onSelectPhoto: (file: File | null) => void;
  onSubmit: () => void;
  canSubmit: boolean;
}

export function PhotoUploadStep({
  garment,
  previewUrl,
  errorMessage,
  onSelectPhoto,
  onSubmit,
  canSubmit,
}: PhotoUploadStepProps) {
  const usesBackend = import.meta.env.VITE_TRY_ON_MODE === 'backend';
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3 rounded-2xl bg-sand-100 p-3">
        <img
          src={garment.imageUrl}
          alt={`Prenda elegida: ${garment.name}`}
          className="h-16 w-14 rounded-lg object-cover"
        />
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-wide text-ink/50">Prenda elegida</p>
          <p className="truncate text-sm font-semibold text-ink">{garment.name}</p>
        </div>
      </div>

      <div>
        <label htmlFor={inputId} className="mb-2 block text-sm font-medium text-ink">
          Subí una foto tuya
        </label>

        <label
          htmlFor={inputId}
          className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-ink/20 bg-sand-50 px-4 py-8 text-center transition-colors hover:border-accent hover:bg-sand-100"
        >
          {previewUrl ? (
            <img
              src={previewUrl}
              alt="Vista previa de la foto que subiste"
              className="max-h-48 rounded-xl object-contain"
            />
          ) : (
            <>
              <span aria-hidden="true" className="text-3xl">
                +
              </span>
              <span className="text-sm font-medium text-ink">
                Tocá para elegir una imagen
              </span>
              <span className="text-xs text-ink/50">JPG, PNG o WEBP · máx. 10 MB</span>
            </>
          )}
        </label>

        <input
          ref={inputRef}
          id={inputId}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          onChange={(event) => onSelectPhoto(event.target.files?.[0] ?? null)}
        />

        {previewUrl && (
          <button
            type="button"
            onClick={() => {
              onSelectPhoto(null);
              if (inputRef.current) inputRef.current.value = '';
            }}
            className="mt-2 text-sm text-ink/60 underline-offset-2 hover:text-ink hover:underline"
          >
            Cambiar foto
          </button>
        )}
      </div>

      {errorMessage && (
        <p role="alert" className="text-sm font-medium text-red-600">
          {errorMessage}
        </p>
      )}

      <p className="rounded-xl bg-sand-100 px-4 py-3 text-xs leading-relaxed text-ink/60">
        {usesBackend
          ? 'Tu foto puede enviarse temporalmente al proveedor de IA para generar el resultado. MiVestimenta no guarda la foto original.'
          : 'En el modo demo tu foto no se guarda ni se sube a ningún servidor.'}
      </p>

      <Button variant="primary" fullWidth size="lg" disabled={!canSubmit} onClick={onSubmit}>
        Generar mi prueba virtual
      </Button>
    </div>
  );
}
