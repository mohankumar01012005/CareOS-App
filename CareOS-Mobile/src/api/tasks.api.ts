import { apiRequest } from './client';
import type { CareTask, PersonRef, TaskCategory, TaskSlot } from './today.api';

/** Task endpoints (`/api/care-circles/:circleId/tasks`). */

export const TASK_CATEGORIES: TaskCategory[] = ['MEDICATION', 'VITALS', 'MEALS', 'MOBILITY', 'APPOINTMENT', 'ERRAND', 'HYGIENE', 'GENERAL'];
export const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const;
export type TaskPriority = (typeof TASK_PRIORITIES)[number];
export type TaskStatus = CareTask['status'];
export type TaskTab = 'today' | 'upcoming' | 'completed';

/** This task is one day of a repeating one. `days`: 0 = Sunday. More days follow while `active`. */
export type TaskRepeat = { id: string; days: number[]; active: boolean };

export type TaskDetail = CareTask & {
  repeat?: TaskRepeat | null;
  /** Number of edits so far; sent back when saving an edit so nobody overwrites a newer one. */
  editVersion?: number;
  description?: string | null;
  location?: string | null;
  completedBy?: PersonRef;
  completedAt?: string | null;
  createdBy?: PersonRef;
  createdAt?: string;
};

export type TaskFilters = {
  tab: TaskTab;
  date?: string;
  search?: string;
  assignedTo?: string;
  category?: TaskCategory;
  priority?: TaskPriority;
};

export async function listTasks(circleId: string, filters: TaskFilters) {
  const data = await apiRequest<{ tasks: TaskDetail[] }>(`/api/care-circles/${circleId}/tasks`, {
    query: {
      tab: filters.tab,
      date: filters.date,
      search: filters.search || undefined,
      assignedTo: filters.assignedTo,
      category: filters.category,
      priority: filters.priority,
      // Repeating tasks have an entry for each day of the coming week.
      limit: filters.tab === 'upcoming' ? 300 : 100,
    },
  });
  return data.tasks ?? [];
}

export async function getTask(circleId: string, taskId: string) {
  const data = await apiRequest<{ task: TaskDetail }>(`/api/care-circles/${circleId}/tasks/${taskId}`);
  return data.task;
}

export type TaskInput = {
  title: string;
  category: TaskCategory;
  priority: TaskPriority;
  dueDate: string;
  timeSlot: TaskSlot;
  exactTime?: string | null;
  location?: string | null;
  assignedTo?: string | null;
  editVersion?: number;
  /** The weekdays on which it repeats; null = stop repeating. */
  repeat?: { days: number[] } | null;
  /** "following": also changes all coming days of a repeating task. */
  scope?: 'following';
};

export async function createTask(circleId: string, body: TaskInput & { id?: string }) {
  const data = await apiRequest<{ task: TaskDetail }>(`/api/care-circles/${circleId}/tasks`, { method: 'POST', body });
  return data.task;
}

export async function updateTask(circleId: string, taskId: string, body: Partial<TaskInput>) {
  const data = await apiRequest<{ task: TaskDetail }>(`/api/care-circles/${circleId}/tasks/${taskId}`, {
    method: 'PATCH',
    body,
  });
  return data.task;
}

export async function setTaskStatus(circleId: string, taskId: string, status: TaskStatus, completedAt?: string) {
  const data = await apiRequest<{ task: TaskDetail }>(`/api/care-circles/${circleId}/tasks/${taskId}/status`, {
    method: 'PATCH',
    body: { status, completedAt },
  });
  return data.task;
}

/** `following`: also all coming days of a repeating task. */
export function deleteTask(circleId: string, taskId: string, following = false) {
  return apiRequest<{ taskId: string }>(`/api/care-circles/${circleId}/tasks/${taskId}`, {
    method: 'DELETE',
    query: following ? { scope: 'following' } : undefined,
  });
}
