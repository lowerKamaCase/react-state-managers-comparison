import { queryStringForCars } from './query';
import type {
  CarsPageResponse,
  CarInput,
  PreparationTask,
  PreparationTaskStatus,
  CarsQuery,
  CarsPagination,
  CarListItem,
} from '@/shared/types/domain';

export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status = 0) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

type RequestInitWithBody = Omit<RequestInit, 'body'> & { body?: unknown };

async function requestJson<T>(
  url: string,
  init: RequestInitWithBody = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  let body: BodyInit | undefined;
  if (init.body !== undefined) {
    headers.set('content-type', 'application/json');
    body = JSON.stringify(init.body);
  }
  const response = await fetch(url, { ...init, headers, body });
  if (!response.ok) {
    let detail = '';
    try {
      const payload = (await response.json()) as {
        message?: string | string[];
      };
      detail = Array.isArray(payload.message)
        ? payload.message.join(', ')
        : (payload.message ?? '');
    } catch {
      /* use the status text below */
    }
    throw new ApiError(
      detail || `Request failed (${response.status})`,
      response.status,
    );
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

async function requestCars(
  url: string,
  init: RequestInit,
): Promise<CarsPageResponse> {
  const response = await requestJson<{
    data: CarListItem[];
    meta: CarsPagination;
  }>(url, init);
  return { data: response.data, pagination: response.meta };
}

export const browserApi = {
  getCars: (query: CarsQuery, signal?: AbortSignal) =>
    requestCars(`/api/backend/cars?${queryStringForCars(query)}`, {
      signal,
      cache: 'no-store',
    }),
  createCar: (input: CarInput) =>
    requestJson('/api/backend/cars', { method: 'POST', body: input }),
  updateCar: (id: string, input: Partial<CarInput>) =>
    requestJson(`/api/backend/cars/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: input,
    }),
  deleteCar: (id: string) =>
    requestJson<void>(`/api/backend/cars/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  getTasks: (carId: string, signal?: AbortSignal) =>
    requestJson<PreparationTask[]>(
      `/api/backend/cars/${encodeURIComponent(carId)}/preparation-tasks`,
      { signal, cache: 'no-store' },
    ),
  createTask: (carId: string, title: string) =>
    requestJson<PreparationTask>(
      `/api/backend/cars/${encodeURIComponent(carId)}/preparation-tasks`,
      { method: 'POST', body: { title } },
    ),
  updateTask: (carId: string, taskId: string, status: PreparationTaskStatus) =>
    requestJson<PreparationTask>(
      `/api/backend/cars/${encodeURIComponent(carId)}/preparation-tasks/${encodeURIComponent(taskId)}`,
      { method: 'PATCH', body: { status } },
    ),
};

export async function getInitialCars(
  query: CarsQuery,
): Promise<CarsPageResponse> {
  const baseUrl = process.env.API_BASE_URL ?? 'http://127.0.0.1:3101/api';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8_000);
  try {
    return await requestCars(
      `${baseUrl.replace(/\/$/, '')}/cars?${queryStringForCars(query)}`,
      { cache: 'no-store', signal: controller.signal },
    );
  } finally {
    clearTimeout(timer);
  }
}
