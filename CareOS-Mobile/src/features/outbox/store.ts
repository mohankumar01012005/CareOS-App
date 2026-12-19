import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Measurements, SymptomInput } from '@/api/health.api';
import type { NoteInput } from '@/api/notes.api';
import type { TaskInput, TaskStatus } from '@/api/tasks.api';
import type { MedSlot, VitalType } from '@/api/today.api';
import { useSessionStore } from '@/store/session-store';

/** What can be saved without internet. */
export type Jobs = {
  dose: {
    medicationId: string;
    name: string;
    slot: MedSlot;
    scheduledDate: string;
    status: 'TAKEN' | 'SKIPPED';
    quantityTaken: number;
    skipReason?: string;
    /** "Give now": changes this earlier record instead of adding a new one. */
    doseLogId?: string;
  };
  note: NoteInput;
  vital: { vitalType: VitalType; measurements: Measurements };
  symptom: SymptomInput;
  task: TaskInput;
  taskStatus: { taskId: string; title: string; status: TaskStatus };
};
export type JobKind = keyof Jobs;

export type OutboxEntry = {
  [K in JobKind]: {
    /** Also the record's id on the server, so sending twice never saves twice. */
    id: string;
    userId: string;
    circleId: string;
    /** When it really happened (ISO). */
    at: string;
    kind: K;
    body: Jobs[K];
    /** sending: first try, nothing to tell the user yet. sent: done, waiting for the lists to refresh. */
    state: 'sending' | 'waiting' | 'sent' | 'failed';
    /** Why the server refused it (translation key), when `failed`. */
    reason?: string;
  };
}[JobKind];

type OutboxState = {
  entries: OutboxEntry[];
  add: (entry: OutboxEntry) => void;
  update: (id: string, change: Pick<OutboxEntry, 'state' | 'reason'>) => void;
  remove: (ids: string[]) => void;
  removeUser: (userId: string) => void;
};

/**
 * Entries not yet on the server, kept on the phone until they are. Each belongs to the person who
 * made it: after logging out they stay, hidden, and are sent when that person logs in again.
 */
export const useOutbox = create<OutboxState>()(
  persist(
    (set) => ({
      entries: [],
      add: (entry) => set((s) => ({ entries: [...s.entries, entry] })),
      update: (id, change) => set((s) => ({ entries: s.entries.map((e) => (e.id === id ? { ...e, ...change } : e)) })),
      remove: (ids) => set((s) => ({ entries: s.entries.filter((e) => !ids.includes(e.id)) })),
      removeUser: (userId) => set((s) => ({ entries: s.entries.filter((e) => e.userId !== userId) })),
    }),
    {
      name: 'careos-outbox',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (s) => ({ entries: s.entries.filter((e) => e.state !== 'sent') }),
      // The app was closed during a first try: we don't know if it arrived, so send it again.
      merge: (saved, current) => ({
        ...current,
        entries: [
          ...((saved as Pick<OutboxState, 'entries'> | undefined)?.entries ?? []).map((e) =>
            e.state === 'sending' ? { ...e, state: 'waiting' as const } : e,
          ),
          ...current.entries,
        ],
      }),
    },
  ),
);

/** My entries that are not on the server yet, oldest first; for one patient if `circleId` is given. */
export function useMyEntries(circleId?: string) {
  const entries = useOutbox((s) => s.entries);
  const userId = useSessionStore((s) => s.user?.id);
  return useMemo(
    () => entries.filter((e) => e.userId === userId && (!circleId || e.circleId === circleId)),
    [entries, userId, circleId],
  );
}
