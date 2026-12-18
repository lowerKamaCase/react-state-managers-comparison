'use client';

import { MenuItem, TextField } from '@mui/material';
import type { CarListItem } from '@/shared/types/domain';
import { RequestError } from './Feedback';

type CarTemplateSelectProps = {
  items: CarListItem[];
  value: CarListItem | null;
  search: string;
  loading: boolean;
  error?: string | null;
  onSearch: (value: string) => void;
  onSelect: (value: CarListItem | null) => void;
  onRetry: () => void;
};

export function CarTemplateSelect({
  items,
  value,
  search,
  loading,
  error,
  onSearch,
  onSelect,
  onRetry,
}: CarTemplateSelectProps) {
  const options =
    value && !items.some((item) => item.id === value.id)
      ? [value, ...items]
      : items;
  return (
    <>
      <TextField
        label="Find an existing car to use as a template"
        value={search}
        onChange={(event) => onSearch(event.target.value)}
        helperText={
          loading
            ? 'Searching…'
            : 'Up to 100 matches. Refine the search to find another car.'
        }
      />
      {error ? <RequestError message={error} onRetry={onRetry} /> : null}
      <TextField
        select
        label="Template"
        value={value?.id ?? ''}
        disabled={loading}
        onChange={(event) =>
          onSelect(
            options.find((item) => item.id === event.target.value) ?? null,
          )
        }
      >
        <MenuItem value="">No template</MenuItem>
        {options.map((item) => (
          <MenuItem key={item.id} value={item.id}>
            {item.brand} {item.model} · {item.year}
          </MenuItem>
        ))}
      </TextField>
    </>
  );
}
