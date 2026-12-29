import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { ApiError, getErrorMessageKey } from '@/api/errors';
import { deleteRoutineEntry, getRoutineDay, saveRoutinePlan, updateRoutineEntry, type RoutineDay, type RoutineHow, type RoutineInput, type RoutinePlan } from '@/api/routine.api';
import { saveEntry } from '@/features/outbox/outbox';
import { useMyEntries, useOutbox } from '@/features/outbox/store';
import { useSessionStore } from '@/store/session-store';
import { localDateString } from '@/utils/time';

import { routineDate, routineLabel, withRoutine } from './routine';

export const routineKeys = {
  all: (circleId: string) => ['routine', circleId] as const,
  day: (circleId: string, date: string) => ['routine', circleId, 'day', date] as const,
};

export function useRoutineDay(circleId: string, date = localDateString()) {
  const entries = useMyEntries(circleId);
  const me = useSessionStore((s) => s.user);
  return useQuery({
    queryKey: routineKeys.day(circleId, date),
    queryFn: () => getRoutineDay(circleId, date),
    enabled: !!circleId,
    select: useCallback((d: RoutineDay) => withRoutine(d, entries, me), [entries, me]),
  });
}

const goneIsFine = (error: unknown) => {
  if (!(error instanceof ApiError && error.code === 'ROUTINE_NOT_FOUND')) throw error;
};

/** Already sent: deleted on the server. Still waiting on this phone: just forgotten. */
async function forget(circleId: string, id: string) {
  const waiting = useOutbox.getState().entries.find((e) => e.id === id && e.state === 'waiting');
  if (!waiting) await deleteRoutineEntry(circleId, id).catch(goneIsFine);
  useOutbox.getState().remove([id]);
}

const UNDO_MS = 8000;
/** A second tap this soon on the same button was an accident, not a second glass. */
const DOUBLE_TAP_MS = 1200;

/** One tap = saved, also without internet. `message` and `undo` are for the line below the buttons. */
export function useMark(circleId: string) {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const [last, setLast] = useState<{ kind?: RoutineInput['kind']; message: string; failed?: boolean; undoId?: string } | null>(null);
  const tapped = useRef({ key: '', at: 0 });

  useEffect(() => {
    if (!last) return;
    const timer = setTimeout(() => setLast(null), UNDO_MS);
    return () => clearTimeout(timer);
  }, [last]);

  const mark = async (what: Omit<RoutineInput, 'date'>) => {
    const key = `${what.kind}${what.what}`;
    if (tapped.current.key === key && Date.now() - tapped.current.at < DOUBLE_TAP_MS) return;
    tapped.current = { key, at: Date.now() };
    try {
      const { id } = await saveEntry(circleId, 'routine', { ...what, date: routineDate(what.what) });
      setLast({ kind: what.kind, message: t('routine.marked', { what: routineLabel(t, what) }), undoId: id });
    } catch (error) {
      setLast({ kind: what.kind, message: t(getErrorMessageKey(error)), failed: true });
    }
  };

  const undoId = last?.undoId;
  const undo = undoId
    ? async () => {
        setLast(null);
        tapped.current.at = 0;
        try {
          await forget(circleId, undoId);
        } catch (error) {
          setLast({ kind: last?.kind, message: t(getErrorMessageKey(error)), failed: true });
        }
        void qc.invalidateQueries({ queryKey: routineKeys.all(circleId) });
      }
    : undefined;

  return { mark, kind: last?.kind, message: last?.message ?? null, failed: !!last?.failed, undo };
}

export function useChangeRoutine(circleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; how?: RoutineHow | null; at?: string }) => updateRoutineEntry(circleId, id, body),
    onSettled: () => void qc.invalidateQueries({ queryKey: routineKeys.all(circleId) }),
  });
}

export function useDeleteRoutine(circleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => forget(circleId, id),
    onSettled: () => void qc.invalidateQueries({ queryKey: routineKeys.all(circleId) }),
  });
}

export function useSaveRoutinePlan(circleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (plan: RoutinePlan) => saveRoutinePlan(circleId, plan),
    onSuccess: ({ plan }) => {
      qc.setQueriesData<RoutineDay>({ queryKey: [...routineKeys.all(circleId), 'day'] }, (day) => day && { ...day, plan });
    },
  });
}
