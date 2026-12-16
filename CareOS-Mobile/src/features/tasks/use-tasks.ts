import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { getCircle } from '@/api/circles.api';
import {
  createTask,
  deleteTask,
  getTask,
  listTasks,
  setTaskStatus,
  updateTask,
  type TaskFilters,
  type TaskInput,
  type TaskStatus,
} from '@/api/tasks.api';
import { circleKeys } from '@/features/circles/use-circles';
import { todayKeys } from '@/features/today/use-today';

/** Task lists sit under ['today', circleId] so marking a task done also refreshes Home. */
export const taskKeys = {
  list: (circleId: string, f: TaskFilters) =>
    ['today', circleId, 'task-list', f.tab, f.date ?? '', f.search ?? '', f.assignedTo ?? '', f.category ?? '', f.priority ?? ''] as const,
  detail: (circleId: string, id: string) => ['today', circleId, 'task', id] as const,
};

export function useTaskList(circleId: string, filters: TaskFilters) {
  return useQuery({
    queryKey: taskKeys.list(circleId, filters),
    queryFn: () => listTasks(circleId, filters),
    enabled: !!circleId,
    placeholderData: (prev) => prev, // keep the old list on screen while a new filter loads
  });
}

export function useTask(circleId: string, id: string) {
  return useQuery({
    queryKey: taskKeys.detail(circleId, id),
    queryFn: () => getTask(circleId, id),
    enabled: !!circleId && !!id,
  });
}

/** People in this circle (for "Assign to" and the Person filter). */
export function useMembers(circleId: string) {
  return useQuery({
    queryKey: circleKeys.detail(circleId),
    queryFn: () => getCircle(circleId),
    enabled: !!circleId,
    select: (d) => d.members.filter((m) => m.user && m.membershipStatus === 'ACTIVE'),
  });
}

function useInvalidate(circleId: string) {
  const queryClient = useQueryClient();
  return useCallback(() => void queryClient.invalidateQueries({ queryKey: todayKeys.all(circleId) }), [queryClient, circleId]);
}

export function useSetTaskStatus(circleId: string) {
  const invalidate = useInvalidate(circleId);
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) => setTaskStatus(circleId, id, status),
    onSettled: invalidate,
  });
}

export function useSaveTask(circleId: string, taskId?: string) {
  const invalidate = useInvalidate(circleId);
  return useMutation({
    mutationFn: (input: TaskInput) => (taskId ? updateTask(circleId, taskId, input) : createTask(circleId, input)),
    onSuccess: invalidate,
  });
}

export function useDeleteTask(circleId: string) {
  const invalidate = useInvalidate(circleId);
  return useMutation({
    mutationFn: (id: string) => deleteTask(circleId, id),
    onSuccess: invalidate,
  });
}
