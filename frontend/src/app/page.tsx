import Link from 'next/link';
import {
  Box,
  Button,
  Container,
  Paper,
  Stack,
  Typography,
} from '@mui/material';

export default function HomePage() {
  return (
    <Container maxWidth="md" sx={{ py: 10 }}>
      <Paper sx={{ p: { xs: 3, md: 6 } }}>
        <Stack spacing={3}>
          <Typography variant="overline" color="primary">
            React state manager comparison
          </Typography>
          <Typography variant="h2" component="h1" sx={{ fontWeight: 700 }}>
            One car catalog, many models.
          </Typography>
          <Typography color="text.secondary" sx={{ fontSize: 18 }}>
            Every candidate will eventually render the same car CRUD and
            preparation-task experience. The baseline uses plain React hooks,
            with feature boundaries and explicit composition kept visible for
            fair comparisons.
          </Typography>
          <Box>
            <Link href="/baseline">
              <Button component="span" variant="contained" size="large">
                Open hooks baseline
              </Button>
            </Link>
          </Box>
          <Typography variant="body2" color="text.secondary">
            The comparison pages are intentionally linked from this landing page
            so the UI contract stays shared while state orchestration can vary.
          </Typography>
        </Stack>
      </Paper>
    </Container>
  );
}
