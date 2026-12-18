'use client';

import type { ReactNode } from 'react';
import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  TextField,
} from '@mui/material';
import {
  BODY_TYPES,
  type BodyType,
  type CarFormInput,
} from '@/shared/types/domain';

type CarFormDialogProps = {
  open: boolean;
  title: string;
  value: CarFormInput;
  submitting: boolean;
  error?: string | null;
  onClose: () => void;
  onSubmit: (value: CarFormInput) => void;
  onChange: (value: CarFormInput) => void;
  template?: ReactNode;
};

export function CarFormDialog({
  open,
  title,
  value,
  submitting,
  error,
  onClose,
  onSubmit,
  onChange,
  template,
}: CarFormDialogProps) {
  const update = <K extends keyof CarFormInput>(
    key: K,
    next: CarFormInput[K],
  ) => onChange({ ...value, [key]: next });
  const submit = () => {
    if (!value.brand.trim() || !value.model.trim() || !value.color.trim())
      return;
    onSubmit({
      ...value,
      brand: value.brand.trim(),
      model: value.model.trim(),
      color: value.color.trim(),
    });
  };
  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      fullWidth
      maxWidth="sm"
    >
      <Box
        component="form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!submitting) submit();
        }}
      >
        <DialogTitle>{title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            {template}
            <TextField
              required
              label="Brand"
              value={value.brand}
              onChange={(e) => update('brand', e.target.value)}
            />
            <TextField
              required
              label="Model"
              value={value.model}
              onChange={(e) => update('model', e.target.value)}
            />
            <Stack direction="row" spacing={2}>
              <TextField
                required
                fullWidth
                type="number"
                label="Year"
                value={value.year}
                onChange={(e) => update('year', Number(e.target.value))}
              />
              <TextField
                fullWidth
                type="number"
                label="Mileage"
                value={value.mileage}
                onChange={(e) => update('mileage', Number(e.target.value))}
              />
            </Stack>
            <Stack direction="row" spacing={2}>
              <TextField
                required
                fullWidth
                type="number"
                label="Price"
                value={value.price}
                onChange={(e) => update('price', Number(e.target.value))}
              />
              <TextField
                required
                fullWidth
                label="Color"
                value={value.color}
                onChange={(e) => update('color', e.target.value)}
              />
            </Stack>
            <TextField
              select
              label="Body type"
              value={value.bodyType}
              onChange={(e) => update('bodyType', e.target.value as BodyType)}
            >
              {BODY_TYPES.map((bodyType) => (
                <MenuItem key={bodyType} value={bodyType}>
                  {bodyType}
                </MenuItem>
              ))}
            </TextField>
            {error ? (
              <div role="alert" style={{ color: '#b71c1c' }}>
                {error}
              </div>
            ) : null}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="contained" type="submit" disabled={submitting}>
            Save
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  );
}
