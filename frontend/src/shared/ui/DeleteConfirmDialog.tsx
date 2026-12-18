'use client';

import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
} from '@mui/material';

export function DeleteConfirmDialog({
  open,
  carName,
  submitting,
  error,
  onClose,
  onConfirm,
}: {
  open: boolean;
  carName: string;
  submitting: boolean;
  error?: string | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  return (
    <Dialog open={open} onClose={submitting ? undefined : onClose}>
      <DialogTitle>Delete car?</DialogTitle>
      <DialogContent>
        {`This permanently removes ${carName}.`}
        {error ? (
          <div role="alert" style={{ color: '#b71c1c', marginTop: 12 }}>
            {error}
          </div>
        ) : null}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={submitting}>
          Cancel
        </Button>
        <Button
          color="error"
          variant="contained"
          onClick={onConfirm}
          disabled={submitting}
        >
          Delete
        </Button>
      </DialogActions>
    </Dialog>
  );
}
