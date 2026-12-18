'use client';

import { Alert, Button, Stack } from '@mui/material';

export function RequestError({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
      <Alert severity="error" sx={{ flex: 1 }}>
        {message}
      </Alert>
      {onRetry ? (
        <Button variant="outlined" onClick={onRetry}>
          Retry
        </Button>
      ) : null}
    </Stack>
  );
}
