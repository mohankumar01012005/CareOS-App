import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { CircleSummary, WithMode, WithPatient } from '@/api/circles.api';
import { askWithPatient, setWithPatient } from '@/api/routine.api';
import { circleKeys } from '@/features/circles/use-circles';

/** May this person mark the daily routine now? "Today only" ends by itself, also without internet. */
export function canMark(circle: Pick<CircleSummary, 'role' | 'withPatient'> | null | undefined, now = Date.now()) {
  if (!circle) return false;
  const state = circle.withPatient;
  // Saved on the phone by an older version, until the list is loaded again
  if (!state) return circle.role === 'CARE_RECEIVER' || circle.role === 'PAID_CARETAKER';
  return isWith(state, now);
}

export const isWith = (state: WithPatient | undefined, now = Date.now()) => !!state?.can && (!state.until || new Date(state.until).getTime() > now);

/** Can be given and taken back: not for the patient (always) and doctors (never). */
export const canBeWith = (role: CircleSummary['role']) => role !== 'CARE_RECEIVER' && role !== 'PAID_DOCTOR';

export function useAskWithPatient(circleId: string) {
  const qc = useQueryClient();
  return useMutation({ mutationFn: () => askWithPatient(circleId), onSettled: () => void qc.invalidateQueries({ queryKey: circleKeys.all }) });
}

/** Give it, end it, or answer somebody who asked. */
export function useSetWithPatient(circleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, mode }: { memberId: string; mode: WithMode }) => setWithPatient(circleId, memberId, mode),
    onSettled: () => void qc.invalidateQueries({ queryKey: circleKeys.all }),
  });
}
