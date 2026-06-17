import type { Garment } from '@/domain/garment/Garment';
import { Modal } from '@/shared/components/Modal';
import { TryOnFlow } from './TryOnFlow';

interface TryOnModalProps {
  garment: Garment | null;
  isOpen: boolean;
  onClose: () => void;
}

export function TryOnModal({ garment, isOpen, onClose }: TryOnModalProps) {
  return (
    <Modal isOpen={isOpen && !!garment} onClose={onClose} title="Probador virtual">
      {garment && <TryOnFlow key={garment.id} garment={garment} />}
    </Modal>
  );
}
