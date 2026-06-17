import { Section } from '@/shared/components/Section';

export function ProblemSection() {
  return (
    <Section className="bg-white">
      <div className="mx-auto max-w-3xl space-y-5 text-center">
        <h2 className="text-3xl font-bold text-ink">La duda que frena la compra</h2>
        <p className="text-lg leading-relaxed text-ink/70">
          Comprar ropa online siempre deja la misma pregunta: <span className="font-semibold text-ink">“¿cómo me va a quedar?”</span>{' '}
          No se puede tocar la tela, no hay probador, y la foto de catálogo está en otro
          cuerpo. Esa incertidumbre genera dudas, consultas sin cerrar y devoluciones.
        </p>
      </div>
    </Section>
  );
}
