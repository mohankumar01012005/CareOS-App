import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { recordVital } from '@/api/health.api';
import {
  acknowledgeNote,
  createNote,
  deleteNote,
  getDailyNoteSummary,
  listNotes,
  pinNote,
  type NoteCategory,
  type NoteInput,
  type NoteUrgency,
} from '@/api/notes.api';
import { todayKeys } from '@/features/today/use-today';

/** Under ['today', circleId] so a new note also refreshes Home's handover card. */
export const noteKeys = {
  feed: (circleId: string, f: { category?: NoteCategory; urgency?: NoteUrgency }) =>
    ['today', circleId, 'notes', f.category ?? '', f.urgency ?? ''] as const,
  summary: (circleId: string, date: string) => ['today', circleId, 'notes-summary', date] as const,
};

export function useNotesFeed(circleId: string, filters: { category?: NoteCategory; urgency?: NoteUrgency } = {}) {
  return useQuery({
    queryKey: noteKeys.feed(circleId, filters),
    queryFn: () => listNotes(circleId, filters),
    enabled: !!circleId,
    placeholderData: (prev) => prev,
  });
}

export function useNoteSummary(circleId: string, date: string) {
  return useQuery({
    queryKey: noteKeys.summary(circleId, date),
    queryFn: () => getDailyNoteSummary(circleId, date),
    enabled: !!circleId,
  });
}

function useInvalidate(circleId: string) {
  const queryClient = useQueryClient();
  return useCallback(() => void queryClient.invalidateQueries({ queryKey: todayKeys.all(circleId) }), [queryClient, circleId]);
}

/**
 * Save a note. Readings typed into the note are also saved as health readings,
 * so they show up in Trends, alerts and the Doctor's Brief (best effort — the note is what matters).
 */
export function useCreateNote(circleId: string) {
  const invalidate = useInvalidate(circleId);
  return useMutation({
    mutationFn: async (input: NoteInput) => {
      const note = await createNote(circleId, input);
      const v = input.vitalsSnapshot;
      const extra: Promise<unknown>[] = [];
      if (v?.bpSystolic && v.bpDiastolic) {
        extra.push(recordVital(circleId, { vitalType: 'BLOOD_PRESSURE', measurements: { systolic: v.bpSystolic, diastolic: v.bpDiastolic } }));
      }
      if (v?.bloodSugar) {
        extra.push(recordVital(circleId, { vitalType: 'BLOOD_SUGAR', measurements: { sugarLevel: v.bloodSugar, mealContext: 'RANDOM' } }));
      }
      if (v?.spO2) extra.push(recordVital(circleId, { vitalType: 'OXYGEN_SATURATION', measurements: { spO2: v.spO2 } }));
      await Promise.allSettled(extra);
      return note;
    },
    onSuccess: invalidate,
  });
}

export function useAcknowledgeNote(circleId: string) {
  const invalidate = useInvalidate(circleId);
  return useMutation({ mutationFn: (noteId: string) => acknowledgeNote(circleId, noteId), onSuccess: invalidate });
}

export function usePinNote(circleId: string) {
  const invalidate = useInvalidate(circleId);
  return useMutation({
    mutationFn: ({ id, pinned }: { id: string; pinned: boolean }) => pinNote(circleId, id, pinned),
    onSuccess: invalidate,
  });
}

export function useDeleteNote(circleId: string) {
  const invalidate = useInvalidate(circleId);
  return useMutation({ mutationFn: (noteId: string) => deleteNote(circleId, noteId), onSuccess: invalidate });
}
