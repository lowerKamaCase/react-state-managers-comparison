import type { CarsQuery } from '@/shared/types/domain';

export function queryStringForCars(query: CarsQuery): string {
  const params = new URLSearchParams();
  params.set('page', String(query.page));
  params.set('pageSize', String(Math.min(100, Math.max(1, query.pageSize))));
  params.set('sortBy', query.sortBy);
  params.set('order', query.order);
  for (const [key, value] of Object.entries(query.filters)) {
    if (value !== '') params.set(key, value);
  }
  return params.toString();
}
