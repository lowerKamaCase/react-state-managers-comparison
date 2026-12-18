import { Container, Paper, Skeleton, Stack } from '@mui/material';

export default function Loading() {
  return (
    <Container maxWidth="xl" sx={{ py: 4 }}>
      <Paper sx={{ p: 3 }}>
        <Stack spacing={2}>
          <Skeleton variant="text" width="40%" height={50} />
          <Skeleton variant="rectangular" height={90} />
          <Skeleton variant="rectangular" height={420} />
        </Stack>
      </Paper>
    </Container>
  );
}
