'use client';

import { useState } from 'react';
import { CarFormDialog } from '@/shared/ui/CarFormDialog';
import {
  toCreateInput,
  type CarFormInput,
  type CarListItem,
} from '@/shared/types/domain';
import { useCarEditor } from '@/baseline/model/useCarEditor';

export function CarEditor({
  car,
  updateCar,
  onClose,
  onSuccess,
}: {
  car: CarListItem;
  updateCar: (id: string, input: CarFormInput) => Promise<unknown>;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const editor = useCarEditor({ updateCar, onSuccess });
  const [value, setValue] = useState(() => toCreateInput(car));
  return (
    <CarFormDialog
      open
      title="Edit car"
      value={value}
      onChange={setValue}
      submitting={editor.submitting}
      error={editor.error}
      onClose={onClose}
      onSubmit={(input) => editor.submit(car.id, input)}
    />
  );
}
