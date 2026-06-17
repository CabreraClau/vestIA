import type { Garment } from '@/domain/garment/Garment';
import type { TryOnResult } from '@/domain/try-on/TryOnResult';
import { Button } from '@/shared/components/Button';
import { buildWhatsAppLink } from '@/shared/config/contact';

interface TryOnResultStepProps {
  garment: Garment;
  result: TryOnResult;
  onTryAnother: () => void;
}

export function TryOnResultStep({ garment, result, onTryAnother }: TryOnResultStepProps) {
  const whatsappLink = buildWhatsAppLink(
    `Hola, probé "${garment.name}" en el probador virtual de MiVestimenta y quiero más información.`,
  );

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-2xl bg-sand-100">
        <img
          src={result.resultImageUrl ?? garment.imageUrl}
          alt={`Resultado simulado de cómo te quedaría ${garment.name}`}
          className="max-h-[55vh] w-full object-contain"
        />
      </div>

      <div className="rounded-xl bg-accent/10 px-4 py-3 text-center">
        <p className="text-sm font-medium text-ink">{result.message}</p>
      </div>

      <div className="flex flex-col gap-3">
        <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="block">
          <Button variant="primary" fullWidth size="lg">
            Consultar por WhatsApp
          </Button>
        </a>
        <Button variant="secondary" fullWidth onClick={onTryAnother}>
          Probar otra prenda
        </Button>
      </div>
    </div>
  );
}
