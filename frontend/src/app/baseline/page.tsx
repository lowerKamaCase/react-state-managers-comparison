import { Container } from '@mui/material';
import { getInitialCars } from '@/shared/api/lib/api';
import { defaultCarsQuery, type CarsPageResponse } from '@/shared/types/domain';
import BaselineClient from './BaselineClient';

export const dynamic = 'force-dynamic';

export default async function BaselinePage() {
  let initialData: CarsPageResponse | null = null;
  let initialError: string | null = null;
  try {
    initialData = await getInitialCars(defaultCarsQuery);
  } catch (cause) {
    initialError =
      cause instanceof Error ? cause.message : 'Backend is unavailable';
  }
  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <BaselineClient initialData={initialData} initialError={initialError} />
    </Container>
  );
}
