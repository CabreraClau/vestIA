/**
 * Placeholder visual elegante para cuando el 3D no está disponible
 * (cargando, error, o si se elimina ThreeGarmentPreview).
 * No depende de Three.js.
 */
export function GarmentPreviewFallback() {
  return (
    <div className="relative h-full w-full overflow-hidden rounded-3xl bg-[length:200%_200%] bg-gradient-to-br from-accent via-accent-soft to-ink animate-gradient-shift">
      <div className="absolute inset-0 flex items-center justify-center">
        <div className="h-32 w-32 rounded-full bg-white/20 blur-2xl" aria-hidden="true" />
      </div>
      <div className="absolute bottom-5 left-5 right-5 text-sm font-medium text-white/90">
        Vista previa de prenda
      </div>
    </div>
  );
}
