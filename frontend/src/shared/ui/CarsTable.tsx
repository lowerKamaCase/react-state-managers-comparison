'use client';

import { memo, useMemo } from 'react';
import { Box, Chip, IconButton, Tooltip } from '@mui/material';
import {
  DataGrid,
  type GridColDef,
  type GridPaginationModel,
  type GridSortModel,
} from '@mui/x-data-grid';
import type { CarListItem, SortField, SortOrder } from '@/shared/types/domain';

type CarsTableProps = {
  rows: CarListItem[];
  loading: boolean;
  rowCount: number;
  page: number;
  pageSize: number;
  sortBy: SortField;
  order: SortOrder;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  onSortChange: (field: SortField, order: SortOrder) => void;
  onEdit: (car: CarListItem) => void;
  onDelete: (car: CarListItem) => void;
  onTasks: (car: CarListItem) => void;
};

const sortFields = new Set<SortField>([
  'price',
  'year',
  'mileage',
  'createdAt',
  'brand',
]);
const numberFormatter = new Intl.NumberFormat('en-US');
const pageSizeOptions = [10, 20, 50, 100];

export const CarsTable = memo(function CarsTable(props: CarsTableProps) {
  const {
    rows,
    loading,
    rowCount,
    page,
    pageSize,
    sortBy,
    order,
    onPageChange,
    onPageSizeChange,
    onSortChange,
    onEdit,
    onDelete,
    onTasks,
  } = props;
  const columns = useMemo<GridColDef<CarListItem>[]>(
    () => [
      { field: 'brand', headerName: 'Brand', flex: 1, minWidth: 120 },
      {
        field: 'model',
        headerName: 'Model',
        flex: 1,
        minWidth: 120,
        sortable: false,
      },
      { field: 'year', headerName: 'Year', width: 90 },
      {
        field: 'price',
        headerName: 'Price',
        width: 120,
        valueFormatter: (value) => numberFormatter.format(Number(value)),
      },
      {
        field: 'mileage',
        headerName: 'Mileage',
        width: 110,
        valueFormatter: (value) =>
          `${numberFormatter.format(Number(value))} km`,
      },
      { field: 'color', headerName: 'Color', width: 100, sortable: false },
      { field: 'bodyType', headerName: 'Body', width: 120, sortable: false },
      {
        field: 'createdAt',
        headerName: 'Added',
        width: 115,
        valueFormatter: (value) => String(value).slice(0, 10),
      },
      {
        field: 'preparation',
        headerName: 'Prep',
        width: 105,
        sortable: false,
        renderCell: ({ row }) => (
          <Chip
            size="small"
            color={
              row.preparation.total > 0 &&
              row.preparation.done === row.preparation.total
                ? 'success'
                : 'default'
            }
            label={`${row.preparation.done}/${row.preparation.total}`}
          />
        ),
      },
      {
        field: 'actions',
        headerName: 'Actions',
        width: 210,
        sortable: false,
        filterable: false,
        renderCell: ({ row }) => (
          <Box>
            <Tooltip title="Edit">
              <IconButton size="small" onClick={() => onEdit(row)}>
                Edit
              </IconButton>
            </Tooltip>
            <Tooltip title="Preparation">
              <IconButton size="small" onClick={() => onTasks(row)}>
                Tasks
              </IconButton>
            </Tooltip>
            <Tooltip title="Delete">
              <IconButton
                size="small"
                color="error"
                onClick={() => onDelete(row)}
              >
                Del
              </IconButton>
            </Tooltip>
          </Box>
        ),
      },
    ],
    [onDelete, onEdit, onTasks],
  );

  const sortModel = useMemo<GridSortModel>(
    () => [{ field: sortBy, sort: order }],
    [order, sortBy],
  );
  const paginationModel = useMemo<GridPaginationModel>(
    () => ({ page: page - 1, pageSize }),
    [page, pageSize],
  );

  return (
    <Box sx={{ height: 650, width: '100%' }}>
      <DataGrid
        rows={rows}
        columns={columns}
        loading={loading}
        rowCount={rowCount}
        paginationMode="server"
        sortingMode="server"
        paginationModel={paginationModel}
        onPaginationModelChange={(model) => {
          if (model.page !== page - 1) onPageChange(model.page + 1);
          if (model.pageSize !== pageSize)
            onPageSizeChange(Math.min(100, model.pageSize));
        }}
        sortModel={sortModel}
        onSortModelChange={(model) => {
          const item = model[0];
          if (item && sortFields.has(item.field as SortField))
            onSortChange(item.field as SortField, item.sort ?? 'asc');
        }}
        pageSizeOptions={pageSizeOptions}
        disableRowSelectionOnClick
        disableColumnFilter
        sx={{ border: 0, minHeight: 420 }}
      />
    </Box>
  );
});
