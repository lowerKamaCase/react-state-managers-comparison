'use client';

import {
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  List,
  ListItem,
  ListItemText,
  Stack,
  TextField,
} from '@mui/material';
import type { PreparationTask } from '@/shared/types/domain';
import { RequestError } from './Feedback';

type PreparationDialogProps = {
  open: boolean;
  carName: string;
  tasks: PreparationTask[];
  loading: boolean;
  submitting: boolean;
  error?: string | null;
  title: string;
  onTitleChange: (title: string) => void;
  onClose: () => void;
  onAdd: () => void;
  onToggle: (task: PreparationTask) => void;
  onRetry: () => void;
};

export function PreparationDialog({
  open,
  carName,
  tasks,
  loading,
  submitting,
  error,
  title,
  onTitleChange,
  onClose,
  onAdd,
  onToggle,
  onRetry,
}: PreparationDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={submitting ? undefined : onClose}
      fullWidth
      maxWidth="sm"
    >
      <DialogTitle>Preparation · {carName}</DialogTitle>
      <DialogContent>
        {error ? <RequestError message={error} onRetry={onRetry} /> : null}
        {loading ? (
          <p>Loading tasks…</p>
        ) : (
          <List>
            {tasks.map((task) => (
              <ListItem
                key={task.id}
                disablePadding
                secondaryAction={
                  <Checkbox
                    edge="end"
                    checked={task.status === 'DONE'}
                    onChange={() => onToggle(task)}
                    disabled={submitting}
                  />
                }
              >
                <ListItemText primary={task.title} secondary={task.status} />
              </ListItem>
            ))}
          </List>
        )}
        <Divider sx={{ my: 2 }} />
        <Stack direction="row" spacing={1}>
          <TextField
            size="small"
            fullWidth
            label="New task"
            value={title}
            onChange={(e) => onTitleChange(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onAdd();
            }}
          />
          <Button
            variant="contained"
            onClick={onAdd}
            disabled={submitting || !title.trim()}
          >
            Add
          </Button>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={submitting}>
          Close
        </Button>
      </DialogActions>
    </Dialog>
  );
}
