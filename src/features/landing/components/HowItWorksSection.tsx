import { Section } from '@/shared/components/Section';

const steps = [
  {
    number: '1',
    title: 'Elegí una prenda',
    description: 'El cliente navega el catálogo y toca “Probármelo” en la prenda que le gusta.',
  },
  {
    number: '2',
    title: 'Subí una foto',
    description: 'Sube una foto suya desde el celular o la computadora, sin instalar nada.',
  },
  {
    number: '3',
    title: 'Mirá el resultado',
    description: 'En segundos ve una simulación de cómo le quedaría la prenda puesta.',
  },
];

export function HowItWorksSection() {
  return (
    <Section>
      <div className="mb-12 text-center">
        <h2 className="text-3xl font-bold text-ink">Cómo funciona</h2>
        <p className="mt-2 text-ink/60">Tres pasos simples, sin fricción.</p>
      </div>
      <ol className="grid gap-6 sm:grid-cols-3">
        {steps.map((step) => (
          <li
            key={step.number}
            className="rounded-2xl border border-ink/10 bg-white p-6 text-center"
          >
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-ink text-lg font-bold text-sand-50">
              {step.number}
            </div>
            <h3 className="mb-2 text-lg font-semibold text-ink">{step.title}</h3>
            <p className="text-sm leading-relaxed text-ink/70">{step.description}</p>
          </li>
        ))}
      </ol>
    </Section>
  );
}
