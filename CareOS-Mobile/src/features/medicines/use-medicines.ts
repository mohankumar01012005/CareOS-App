import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { apiRequest } from '@/api/client';
import {
  createMedication,
  getMedication,
  refillStock,
  stopMedication,
  updateDoseLog,
  updateMedication,
  type MedicationUpdate,
  type NewMedication,
} from '@/api/medicines.api';
import { getTodaySchedule, listMedications, recordDose, type DoseLog, type MedSlot } from '@/api/today.api';
import type { DueDose } from '@/features/today/use-today';
import { todayKeys } from '@/features/today/use-today';
import { localDateString } from '@/utils/time';

/** Everything medicine-related sits under ['today', circleId] so one refresh updates Home too. */
export const medicineKeys = {
  detail: (circleId: string, id: string) => ['today', circleId, 'medicine', id] as const,
  doses: (circleId: string, id: string) => ['today', circleId, 'medicine', id, 'doses'] as const,
};

export function useSchedule(circleId: string) {
  const date = localDateString();
  return useQuery({
    queryKey: todayKeys.schedule(circleId, date),
    queryFn: () => getTodaySchedule(circleId, date),
    enabled: !!circleId,
  });
}

export function useMedicationList(circleId: string) {
  return useQuery({
    queryKey: todayKeys.medications(circleId),
    queryFn: () => listMedications(circleId),
    enabled: !!circleId,
  });
}

export function useMedicationDetail(circleId: string, id: string) {
  return useQuery({
    queryKey: medicineKeys.detail(circleId, id),
    queryFn: () => getMedication(circleId, id),
    enabled: !!circleId && !!id,
  });
}

/** Last ~2 months of doses for one medicine (for the 7-day chart and streak). */
export function useMedicationDoses(circleId: string, id: string) {
  return useQuery({
    queryKey: medicineKeys.doses(circleId, id),
    queryFn: async () => {
      const data = await apiRequest<{ doses: DoseLog[] }>(`/api/care-circles/${circleId}/medications/${id}/doses`, {
        query: { limit: 120 },
      });
      return data.doses ?? [];
    },
    enabled: !!circleId && !!id,
  });
}

/** Reload everything about today's care, including the medicine list the phone's reminders are made from. */
export function useInvalidateToday(circleId: string) {
  const queryClient = useQueryClient();
  return useCallback(() => void queryClient.invalidateQueries({ queryKey: todayKeys.all(circleId) }), [queryClient, circleId]);
}

export function useRefill(circleId: string, medicationId: string) {
  const invalidate = useInvalidateToday(circleId);
  return useMutation({
    mutationFn: (quantity: number) => refillStock(circleId, medicationId, quantity),
    onSettled: invalidate,
  });
}

export function useCreateMedication(circleId: string) {
  const invalidate = useInvalidateToday(circleId);
  return useMutation({
    mutationFn: (body: NewMedication) => createMedication(circleId, body),
    onSuccess: invalidate,
  });
}

export function useUpdateMedication(circleId: string, medicationId: string) {
  const invalidate = useInvalidateToday(circleId);
  return useMutation({
    mutationFn: (body: MedicationUpdate) => updateMedication(circleId, medicationId, body),
    onSuccess: invalidate,
  });
}

export function useStopMedication(circleId: string, medicationId: string) {
  const invalidate = useInvalidateToday(circleId);
  return useMutation({
    mutationFn: () => stopMedication(circleId, medicationId),
    onSuccess: invalidate,
  });
}

// ---------------------------------------------------------------------------
// Given / Skip with UNDO
// ---------------------------------------------------------------------------

export type DoseAction =
  | { kind: 'give'; dose: DueDose }
  | { kind: 'skip'; dose: DueDose; reason: string }
  /** A dose that was skipped earlier and is now given ("Give now"). */
  | { kind: 'giveNow'; dose: DueDose; doseLogId: string };

const UNDO_MS = 5000;

export const doseKey = (d: { medicationId: string; slot: MedSlot }) => `${d.medicationId}_${d.slot}`;

/**
 * Marks doses given / skipped with a 5-second UNDO window. Nothing is sent until the window ends
 * (or the app goes to the background, or the user acts on another dose), so UNDO never needs to
 * delete a saved record or put stock back.
 */
export function useUndoableDose(circleId: string, onResult: (r: { ok: boolean; action: DoseAction; error?: unknown }) => void) {
  const invalidate = useInvalidateToday(circleId);
  const [pending, setPending] = useState<DoseAction | null>(null);
  const pendingRef = useRef<DoseAction | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onResultRef = useRef(onResult);
  useEffect(() => {
    onResultRef.current = onResult;
  });

  const send = useCallback(
    async (action: DoseAction) => {
      try {
        if (action.kind === 'giveNow') {
          await updateDoseLog(circleId, action.doseLogId, { status: 'TAKEN', skipReason: null });
        } else {
          await recordDose(circleId, action.dose.medicationId, {
            slot: action.dose.slot,
            scheduledDate: localDateString(),
            status: action.kind === 'give' ? 'TAKEN' : 'SKIPPED',
            quantityTaken: action.dose.doseQuantity ?? 1,
            skipReason: action.kind === 'skip' ? action.reason : undefined,
          });
        }
        onResultRef.current({ ok: true, action });
      } catch (error) {
        onResultRef.current({ ok: false, action, error });
      } finally {
        await invalidate();
        // Clear the optimistic state only after fresh data is in, so the card doesn't flicker back.
        setPending((p) => (p === action ? null : p));
      }
    },
    [circleId, invalidate],
  );

  const flush = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    const action = pendingRef.current;
    pendingRef.current = null;
    if (action) void send(action);
  }, [send]);

  const start = useCallback(
    (action: DoseAction) => {
      flush(); // send any earlier action straight away
      pendingRef.current = action;
      setPending(action);
      timer.current = setTimeout(flush, UNDO_MS);
    },
    [flush],
  );

  const undo = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    pendingRef.current = null;
    setPending(null);
  }, []);

  // Never lose a tap: send immediately when the app is backgrounded or the screen closes.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') flush();
    });
    return () => {
      sub.remove();
      flush();
    };
  }, [flush]);

  return { pending, start, undo, undoMs: UNDO_MS };
}
