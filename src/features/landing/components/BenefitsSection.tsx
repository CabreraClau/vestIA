import { Section } from '@/shared/components/Section';

const benefits = [
  {
    title: 'Más confianza',
    description: 'Los clientes compran seguros de cómo les queda, no a ciegas.',
  },
  {
    title: 'Mejor experiencia',
    description: 'Una experiencia de compra moderna, memorable y a medida del cliente.',
  },
  {
    title: 'Diferenciación',
    description: 'Tu tienda se destaca de la competencia con una herramienta innovadora.',
  },
  {
    title: 'Consultas calificadas',
    description: 'Quien prueba una prenda y consulta llega con mucha más intención de compra.',
  },
];

export function BenefitsSection() {
  return (
    <Section className="bg-white">
      <div className="mb-12 text-center">
        <h2 className="text-3xl font-bold text-ink">Beneficios para tu tienda</h2>
      </div>
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {benefits.map((benefit) => (
          <div
            key={benefit.title}
            className="rounded-2xl bg-sand-50 p-6 transition-transform hover:-translate-y-1"
          >
            <h3 className="mb-2 text-lg font-semibold text-ink">{benefit.title}</h3>
            <p className="text-sm leading-relaxed text-ink/70">{benefit.description}</p>
          </div>
        ))}
      </div>
    </Section>
  );
}
