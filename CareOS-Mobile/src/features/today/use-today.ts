import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  getLatestAlert,
  getLatestHandover,
  getTodaySchedule,
  getTodayTasks,
  listMedications,
  recordDose,
  type Medication,
  type MedSlot,
  type ScheduleItem,
  type TodaySchedule,
} from '@/api/today.api';
import { localDateString } from '@/utils/time';

export const todayKeys = {
  all: (circleId: string) => ['today', circleId] as const,
  schedule: (circleId: string, date: string) => ['today', circleId, 'schedule', date] as const,
  tasks: (circleId: string, date: string) => ['today', circleId, 'tasks', date] as const,
  handover: (circleId: string) => ['today', circleId, 'handover'] as const,
  alert: (circleId: string) => ['today', circleId, 'alert'] as const,
  medications: (circleId: string) => ['today', circleId, 'medications'] as const,
};

/** All the data the Home "Today" screen needs, fetched in parallel and cached for offline use. */
export function useToday(circleId: string) {
  const date = localDateString();
  const enabled = !!circleId;
  const schedule = useQuery({ queryKey: todayKeys.schedule(circleId, date), queryFn: () => getTodaySchedule(circleId, date), enabled });
  const tasks = useQuery({ queryKey: todayKeys.tasks(circleId, date), queryFn: () => getTodayTasks(circleId, date), enabled });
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

/** One-tap "Given ✓". Refreshes the schedule and medicine stock afterwards. */
export function useGiveDose(circleId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (dose: DueDose) =>
      recordDose(circleId, dose.medicationId, {
        slot: dose.slot,
        scheduledDate: localDateString(),
        status: 'TAKEN',
        quantityTaken: dose.doseQuantity ?? 1,
      }),
    // Not awaited: offline, the refetch pauses and the button would spin forever.
    onSettled: () => void queryClient.invalidateQueries({ queryKey: todayKeys.all(circleId) }),
  });
}

/** Medicines that are running out, with how many days are left (lowest first). */
export function lowStockMedicines(medications?: Medication[]) {
  if (!medications) return [];
  return medications
    .filter((m) => m.status === 'ACTIVE' && m.stock && m.stock.tracked !== false && m.stock.currentQuantity != null)
    .map((m) => {
      const perDay = (m.schedule ?? [])
        .filter((s) => s.slot !== 'as_needed')
        .reduce((sum, s) => sum + (s.doseQuantity ?? 1), 0);
      const qty = m.stock?.currentQuantity ?? 0;
      const daysLeft = perDay > 0 ? Math.floor(qty / perDay) : null;
      const threshold = m.stock?.lowStockThreshold ?? 0;
      const isLow = qty <= threshold || (daysLeft !== null && daysLeft <= 5);
      return { medication: m, daysLeft, isLow };
    })
    .filter((x) => x.isLow)
    .sort((a, b) => (a.daysLeft ?? 0) - (b.daysLeft ?? 0));
}
