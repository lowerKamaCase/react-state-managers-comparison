export const BODY_TYPES = [
  'SEDAN',
  'SUV',
  'HATCHBACK',
  'COUPE',
  'WAGON',
  'PICKUP',
  'VAN',
  'CONVERTIBLE',
] as const;

export type BodyType = (typeof BODY_TYPES)[number];
export type SortField = 'price' | 'year' | 'mileage' | 'createdAt' | 'brand';
export type SortOrder = 'asc' | 'desc';
export type PreparationTaskStatus = 'OPEN' | 'DONE';

export type Car = {
  id: string;
  brand: string;
  model: string;
  year: number;
  price: number;
  mileage: number;
  color: string;
  bodyType: BodyType;
  createdAt: string;
  updatedAt: string;
};

export type PreparationProgress = { done: number; total: number };
export type CarListItem = Car & { preparation: PreparationProgress };

export type CarsPagination = {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export type CarsPageResponse = {
  data: CarListItem[];
  pagination: CarsPagination;
};

export type CarFilters = {
  search: string;
  brand: string;
  bodyType: BodyType | '';
  color: string;
  minYear: string;
  maxYear: string;
  minPrice: string;
  maxPrice: string;
};

export type CarsQuery = {
  filters: CarFilters;
  page: number;
  pageSize: number;
  sortBy: SortField;
  order: SortOrder;
};

export type CarInput = Omit<Car, 'id' | 'createdAt' | 'updatedAt'>;
export type CarFormInput = Omit<CarInput, 'mileage'> & { mileage: number };

export type PreparationTask = {
  id: string;
  carId: string;
  title: string;
  status: PreparationTaskStatus;
  createdAt: string;
  updatedAt: string;
};

export const defaultFilters: CarFilters = {
  search: '',
  brand: '',
  bodyType: '',
  color: '',
  minYear: '',
  maxYear: '',
  minPrice: '',
  maxPrice: '',
};

export const defaultCarsQuery: CarsQuery = {
  filters: defaultFilters,
  page: 1,
  pageSize: 20,
  sortBy: 'createdAt',
  order: 'desc',
};

export function toCreateInput(car: Car | CarListItem): CarInput {
  return {
    brand: car.brand,
    model: car.model,
    year: car.year,
    price: car.price,
    mileage: car.mileage,
    color: car.color,
    bodyType: car.bodyType,
  };
}

export function emptyCarInput(): CarFormInput {
  return {
    brand: '',
    model: '',
    year: new Date().getFullYear(),
    price: 0,
    mileage: 0,
    color: '',
    bodyType: 'SEDAN',
  };
}
