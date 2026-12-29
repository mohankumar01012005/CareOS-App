import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { getCircle } from '@/api/circles.api';
import {
  deleteTask,
  getTask,
  listTasks,
  updateTask,
  type TaskDetail,
  type TaskFilters,
  type TaskInput,
  type TaskStatus,
} from '@/api/tasks.api';
import { circleKeys } from '@/features/circles/use-circles';
import { saveEntry } from '@/features/outbox/outbox';
import { withTaskStatus } from '@/features/outbox/overlay';
import { useMyEntries } from '@/features/outbox/store';
import { todayKeys } from '@/features/today/use-today';
import { useSessionStore } from '@/store/session-store';

/** Task lists sit under ['today', circleId] so marking a task done also refreshes Home. */
export const taskKeys = {
  list: (circleId: string, f: TaskFilters) =>
    ['today', circleId, 'task-list', f.tab, f.date ?? '', f.search ?? '', f.assignedTo ?? '', f.category ?? '', f.priority ?? ''] as const,
  detail: (circleId: string, id: string) => ['today', circleId, 'task', id] as const,
};

/** Adds "done" marks that are still on this phone. */
function useShowMarks(circleId: string) {
  const entries = useMyEntries(circleId);
  const me = useSessionStore((s) => s.user);
  return useCallback((task: TaskDetail) => withTaskStatus(task, entries, me), [entries, me]);
}

export function useTaskList(circleId: string, filters: TaskFilters) {
  const mark = useShowMarks(circleId);
  return useQuery({
    queryKey: taskKeys.list(circleId, filters),
    queryFn: () => listTasks(circleId, filters),
    enabled: !!circleId,
    placeholderData: (prev) => prev, // keep the old list on screen while a new filter loads
    select: useCallback((d: TaskDetail[]) => d.map(mark), [mark]),
  });
}

export function useTask(circleId: string, id: string) {
  const mark = useShowMarks(circleId);
  return useQuery({
    queryKey: taskKeys.detail(circleId, id),
    queryFn: () => getTask(circleId, id),
    enabled: !!circleId && !!id,
    select: mark,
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
  return useMutation({
    mutationFn: ({ id, title, status }: { id: string; title: string; status: TaskStatus }) =>
      saveEntry(circleId, 'taskStatus', { taskId: id, title, status }),
  });
}

export function useSaveTask(circleId: string, taskId?: string) {
  const invalidate = useInvalidate(circleId);
  return useMutation({
    mutationFn: async (input: TaskInput) => {
      if (taskId) return updateTask(circleId, taskId, input);
      await saveEntry(circleId, 'task', input);
      return null;
    },
    onSuccess: invalidate,
  });
}

export function useDeleteTask(circleId: string) {
  const invalidate = useInvalidate(circleId);
  return useMutation({
    mutationFn: ({ id, following }: { id: string; following?: boolean }) => deleteTask(circleId, id, following),
    onSuccess: invalidate,
  });
}
