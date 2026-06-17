import type { Garment } from '@/domain/garment/Garment';
import { GarmentCard } from './GarmentCard';

interface GarmentGridProps {
  garments: Garment[];
  onTryOn: (garment: Garment) => void;
}

export function GarmentGrid({ garments, onTryOn }: GarmentGridProps) {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {garments.map((garment) => (
        <GarmentCard key={garment.id} garment={garment} onTryOn={onTryOn} />
      ))}
    </div>
  );
}
