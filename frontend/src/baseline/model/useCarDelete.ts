'use client';

import { useState } from 'react';

export function useCarDelete({
  deleteCar,
  onSuccess,
}: {
  deleteCar: (id: string) => Promise<unknown>;
  onSuccess: () => void;
}) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = async (id: string) => {
    setSubmitting(true);
    setError(null);
    try {
      await deleteCar(id);
      onSuccess();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete car');
    } finally {
      setSubmitting(false);
    }
  };
  return { submit, submitting, error };
}
