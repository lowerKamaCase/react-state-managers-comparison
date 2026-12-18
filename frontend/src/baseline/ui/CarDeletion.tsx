'use client';

import { DeleteConfirmDialog } from '@/shared/ui/DeleteConfirmDialog';
import { useCarDelete } from '@/baseline/model/useCarDelete';

type CarDeletionProps = {
  carId: string;
  carName: string;
  deleteCar: (id: string) => Promise<unknown>;
  onClose: () => void;
  onSuccess: () => void;
};

export function CarDeletion({
  carId,
  carName,
  deleteCar,
  onClose,
  onSuccess,
}: CarDeletionProps) {
  const model = useCarDelete({ deleteCar, onSuccess });
  return (
    <DeleteConfirmDialog
      open
      carName={carName}
      submitting={model.submitting}
      error={model.error}
      onClose={onClose}
      onConfirm={() => {
        if (!model.submitting) void model.submit(carId);
      }}
    />
  );
}
