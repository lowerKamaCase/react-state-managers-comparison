'use client';

import { useCallback, useState } from 'react';
import { PreparationDialog } from '@/shared/ui/PreparationDialog';
import type { PreparationTask } from '@/shared/types/domain';
import { usePreparationTasks } from '@/baseline/model/usePreparationTasks';

type CarPreparationProps = {
  carId: string;
  carName: string;
  getTasks: (carId: string, signal?: AbortSignal) => Promise<PreparationTask[]>;
  createTask: (carId: string, title: string) => Promise<unknown>;
  updateTask: (
    carId: string,
    taskId: string,
    status: 'OPEN' | 'DONE',
  ) => Promise<unknown>;
  onClose: () => void;
  onSuccess: () => void;
};

export function CarPreparation({
  carId,
  carName,
  getTasks,
  createTask,
  updateTask,
  onClose,
  onSuccess,
}: CarPreparationProps) {
  const [title, setTitle] = useState('');
  const model = usePreparationTasks({
    carId,
    getTasks,
    createTask,
    updateTask,
    onSuccess,
  });
  const add = useCallback(async () => {
    const nextTitle = title.trim();
    if (!nextTitle || model.submitting) return;
    if (await model.add(nextTitle)) setTitle('');
  }, [model.add, model.submitting, title]);
  return (
    <PreparationDialog
      open
      carName={carName}
      tasks={model.tasks}
      loading={model.loading}
      submitting={model.submitting}
      error={model.error}
      title={title}
      onTitleChange={setTitle}
      onClose={onClose}
      onAdd={add}
      onToggle={model.toggle}
      onRetry={model.retry}
    />
  );
}
