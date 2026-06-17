import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { Section } from '@/shared/components/Section';
import { Button } from '@/shared/components/Button';
import { ErrorBoundary } from '@/shared/components/ErrorBoundary';
import { buildWhatsAppLink } from '@/shared/config/contact';
import { GarmentPreviewFallback } from './GarmentPreviewFallback';

// El 3D se carga de forma diferida y aislada: si falla o tarda, mostramos el fallback.
const ThreeGarmentPreview = lazy(() => import('./ThreeGarmentPreview'));

export function HeroSection() {
  return (
    <Section className="pt-12 sm:pt-16" containerClassName="grid items-center gap-10 lg:grid-cols-2">
      <div className="space-y-6 text-center lg:text-left animate-fade-in">
        <span className="inline-block rounded-full bg-ink/5 px-4 py-1.5 text-xs font-semibold uppercase tracking-wide text-ink/70">
          MiVestimenta
        </span>
        <h1 className="text-4xl font-extrabold leading-tight text-ink sm:text-5xl">
          Probador virtual con IA para tiendas de ropa online
        </h1>
        <p className="mx-auto max-w-xl text-lg text-ink/70 lg:mx-0">
          Ayudá a tus clientes a comprar con más confianza mostrando cómo les quedaría una
          prenda antes de pagar.
        </p>
        <div className="flex flex-col items-center gap-3 sm:flex-row lg:justify-start">
          <Link to="/demo">
            <Button variant="primary" size="lg">
              Ver demo
            </Button>
          </Link>
          <a
            href={buildWhatsAppLink()}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button variant="secondary" size="lg">
              Contactar por WhatsApp
            </Button>
          </a>
        </div>
      </div>

      <div className="mx-auto aspect-square w-full max-w-md">
        <ErrorBoundary fallback={<GarmentPreviewFallback />}>
          <Suspense fallback={<GarmentPreviewFallback />}>
            <ThreeGarmentPreview />
          </Suspense>
        </ErrorBoundary>
      </div>
    </Section>
  );
}
