import { useMutation, useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import {
  getLatestAlert,
  getLatestHandover,
  getTodaySchedule,
  getTodayTasks,
  listMedications,
  type Medication,
  type MedSlot,
  type ScheduleItem,
  type TodaySchedule,
  type TodayTasks,
} from '@/api/today.api';
import { saveEntry } from '@/features/outbox/outbox';
import { withDoses, withTodayTasks } from '@/features/outbox/overlay';
import { useMyEntries } from '@/features/outbox/store';
import { useSessionStore } from '@/store/session-store';
import { localDateString } from '@/utils/time';

export const todayKeys = {
  all: (circleId: string) => ['today', circleId] as const,
  schedule: (circleId: string, date: string) => ['today', circleId, 'schedule', date] as const,
  tasks: (circleId: string, date: string) => ['today', circleId, 'tasks', date] as const,
  handover: (circleId: string) => ['today', circleId, 'handover'] as const,
  alert: (circleId: string) => ['today', circleId, 'alert'] as const,
  medications: (circleId: string) => ['today', circleId, 'medications'] as const,
};

/** Today's medicines, including doses marked on this phone that are not sent yet. */
export function useSchedule(circleId: string) {
  const date = localDateString();
  const entries = useMyEntries(circleId);
  const me = useSessionStore((s) => s.user);
  return useQuery({
    queryKey: todayKeys.schedule(circleId, date),
    queryFn: () => getTodaySchedule(circleId, date),
    enabled: !!circleId,
    select: useCallback((d: TodaySchedule) => withDoses(d, entries, me), [entries, me]),
  });
}

/** All the data the Home "Today" screen needs, fetched in parallel and cached for offline use. */
export function useToday(circleId: string) {
  const date = localDateString();
  const enabled = !!circleId;
  const entries = useMyEntries(circleId);
  const me = useSessionStore((s) => s.user);
  const schedule = useSchedule(circleId);
  const tasks = useQuery({
    queryKey: todayKeys.tasks(circleId, date),
    queryFn: () => getTodayTasks(circleId, date),
    enabled,
    select: useCallback((d: TodayTasks) => withTodayTasks(d, entries, me), [entries, me]),
  });
  const handover = useQuery({ queryKey: todayKeys.handover(circleId), queryFn: () => getLatestHandover(circleId), enabled });
  const alert = useQuery({ queryKey: todayKeys.alert(circleId), queryFn: () => getLatestAlert(circleId), enabled });
  const medications = useQuery({ queryKey: todayKeys.medications(circleId), queryFn: () => listMedications(circleId), enabled });

  const all = [schedule, tasks, handover, alert, medications];
  return {
    date,
    schedule,
    tasks,
    handover,
    alert,
    medications,
    isRefetching: all.some((q) => q.isRefetching),
    refetchAll: () => Promise.all(all.map((q) => q.refetch())),
    /** When the newest of these was last loaded from the server. */
    updatedAt: Math.max(...all.map((q) => q.dataUpdatedAt)),
  };
}

export type DueDose = ScheduleItem & { slot: MedSlot };

const SLOT_ORDER: MedSlot[] = ['morning', 'afternoon', 'evening', 'night'];

/** Every dose still to give today, in time order (as-needed medicines are left out). */
export function pendingDoses(schedule?: TodaySchedule): DueDose[] {
  if (!schedule) return [];
  return SLOT_ORDER.flatMap((slot) =>
    (schedule.timeline[slot]?.items ?? []).filter((i) => !i.isLogged).map((i) => ({ ...i, slot })),
  );
}

/** One-tap "Given ✓". Without internet it is kept on the phone (`queued`) and sent later. */
export function useGiveDose(circleId: string) {
  return useMutation({
    mutationFn: (dose: DueDose) =>
      saveEntry(circleId, 'dose', {
        medicationId: dose.medicationId,
        name: dose.name,
        slot: dose.slot,
        scheduledDate: localDateString(),
        status: 'TAKEN',
        quantityTaken: dose.doseQuantity ?? 1,
      }),
  });
}

/** How many are used in a day on average; 0 when it is only taken as needed. Same as the server's stock alert. */
export function usedPerDay({ schedule, frequency }: Medication) {
  if (frequency === 'as_needed') return 0;
  const each = (schedule ?? []).filter((s) => s.slot !== 'as_needed').reduce((sum, s) => sum + (s.doseQuantity ?? 1), 0);
  return frequency === 'every_other_day' ? each / 2 : frequency === 'weekly' ? each / 7 : each;
}

/** Medicines that are running out, with how many days are left (lowest first). */
export function lowStockMedicines(medications?: Medication[]) {
  if (!medications) return [];
  return medications
    .filter((m) => m.status === 'ACTIVE' && m.stock && m.stock.tracked !== false && m.stock.currentQuantity != null)
    .map((m) => {
      const perDay = usedPerDay(m);
      const qty = m.stock?.currentQuantity ?? 0;
      const daysLeft = perDay > 0 ? Math.floor(qty / perDay) : null;
      const threshold = m.stock?.lowStockThreshold ?? 0;
      const isLow = qty <= threshold || (daysLeft !== null && daysLeft <= 5);
      return { medication: m, daysLeft, isLow };
    })
    .filter((x) => x.isLow)
    .sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
}
