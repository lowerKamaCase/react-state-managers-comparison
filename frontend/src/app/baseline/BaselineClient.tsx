'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import {
  Box,
  Button,
  Chip,
  Divider,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import { browserApi } from '@/shared/api/lib/api';
import { useCarsList } from '@/baseline/model/useCarsList';
import { CarCreator } from '@/baseline/ui/CarCreator';
import { CarEditor } from '@/baseline/ui/CarEditor';
import { CarDeletion } from '@/baseline/ui/CarDeletion';
import { CarPreparation } from '@/baseline/ui/CarPreparation';
import { CarsFilters } from '@/shared/ui/CarsFilters';
import { CarsTable } from '@/shared/ui/CarsTable';
import { RequestError } from '@/shared/ui/Feedback';
import {
  defaultFilters,
  type CarListItem,
  type CarsPageResponse,
} from '@/shared/types/domain';

const emptyRows: CarListItem[] = [];

export default function BaselineClient({
  initialData,
  initialError,
}: {
  initialData: CarsPageResponse | null;
  initialError: string | null;
}) {
  const list = useCarsList({
    initialData,
    initialError,
    getCars: browserApi.getCars,
  });
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<CarListItem | null>(null);
  const [deleting, setDeleting] = useState<CarListItem | null>(null);
  const [preparing, setPreparing] = useState<CarListItem | null>(null);
  const afterCreate = useCallback(() => {
    setCreating(false);
    void list.refetch();
  }, [list.refetch]);
  const afterEdit = useCallback(() => {
    setEditing(null);
    void list.refetch();
  }, [list.refetch]);
  const afterDelete = useCallback(() => {
    setDeleting(null);
    void list.refetch();
  }, [list.refetch]);
  const handlePageChange = useCallback(
    (page: number) => list.updateQuery({ page }),
    [list.updateQuery],
  );
  const handlePageSizeChange = useCallback(
    (pageSize: number) => list.updateQuery({ pageSize, page: 1 }),
    [list.updateQuery],
  );
  const resetFilters = useCallback(
    () => list.updateFilters(defaultFilters),
    [list.updateFilters],
  );

  return (
    <Stack spacing={2}>
      <Link href="/">← Comparison overview</Link>
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        spacing={2}
        sx={{ justifyContent: 'space-between', alignItems: { sm: 'center' } }}
      >
        <Box>
          <Typography variant="h4" component="h1">
            Cars catalog
          </Typography>
          <Typography color="text.secondary">React hooks baseline</Typography>
        </Box>
        <Button variant="contained" onClick={() => setCreating(true)}>
          Add car
        </Button>
      </Stack>
      <Paper sx={{ p: 2 }}>
        <Stack spacing={2}>
          <CarsFilters
            filters={list.query.filters}
            onChange={list.updateFilters}
            onReset={resetFilters}
          />
          <Divider />
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <Chip label={`${list.pagination?.total ?? 0} cars`} />
            <Typography variant="body2" color="text.secondary">
              Page {list.query.page} of {list.pagination?.totalPages || 1}
            </Typography>
          </Stack>
          {list.error ? (
            <RequestError message={list.error} onRetry={list.refetch} />
          ) : null}
          <CarsTable
            rows={list.data?.data ?? emptyRows}
            loading={list.loading}
            rowCount={list.pagination?.total ?? 0}
            page={list.query.page}
            pageSize={list.query.pageSize}
            sortBy={list.query.sortBy}
            order={list.query.order}
            onPageChange={handlePageChange}
            onPageSizeChange={handlePageSizeChange}
            onSortChange={list.setSort}
            onEdit={setEditing}
            onDelete={setDeleting}
            onTasks={setPreparing}
          />
        </Stack>
      </Paper>
      {creating ? (
        <CarCreator
          createCar={browserApi.createCar}
          getCars={browserApi.getCars}
          onClose={() => setCreating(false)}
          onSuccess={afterCreate}
        />
      ) : null}
      {editing ? (
        <CarEditor
          key={editing.id}
          car={editing}
          updateCar={browserApi.updateCar}
          onClose={() => setEditing(null)}
          onSuccess={afterEdit}
        />
      ) : null}
      {deleting ? (
        <CarDeletion
          carId={deleting.id}
          carName={`${deleting.brand} ${deleting.model}`}
          deleteCar={browserApi.deleteCar}
          onClose={() => setDeleting(null)}
          onSuccess={afterDelete}
        />
      ) : null}
      {preparing ? (
        <CarPreparation
          key={preparing.id}
          carId={preparing.id}
          carName={`${preparing.brand} ${preparing.model}`}
          getTasks={browserApi.getTasks}
          createTask={browserApi.createTask}
          updateTask={browserApi.updateTask}
          onClose={() => setPreparing(null)}
          onSuccess={list.refetch}
        />
      ) : null}
    </Stack>
  );
}
