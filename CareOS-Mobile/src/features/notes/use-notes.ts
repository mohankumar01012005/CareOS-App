import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import {
  acknowledgeNote,
  deleteNote,
  getDailyNoteSummary,
  getNote,
  listNotes,
  pinNote,
  updateNote,
  type Note,
  type NoteCategory,
  type NoteInput,
  type NoteUrgency,
} from '@/api/notes.api';
import { saveEntry } from '@/features/outbox/outbox';
import { withNotes } from '@/features/outbox/overlay';
import { useMyEntries, type Jobs } from '@/features/outbox/store';
import { todayKeys } from '@/features/today/use-today';
import { useSessionStore } from '@/store/session-store';

/** Under ['today', circleId] so a new note also refreshes Home's handover card. */
export const noteKeys = {
  feed: (circleId: string, f: { category?: NoteCategory; urgency?: NoteUrgency }) =>
    ['today', circleId, 'notes', f.category ?? '', f.urgency ?? ''] as const,
  one: (circleId: string, id: string) => ['today', circleId, 'note', id] as const,
  summary: (circleId: string, date: string) => ['today', circleId, 'notes-summary', date] as const,
};

export function useNotesFeed(circleId: string, filters: { category?: NoteCategory; urgency?: NoteUrgency } = {}) {
  const entries = useMyEntries(circleId);
  const me = useSessionStore((s) => s.user);
  const { category, urgency } = filters;
  return useQuery({
    queryKey: noteKeys.feed(circleId, filters),
    queryFn: () => listNotes(circleId, filters),
    enabled: !!circleId,
    select: useCallback(
      (d: Awaited<ReturnType<typeof listNotes>>) => withNotes(d, entries, { category, urgency }, me),
      [entries, me, category, urgency],
    ),
    placeholderData: (prev) => prev,
  });
}

/** One note to edit; starts with the copy from the list, so it opens at once. */
export function useNote(circleId: string, id: string) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: noteKeys.one(circleId, id),
    queryFn: () => getNote(circleId, id),
    enabled: !!circleId && !!id,
    initialData: () =>
      queryClient
        .getQueriesData<{ notes: Note[] }>({ queryKey: ['today', circleId, 'notes'] })
        .flatMap(([, data]) => data?.notes ?? [])
        .find((n) => n.id === id),
  });
}

export function useUpdateNote(circleId: string) {
  const invalidate = useInvalidate(circleId);
  return useMutation({
    mutationFn: ({ id, ...body }: Partial<NoteInput> & { id: string; editVersion?: number }) => updateNote(circleId, id, body),
    onSuccess: invalidate,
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
  return useMutation({
    mutationFn: async (input: NoteInput) => {
      const saved = await saveEntry(circleId, 'note', input);
      const v = input.vitalsSnapshot;
      const readings: Jobs['vital'][] = [];
      if (v?.bpSystolic && v.bpDiastolic) {
        readings.push({ vitalType: 'BLOOD_PRESSURE', measurements: { systolic: v.bpSystolic, diastolic: v.bpDiastolic } });
      }
      if (v?.bloodSugar) readings.push({ vitalType: 'BLOOD_SUGAR', measurements: { sugarLevel: v.bloodSugar, mealContext: 'RANDOM' } });
      if (v?.spO2) readings.push({ vitalType: 'OXYGEN_SATURATION', measurements: { spO2: v.spO2 } });
      await Promise.allSettled(readings.map((r) => saveEntry(circleId, 'vital', r)));
      return saved;
    },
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
