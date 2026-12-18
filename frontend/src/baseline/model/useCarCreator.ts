'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  defaultCarsQuery,
  type CarInput,
  type CarListItem,
  type CarsPageResponse,
  type CarsQuery,
} from '@/shared/types/domain';

type Options = {
  createCar: (input: CarInput) => Promise<unknown>;
  getCars: (
    query: CarsQuery,
    signal?: AbortSignal,
  ) => Promise<CarsPageResponse>;
  onSuccess: () => void;
};

export function useCarCreator({ createCar, getCars, onSuccess }: Options) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [templates, setTemplates] = useState<CarListItem[]>([]);
  const [templateSearch, setTemplateSearch] = useState('');
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templatesError, setTemplatesError] = useState<string | null>(null);
  const pending = useRef(false);
  const submit = async (input: CarInput) => {
    if (pending.current) return;
    pending.current = true;
    setSubmitting(true);
    setError(null);
    try {
      await createCar(input);
      onSuccess();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not create car');
    } finally {
      pending.current = false;
      setSubmitting(false);
    }
  };
  const [retry, setRetry] = useState(0);
  const retryTemplates = useCallback(() => setRetry((value) => value + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    setTemplatesLoading(true);
    setTemplatesError(null);
    const timer = setTimeout(async () => {
      try {
        const result = await getCars(
          {
            ...defaultCarsQuery,
            pageSize: 100,
            filters: { ...defaultCarsQuery.filters, search: templateSearch },
          },
          controller.signal,
        );
        if (active) setTemplates(result.data);
      } catch (cause) {
        if (active)
          setTemplatesError(
            cause instanceof Error ? cause.message : 'Could not search cars',
          );
      } finally {
        if (active) setTemplatesLoading(false);
      }
    }, 200);
    return () => {
      active = false;
      clearTimeout(timer);
      controller.abort();
    };
  }, [templateSearch, getCars, retry]);
  return {
    submit,
    submitting,
    error,
    templates,
    templateSearch,
    templatesLoading,
    templatesError,
    searchTemplates: setTemplateSearch,
    retryTemplates,
  };
}
