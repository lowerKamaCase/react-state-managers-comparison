'use client';

import { useState } from 'react';
import type { CarInput } from '@/shared/types/domain';

export function useCarEditor({
  updateCar,
  onSuccess,
}: {
  updateCar: (id: string, input: CarInput) => Promise<unknown>;
  onSuccess: () => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (id: string, input: CarInput) => {
    setSubmitting(true);
    setError(null);
    try {
      await updateCar(id, input);
      onSuccess();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update car');
    } finally {
      setSubmitting(false);
    }
  };
  return { submit, submitting, error };
}
