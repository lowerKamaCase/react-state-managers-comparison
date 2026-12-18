'use client';

import { Box, Button, MenuItem, Stack, TextField } from '@mui/material';
import { BODY_TYPES, type CarFilters } from '@/shared/types/domain';

type CarsFiltersProps = {
  filters: CarFilters;
  onChange: (patch: Partial<CarFilters>) => void;
  onReset: () => void;
};

export function CarsFilters({ filters, onChange, onReset }: CarsFiltersProps) {
  return (
    <Box
      component="form"
      onSubmit={(event) => event.preventDefault()}
      sx={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
        gap: 1.5,
      }}
    >
      <TextField
        label="Search brand/model"
        value={filters.search}
        onChange={(e) => onChange({ search: e.target.value })}
        size="small"
      />
      <TextField
        label="Brand"
        value={filters.brand}
        onChange={(e) => onChange({ brand: e.target.value })}
        size="small"
      />
      <TextField
        select
        label="Body type"
        value={filters.bodyType}
        onChange={(e) =>
          onChange({ bodyType: e.target.value as CarFilters['bodyType'] })
        }
        size="small"
      >
        <MenuItem value="">All</MenuItem>
        {BODY_TYPES.map((bodyType) => (
          <MenuItem key={bodyType} value={bodyType}>
            {bodyType}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        label="Color"
        value={filters.color}
        onChange={(e) => onChange({ color: e.target.value })}
        size="small"
      />
      <TextField
        label="Min year"
        type="number"
        value={filters.minYear}
        onChange={(e) => onChange({ minYear: e.target.value })}
        size="small"
      />
      <TextField
        label="Max year"
        type="number"
        value={filters.maxYear}
        onChange={(e) => onChange({ maxYear: e.target.value })}
        size="small"
      />
      <TextField
        label="Min price"
        type="number"
        value={filters.minPrice}
        onChange={(e) => onChange({ minPrice: e.target.value })}
        size="small"
      />
      <TextField
        label="Max price"
        type="number"
        value={filters.maxPrice}
        onChange={(e) => onChange({ maxPrice: e.target.value })}
        size="small"
      />
      <Stack direction="row" sx={{ alignItems: 'center' }}>
        <Button onClick={onReset}>Clear filters</Button>
      </Stack>
    </Box>
  );
}
