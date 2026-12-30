import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Feeling } from '@/api/checkin.api';
import type { ChatFile, ChatQuote, ForwardFrom, SharedItem } from '@/api/chat.api';
import type { ExpenseInput, Settlement } from '@/api/expenses.api';
import type { Measurements, SymptomInput } from '@/api/health.api';
import type { NoteInput } from '@/api/notes.api';
import type { TaskInput, TaskStatus } from '@/api/tasks.api';
import type { RoutineInput } from '@/api/routine.api';
import type { MedSlot, VitalType } from '@/api/today.api';
import { dropChatFile, type LocalChatFile } from '@/features/chat/files';
import { dropFile, type LocalNoteFile } from '@/features/notes/files';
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
  /** A photo or voice message; the file itself stays in the app's folder until it is sent. */
  noteFile: { noteId: string } & LocalNoteFile;
  vital: { vitalType: VitalType; measurements: Measurements };
  symptom: SymptomInput;
  task: TaskInput;
  /** A meal, a glass of water, sleep, toilet or a walk. */
  routine: RoutineInput;
  /** "I am OK today" or another message of the patient to the whole family. */
  checkin: { feeling: Feeling };
  expense: ExpenseInput;
  /** Photo of the bill of an expense, sent after it; the file stays in the app's folder until then. */
  expenseBill: { expenseId: string; fileName: string };
  /** `from` gave this money back to `to`. */
  expensePayment: Settlement & { date: string };
  taskStatus: { taskId: string; title: string; status: TaskStatus };
  /** `chatWith`: `all`, or the user id of one person. With a file, the text is empty. */
  chat: {
    chatWith: string;
    text: string;
    file?: LocalChatFile;
    /** A medicine, task, note or visit; the server only needs which one, the rest is shown while waiting. */
    share?: SharedItem;
    /** The message it answers; the server only needs its id, the rest is shown while waiting. */
    replyTo?: ChatQuote;
    /** A copy of another message; its text, file or card is only for showing it while waiting. */
    forward?: ForwardFrom & { file?: ChatFile; shared?: SharedItem };
  };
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

/** The files of these entries are not needed any more. */
const dropFiles = (entries: OutboxEntry[]) =>
  entries.forEach((e) => {
    if (e.kind === 'noteFile' || e.kind === 'expenseBill') dropFile(e.body.fileName);
    if (e.kind === 'chat' && e.body.file) dropChatFile(e.body.file);
  });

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
    (set, get) => ({
      entries: [],
      add: (entry) => set((s) => ({ entries: [...s.entries, entry] })),
      update: (id, change) => set((s) => ({ entries: s.entries.map((e) => (e.id === id ? { ...e, ...change } : e)) })),
      remove: (ids) => {
        dropFiles(get().entries.filter((e) => ids.includes(e.id)));
        set((s) => ({ entries: s.entries.filter((e) => !ids.includes(e.id)) }));
      },
      removeUser: (userId) => {
        dropFiles(get().entries.filter((e) => e.userId === userId));
        set((s) => ({ entries: s.entries.filter((e) => e.userId !== userId) }));
      },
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
