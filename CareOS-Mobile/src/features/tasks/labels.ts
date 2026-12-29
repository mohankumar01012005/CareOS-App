import type { TFunction } from 'i18next';

import type { TaskDetail, TaskPriority } from '@/api/tasks.api';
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

/** Monday first, as people say it. */
export const WEEKDAYS = [1, 2, 3, 4, 5, 6, 0] as const;

/** "Every day" or "Mon, Wed, Fri". */
export function repeatLabel(t: TFunction, days: number[]) {
  if (days.length === 7) return t('repeat.everyDay');
  return WEEKDAYS.filter((d) => days.includes(d))
    .map((d) => t(`dates.weekday.${d}`))
    .join(', ');
}

/** Of a repeating task only its next day: seven times "Bath" would hide everything else. `tasks`: earliest first. */
export function nextOfEachRepeat<T extends Pick<TaskDetail, 'repeat'>>(tasks: T[]) {
  const seen = new Set<string>();
  return tasks.filter(({ repeat }) => {
    if (!repeat?.active) return true;
    if (seen.has(repeat.id)) return false;
    seen.add(repeat.id);
    return true;
  });
}

/** Part of the day an exact time falls in (for "Or time slot"). */
export function slotForTime(hhmm: string): TaskSlot {
  const h = Number(hhmm.split(':')[0]);
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  if (h < 20) return 'evening';
  return 'night';
}
