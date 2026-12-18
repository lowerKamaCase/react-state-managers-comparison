'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  PreparationTask,
  PreparationTaskStatus,
} from '@/shared/types/domain';

type PreparationTasksOptions = {
  carId: string;
  getTasks: (carId: string, signal?: AbortSignal) => Promise<PreparationTask[]>;
  createTask: (carId: string, title: string) => Promise<unknown>;
  updateTask: (
    carId: string,
    taskId: string,
    status: PreparationTaskStatus,
  ) => Promise<unknown>;
  onSuccess: () => void;
};

export function usePreparationTasks({
  carId,
  getTasks,
  createTask,
  updateTask,
  onSuccess,
}: PreparationTasksOptions) {
  const [tasks, setTasks] = useState<PreparationTask[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const mounted = useRef(true);
  const activeRequest = useRef<AbortController | null>(null);
  const mutationActive = useRef(false);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      requestId.current += 1;
      activeRequest.current?.abort();
    };
  }, []);

  const load = useCallback(async () => {
    if (!carId || !mounted.current) return false;
    const id = ++requestId.current;
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true);
    setError(null);
    try {
      const result = await getTasks(carId, controller.signal);
      if (!mounted.current || id !== requestId.current) return false;
      setTasks(result);
      return true;
    } catch (cause) {
      if (
        mounted.current &&
        id === requestId.current &&
        !(cause instanceof DOMException && cause.name === 'AbortError')
      )
        setError(
          cause instanceof Error ? cause.message : 'Could not load tasks',
        );
      return false;
    } finally {
      if (mounted.current && id === requestId.current) setLoading(false);
    }
  }, [carId, getTasks]);

  useEffect(() => {
    setTasks([]);
    setError(null);
    if (carId) void load();
    return () => {
      requestId.current += 1;
      activeRequest.current?.abort();
    };
  }, [carId, load]);

  const mutate = useCallback(
    async (operation: () => Promise<unknown>) => {
      if (!carId || mutationActive.current) return false;
      mutationActive.current = true;
      if (mounted.current) {
        setSubmitting(true);
        setError(null);
      }
      try {
        await operation();
        try {
          await load();
        } finally {
          onSuccess();
        }
        return true;
      } catch (cause) {
        if (mounted.current)
          setError(
            cause instanceof Error ? cause.message : 'Could not update task',
          );
        return false;
      } finally {
        mutationActive.current = false;
        if (mounted.current) setSubmitting(false);
      }
    },
    [carId, load, onSuccess],
  );

  const add = useCallback(
    (title: string) => mutate(() => createTask(carId, title)),
    [carId, createTask, mutate],
  );
  const toggle = useCallback(
    (task: PreparationTask) =>
      mutate(() =>
        updateTask(carId, task.id, task.status === 'DONE' ? 'OPEN' : 'DONE'),
      ),
    [carId, mutate, updateTask],
  );
  return { tasks, loading, submitting, error, add, toggle, retry: load };
}
