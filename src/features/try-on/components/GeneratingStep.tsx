export function GeneratingStep() {
  return (
    <div
      className="flex flex-col items-center justify-center gap-5 py-12 text-center"
      role="status"
      aria-live="polite"
    >
      <div
        className="h-12 w-12 animate-spin rounded-full border-4 border-ink/10 border-t-accent"
        aria-hidden="true"
      />
      <div className="space-y-1">
        <p className="text-base font-semibold text-ink">Generando tu prueba virtual…</p>
        <p className="text-sm text-ink/60">Esto toma solo unos segundos.</p>
      </div>
    </div>
  );
}
