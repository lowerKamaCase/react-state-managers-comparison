'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  defaultCarsQuery,
  defaultFilters,
  type CarFilters,
  type CarsPageResponse,
  type CarsQuery,
  type SortField,
  type SortOrder,
} from '@/shared/types/domain';

type Options = {
  initialData: CarsPageResponse | null;
  initialError: string | null;
  getCars: (
    query: CarsQuery,
    signal?: AbortSignal,
  ) => Promise<CarsPageResponse>;
};

export function useCarsList({ initialData, initialError, getCars }: Options) {
  const [initialQuery] = useState<CarsQuery>(() => ({
    ...defaultCarsQuery,
    filters: { ...defaultFilters },
  }));
  const [query, setQuery] = useState(initialQuery);
  const [data, setData] = useState(initialData);
  const [error, setError] = useState(initialError);
  const [loading, setLoading] = useState(false);
  const requestId = useRef(0);
  const queryRef = useRef(query);
  const activeController = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    requestId.current += 1;
    activeController.current?.abort();
  }, []);
  const load = useCallback(
    async (params: CarsQuery) => {
      cancel();
      const id = requestId.current;
      const controller = new AbortController();
      activeController.current = controller;
      setLoading(true);
      setError(null);
      try {
        const result = await getCars(params, controller.signal);
        if (id !== requestId.current) return;
        if (params.page > 1 && result.pagination.totalPages < params.page) {
          const next = {
            ...params,
            page: Math.max(1, result.pagination.totalPages),
          };
          queryRef.current = next;
          setQuery(next);
        } else {
          setData(result);
        }
      } catch (cause) {
        if (id === requestId.current && !controller.signal.aborted) {
          setError(
            cause instanceof Error ? cause.message : 'Could not load cars',
          );
        }
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [cancel, getCars],
  );

  useEffect(() => {
    // The initial snapshot (including an initial error) already came from SSR.
    if (query !== initialQuery) void load(query);
    return cancel;
  }, [query, initialQuery, load, cancel]);

  const updateQuery = useCallback(
    (patch: Partial<CarsQuery>) => {
      cancel();
      const next = { ...queryRef.current, ...patch };
      queryRef.current = next;
      setQuery(next);
    },
    [cancel],
  );
  const updateFilters = useCallback(
    (patch: Partial<CarFilters>) => {
      updateQuery({
        page: 1,
        filters: { ...queryRef.current.filters, ...patch },
      });
    },
    [updateQuery],
  );
  const refetch = useCallback(() => load(queryRef.current), [load]);
  const setSort = useCallback(
    (sortBy: SortField, order: SortOrder) =>
      updateQuery({ sortBy, order, page: 1 }),
    [updateQuery],
  );
  return {
    data,
    query,
    pagination: data?.pagination,
    loading,
    error,
    refetch,
    updateQuery,
    updateFilters,
    setSort,
  };
}
