import { useState } from 'react';
import { Link } from 'react-router-dom';
import type { Garment } from '@/domain/garment/Garment';
import { Section } from '@/shared/components/Section';
import { GarmentGrid } from '@/features/catalog/components/GarmentGrid';
import { demoGarments } from '@/features/catalog/data/demoGarments';
import { TryOnModal } from '@/features/try-on/components/TryOnModal';

export function DemoPage() {
  const [selectedGarment, setSelectedGarment] = useState<Garment | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const handleTryOn = (garment: Garment) => {
    setSelectedGarment(garment);
    setIsModalOpen(true);
  };

  const handleClose = () => setIsModalOpen(false);

  return (
    <main>
      <Section className="pt-10">
        <div className="mb-10">
          <Link
            to="/"
            className="text-sm text-ink/60 underline-offset-2 hover:text-ink hover:underline"
          >
            ← Volver al inicio
          </Link>
          <h1 className="mt-4 text-3xl font-bold text-ink sm:text-4xl">Probá una prenda</h1>
          <p className="mt-2 max-w-xl text-ink/70">
            Elegí una prenda y tocá “Probármelo” para ver cómo te quedaría con el probador
            virtual.
          </p>
        </div>

        <GarmentGrid garments={demoGarments} onTryOn={handleTryOn} />
      </Section>

      <TryOnModal garment={selectedGarment} isOpen={isModalOpen} onClose={handleClose} />
    </main>
  );
}
