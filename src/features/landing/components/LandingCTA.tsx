import { Link } from 'react-router-dom';
import { Section } from '@/shared/components/Section';
import { Button } from '@/shared/components/Button';
import { buildWhatsAppLink } from '@/shared/config/contact';

export function LandingCTA() {
  return (
    <Section>
      <div className="rounded-3xl bg-ink px-6 py-14 text-center text-sand-50 sm:px-12">
        <h2 className="mx-auto max-w-2xl text-3xl font-bold sm:text-4xl">
          Probá la demo y mostrásela a tus clientes
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-sand-200">
          Viví la experiencia del probador virtual en menos de un minuto, o escribinos para
          llevarlo a tu tienda.
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link to="/demo">
            <Button variant="secondary" size="lg">
              Ver demo
            </Button>
          </Link>
          <a href={buildWhatsAppLink()} target="_blank" rel="noopener noreferrer">
            <Button variant="ghost" size="lg" className="text-sand-50 hover:bg-white/10">
              Consultar por WhatsApp
            </Button>
          </a>
        </div>
      </div>
    </Section>
  );
}
