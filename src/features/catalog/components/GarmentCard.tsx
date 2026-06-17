import type { Garment } from '@/domain/garment/Garment';
import { Card } from '@/shared/components/Card';
import { Button } from '@/shared/components/Button';

interface GarmentCardProps {
  garment: Garment;
  onTryOn: (garment: Garment) => void;
}

export function GarmentCard({ garment, onTryOn }: GarmentCardProps) {
  return (
    <Card className="group flex flex-col hover:shadow-lg">
      <div className="relative aspect-[3/4] overflow-hidden bg-sand-100">
        <img
          src={garment.imageUrl}
          alt={`${garment.name} — ${garment.type} color ${garment.color}`}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
        />
        <span className="absolute left-3 top-3 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-ink shadow-sm">
          {garment.type}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="space-y-1">
          <h3 className="text-lg font-semibold text-ink">{garment.name}</h3>
          <p className="text-sm text-ink/60">Color: {garment.color}</p>
        </div>
        <p className="flex-1 text-sm leading-relaxed text-ink/70">{garment.description}</p>
        <Button
          variant="primary"
          fullWidth
          onClick={() => onTryOn(garment)}
          aria-label={`Probarme ${garment.name}`}
        >
          Probármelo
        </Button>
      </div>
    </Card>
  );
}
