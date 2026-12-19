import type { TFunction } from 'i18next';

import type { CareTask, PersonRef, TaskSlot } from '@/api/today.api';
import { DarkColors, LightColors, type Palette } from '@/constants/theme';
import { planReminders, type ReminderSource } from '@/features/notifications/reminders';
import { taskWhen } from '@/features/tasks/labels';
import { dayTime, shortDate } from '@/utils/date-labels';
import { clockToMinutes, formatClock, localDateString, toLocalDate } from '@/utils/time';

/**
 * What the home screen widgets show. The widget gets the list for the coming days and picks the next
 * line by the phone's clock each time Android redraws it, so it stays right without opening the app
 * and without using data.
 */

export type WidgetEntry = {
  /** When it is due, and until when it stays on the widget (ms). */
  at: number;
  until: number;
  time: string;
  /** "21 Dec", shown when it is not today or tomorrow. */
  date: string;
  title: string;
  /** Only when the user looks after more than one patient. Never `undefined`: Android refuses the whole update. */
  patient?: string;
  url: string;
};

type WidgetColors = Pick<Palette, 'surface' | 'text' | 'textSecondary' | 'primary' | 'onAccentSoft' | 'accentSoft'>;

export type WidgetProps = {
  heading: string;
  entries: WidgetEntry[];
  /** Shown when there is nothing to do. */
  empty: string;
  words: { today: string; tomorrow: string; now: string };
  updated: string;
  url: string;
  colors: { light: WidgetColors; dark: WidgetColors };
};

/** A medicine stays this long after its time: someone may still be giving it. */
const DOSE_STAYS_MS = 60 * 60 * 1000;
const MAX_ENTRIES = 40;

const SLOT_MINUTES: Record<TaskSlot, number> = { morning: 8 * 60, afternoon: 14 * 60, evening: 18 * 60, night: 20 * 60 + 30, anytime: 23 * 60 + 59 };

const pick = (p: Palette): WidgetColors => ({
  surface: p.surface,
  text: p.text,
  textSecondary: p.textSecondary,
  primary: p.primary,
  onAccentSoft: p.onAccentSoft,
  accentSoft: p.accentSoft,
});

const COLORS = { light: pick(LightColors), dark: pick(DarkColors) };

/** Opens the app on the right patient and tab (see app/open.tsx). */
const link = (to: 'medicines' | 'tasks', circleId?: string) =>
  `careosmobile:///open?to=${to}${circleId ? `&circleId=${encodeURIComponent(circleId)}` : ''}`;

const base = (t: TFunction, now: Date) => ({
  words: { today: t('dates.today'), tomorrow: t('dates.tomorrow'), now: t('widget.now') },
  updated: t('widget.updated', { time: dayTimeWithDate(t, now) }),
  colors: COLORS,
});

/** "19 Dec, 8:05 AM": never "Today", because the widget may be read days later. */
const dayTimeWithDate = (t: TFunction, d: Date) => `${shortDate(t, d)}, ${dayTime(t, d.toISOString()).split(', ').pop()}`;

export function medicineWidget(t: TFunction, sources: ReminderSource[], now = new Date()): WidgetProps {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const from = new Date(Math.max(midnight, now.getTime() - DOSE_STAYS_MS));
  return {
    ...base(t, now),
    heading: t('widget.medicine'),
    empty: t('widget.noMedicine'),
    url: link('medicines'),
    entries: planReminders(sources, from)
      .slice(0, MAX_ENTRIES)
      .map((r) => ({
        at: r.at.getTime(),
        until: r.at.getTime() + DOSE_STAYS_MS,
        time: formatClock(r.time) ?? '',
        date: shortDate(t, r.at),
        title: r.medicines.join(', '),
        ...(sources.length > 1 && { patient: r.patientName }),
        url: link('medicines', r.circleId),
      })),
  };
}

export type TaskSource = { circleId: string; patientName: string; tasks: CareTask[] };

const idOf = (p?: PersonRef) => p?._id ?? p?.id ?? null;

/** My work: given to me or to anyone, not done yet. A task stays on the widget until its day is over. */
export function taskWidget(t: TFunction, sources: TaskSource[], myId: string, now = new Date()): WidgetProps {
  const today = localDateString(now);
  const entries = sources.flatMap(({ circleId, patientName, tasks }) =>
    [...new Map(tasks.map((task) => [task.id, task])).values()]
      .filter((task) => task.status === 'PENDING' || task.status === 'IN_PROGRESS')
      .filter((task) => !idOf(task.assignedTo) || idOf(task.assignedTo) === myId)
      .map((task): WidgetEntry => {
        const day = toLocalDate(task.dueDate.slice(0, 10));
        const minutes = clockToMinutes(task.exactTime) ?? SLOT_MINUTES[task.timeSlot ?? 'anytime'];
        return {
          at: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, minutes).getTime(),
          until: new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1).getTime(),
          time: taskWhen(t, task),
          date: shortDate(t, day),
          title: task.title,
          ...(sources.length > 1 && { patient: patientName }),
          url: link('tasks', circleId),
        };
      })
      .filter((e) => localDateString(new Date(e.at)) >= today),
  );
  return {
    ...base(t, now),
    heading: t('widget.task'),
    empty: t('widget.noTask'),
    url: link('tasks'),
    entries: entries.sort((a, b) => a.at - b.at).slice(0, MAX_ENTRIES),
  };
}

/** After logging out nothing about the patient may stay on the home screen. */
export function loggedOutWidget(t: TFunction, kind: 'medicine' | 'task', now = new Date()): WidgetProps {
  const to = kind === 'medicine' ? 'medicines' : 'tasks';
  return { ...base(t, now), updated: '', heading: t(`widget.${kind}`), empty: t('widget.logIn'), url: link(to), entries: [] };
}
