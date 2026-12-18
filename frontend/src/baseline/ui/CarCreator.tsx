'use client';

import { useEffect, useMemo, useState } from 'react';
import { CarFormDialog } from '@/shared/ui/CarFormDialog';
import { CarTemplateSelect } from '@/shared/ui/CarTemplateSelect';
import {
  emptyCarInput,
  toCreateInput,
  type CarInput,
  type CarListItem,
  type CarsPageResponse,
  type CarsQuery,
} from '@/shared/types/domain';
import { useCarCreator } from '@/baseline/model/useCarCreator';

type CarCreatorProps = {
  createCar: (input: CarInput) => Promise<unknown>;
  getCars: (
    query: CarsQuery,
    signal?: AbortSignal,
  ) => Promise<CarsPageResponse>;
  onClose: () => void;
  onSuccess: () => void;
};

export function CarCreator({
  createCar,
  getCars,
  onClose,
  onSuccess,
}: CarCreatorProps) {
  const creator = useCarCreator({ createCar, getCars, onSuccess });
  const [template, setTemplate] = useState<CarListItem | null>(null);
  const initialValue = useMemo(
    () => (template ? toCreateInput(template) : emptyCarInput()),
    [template],
  );
  const [value, setValue] = useState(initialValue);
  useEffect(() => {
    setValue(initialValue);
  }, [initialValue]);
  return (
    <CarFormDialog
      open
      title="Create car"
      value={value}
      onChange={setValue}
      submitting={creator.submitting}
      error={creator.error}
      onClose={onClose}
      onSubmit={creator.submit}
      template={
        <CarTemplateSelect
          items={creator.templates}
          value={template}
          search={creator.templateSearch}
          loading={creator.templatesLoading}
          error={creator.templatesError}
          onSearch={creator.searchTemplates}
          onSelect={setTemplate}
          onRetry={creator.retryTemplates}
        />
      }
    />
  );
}
