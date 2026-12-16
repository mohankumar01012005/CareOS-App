import type { TFunction } from 'i18next';

import type { TaskPriority } from '@/api/tasks.api';
import type { CareTask, TaskCategory, TaskSlot } from '@/api/today.api';
import type { IconName, PillTone } from '@/components/ui';
import { dayLabel } from '@/utils/date-labels';
import { formatClock } from '@/utils/time';

/** Kit task types: Medicine, BP/Sugar, Meals, Walking, Doctor visit, Errand, Bathing (+ Other). */
export const TASK_ICONS: Record<TaskCategory, IconName> = {
  MEDICATION: 'medicine',
  VITALS: 'health',
  MEALS: 'meals',
  MOBILITY: 'walk',
  APPOINTMENT: 'doctor',
  ERRAND: 'shoppingBag',
  HYGIENE: 'bathtub',
  GENERAL: 'tasks',
};

export const PRIORITY_STYLE: Record<TaskPriority, { tone: PillTone; icon: IconName }> = {
  LOW: { tone: 'muted', icon: 'lowPriority' },
  MEDIUM: { tone: 'muted', icon: 'lowPriority' },
  HIGH: { tone: 'warning', icon: 'priorityHigh' },
  URGENT: { tone: 'danger', icon: 'priorityHigh' },
};

export const TASK_SLOTS: TaskSlot[] = ['morning', 'afternoon', 'evening', 'night', 'anytime'];

/** "8:30 AM", or "Morning" when there is no exact time; with the day for other dates. */
export function taskWhen(t: TFunction, task: Pick<CareTask, 'exactTime' | 'timeSlot' | 'dueDate'>, withDay = false) {
  const time = formatClock(task.exactTime) ?? t(`slots.${task.timeSlot ?? 'anytime'}`);
  return withDay ? `${dayLabel(t, task.dueDate)} • ${time}` : time;
}

/** Part of the day an exact time falls in (for "Or time slot"). */
export function slotForTime(hhmm: string): TaskSlot {
  const h = Number(hhmm.split(':')[0]);
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  if (h < 20) return 'evening';
  return 'night';
}
