import { useQueries } from '@tanstack/react-query';
import { isRunningInExpoGo } from 'expo';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';

import { listTasks } from '@/api/tasks.api';
import { getTodaySchedule, getTodayTasks, listMedications } from '@/api/today.api';
import { useCircles } from '@/features/circles/use-circles';
import { withDoses, withTaskStatus, withTodayTasks } from '@/features/outbox/overlay';
import { useMyEntries } from '@/features/outbox/store';
import { taskKeys } from '@/features/tasks/use-tasks';
import { todayKeys } from '@/features/today/use-today';
import { useLocalDay } from '@/hooks/use-local-day';
import { useSessionStore } from '@/store/session-store';

import { loggedOutWidget, medicineWidget, taskWidget, type WidgetProps } from './plan';

/** Expo Go has no widget code inside. */
const supported = Platform.OS === 'android' && !isRunningInExpoGo();

function show(kind: 'medicine' | 'task', props: WidgetProps) {
  try {
    // Loaded only here: importing it fails where widgets do not exist.
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const widgets = require('./widgets') as typeof import('./widgets');
    (kind === 'medicine' ? widgets.NextMedicineWidget : widgets.NextTaskWidget).updateSnapshot(props);
  } catch (error) {
    if (__DEV__) console.warn('[widgets] not updated:', error);
  }
}

/** Runs once for the whole app, shows nothing: keeps the home screen widgets up to date. */
export function HomeWidgets() {
  return supported ? <Updater /> : null;
}

function Updater() {
  const { t, i18n } = useTranslation();
  const status = useSessionStore((s) => s.status);
  const me = useSessionStore((s) => s.user);
  const circles = useCircles();
  const entries = useMyEntries();
  const today = useLocalDay();
  const signedIn = status === 'signedIn';

  const mine = signedIn ? (circles.data ?? []) : [];
  const medications = useQueries({
    queries: mine.map((c) => ({ queryKey: todayKeys.medications(c.id), queryFn: () => listMedications(c.id) })),
  });
  const schedules = useQueries({
    queries: mine.map((c) => ({ queryKey: todayKeys.schedule(c.id, today), queryFn: () => getTodaySchedule(c.id, today) })),
  });
  const todayTasks = useQueries({
    queries: mine.map((c) => ({ queryKey: todayKeys.tasks(c.id, today), queryFn: () => getTodayTasks(c.id, today) })),
  });
  const upcoming = useQueries({
    queries: mine.map((c) => {
      const filters = { tab: 'upcoming' as const, date: today };
      return { queryKey: taskKeys.list(c.id, filters), queryFn: () => listTasks(c.id, filters) };
    }),
  });

  // Wait for every patient: half a list could hide the medicine that is really next.
  const medicineReady = signedIn && circles.isSuccess && medications.every((q) => q.data) && schedules.every((q) => q.data);
  const tasksReady = signedIn && circles.isSuccess && todayTasks.every((q) => q.data) && upcoming.every((q) => q.data);
  const name = (i: number) => mine[i].careRecipient?.fullName ?? mine[i].name;
  const waiting = (i: number) => entries.filter((e) => e.circleId === mine[i].id);

  // Compared by content: the query hooks return new arrays on every render.
  const medicine = medicineReady
    ? JSON.stringify(
        mine.map((c, i) => ({
          circleId: c.id,
          patientName: name(i),
          medications: medications[i].data ?? [],
          today: schedules[i].data && withDoses(schedules[i].data, waiting(i), null),
        })),
      )
    : null;
  const tasks = tasksReady
    ? JSON.stringify(
        mine.map((c, i) => ({
          circleId: c.id,
          patientName: name(i),
          tasks: [
            ...Object.values(withTodayTasks(todayTasks[i].data!, waiting(i), me).timeline).flatMap((s) => s.items),
            ...upcoming[i].data!.map((task) => withTaskStatus(task, waiting(i), me)),
          ],
        })),
      )
    : null;

  useEffect(() => {
    if (medicine) show('medicine', medicineWidget(t, JSON.parse(medicine)));
  }, [medicine, today, t, i18n.language]);

  const myId = me?.id;
  useEffect(() => {
    if (tasks && myId) show('task', taskWidget(t, JSON.parse(tasks), myId));
  }, [tasks, myId, today, t, i18n.language]);

  useEffect(() => {
    if (status !== 'signedOut') return;
    show('medicine', loggedOutWidget(t, 'medicine'));
    show('task', loggedOutWidget(t, 'task'));
  }, [status, t, i18n.language]);

  return null;
}
