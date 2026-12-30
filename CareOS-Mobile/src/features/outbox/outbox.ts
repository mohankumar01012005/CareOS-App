import { onlineManager } from '@tanstack/react-query';

import { sendMessage } from '@/api/chat.api';
import { createCheckIn } from '@/api/checkin.api';
import { ApiError, getErrorMessageKey } from '@/api/errors';
import { createExpense, saveBill, savePayment } from '@/api/expenses.api';
import { recordSymptom, recordVital, type VitalReading } from '@/api/health.api';
import { updateDoseLog } from '@/api/medicines.api';
import { addNoteFile, createNote } from '@/api/notes.api';
import { createRoutineEntry } from '@/api/routine.api';
import { createTask, setTaskStatus } from '@/api/tasks.api';
import { recordDose } from '@/api/today.api';
import { sendChatFile } from '@/features/chat/send-file';
import { localUri } from '@/features/notes/files';
import { queryClient } from '@/lib/query-client';
import { useSessionStore } from '@/store/session-store';

import { useOutbox, type JobKind, type Jobs, type OutboxEntry } from './store';

/** Don't wait longer than this for the lists to refresh before forgetting a sent entry. */
const REFRESH_MAX_MS = 8000;

export type SaveResult = {
  /** True: kept on this phone, will be sent when the internet is back. */
  queued: boolean;
  /** Id of the saved record (made on the phone). */
  id: string;
  /** The saved reading, when a reading reached the server. */
  reading?: VitalReading;
};

/** 24 hex characters, like the ids the server makes itself: time first, then random. */
export function newEntryId(now = Date.now()) {
  const random = () =>
    Math.floor(Math.random() * 0x100000000)
      .toString(16)
      .padStart(8, '0');
  return Math.floor(now / 1000).toString(16).padStart(8, '0') + random() + random();
}

/** Worth trying again later: no internet, slow internet, or the server has a problem. */
const isTemporary = (error: unknown) =>
  error instanceof ApiError &&
  (error.isNetworkError || error.status >= 500 || error.status === 429 || error.code === 'FILE_NOT_UPLOADED');

/**
 * Files in the chat can take minutes. They have their own line, so a video never holds up a dose or an SOS note.
 */
const LANES = ['quick', 'files'] as const;
type Lane = (typeof LANES)[number];
const laneOf = (e: OutboxEntry): Lane => (e.kind === 'chat' && e.body.file ? 'files' : 'quick');

async function send({ id, circleId, at, ...job }: OutboxEntry): Promise<VitalReading | undefined> {
  switch (job.kind) {
    case 'dose': {
      const { medicationId, name: _name, doseLogId, ...dose } = job.body;
      if (doseLogId) await updateDoseLog(circleId, doseLogId, { status: dose.status, skipReason: null, administeredAt: at });
      else await recordDose(circleId, medicationId, { ...dose, id, administeredAt: at });
      return undefined;
    }
    case 'note':
      await createNote(circleId, { ...job.body, id, writtenAt: at });
      return undefined;
    case 'noteFile': {
      const { noteId, fileName, mimeType, durationSeconds } = job.body;
      await addNoteFile(circleId, noteId, { id, uri: localUri(fileName), name: fileName, mimeType, durationSeconds });
      return undefined;
    }
    case 'vital':
      return recordVital(circleId, { ...job.body, id, recordedAt: at });
    case 'symptom':
      await recordSymptom(circleId, { ...job.body, onsetTime: job.body.onsetTime ?? at, id });
      return undefined;
    case 'task':
      await createTask(circleId, { ...job.body, id });
      return undefined;
    case 'routine':
      await createRoutineEntry(circleId, { ...job.body, id, at });
      return undefined;
    case 'checkin':
      await createCheckIn(circleId, { ...job.body, id, at });
      return undefined;
    case 'expense':
      await createExpense(circleId, { ...job.body, id });
      return undefined;
    case 'expenseBill':
      await saveBill(circleId, job.body.expenseId, localUri(job.body.fileName));
      return undefined;
    case 'expensePayment':
      await savePayment(circleId, { ...job.body, id });
      return undefined;
    case 'taskStatus':
      await setTaskStatus(circleId, job.body.taskId, job.body.status, at);
      return undefined;
    case 'chat': {
      const { chatWith, text, file, share, forward } = job.body;
      const replyTo = job.body.replyTo?.id;
      if (file) await sendChatFile(circleId, chatWith, id, file, replyTo);
      else if (forward) await sendMessage(circleId, chatWith, { id, forward: { from: forward.from, messageId: forward.messageId } });
      else await sendMessage(circleId, chatWith, { id, text, replyTo, share: share?.id ? { kind: share.kind, id: share.id } : undefined });
      return undefined;
    }
  }
}

/** Chat messages, expenses, the daily routine and "I am OK today" have their own lists; everything else is under 'today'. */
const listOf = (kind: JobKind) => (kind === 'chat' || kind === 'routine' || kind === 'checkin' ? kind : kind.startsWith('expense') ? 'expenses' : 'today');
const refresh = ({ kind, circleId }: OutboxEntry) => queryClient.invalidateQueries({ queryKey: [listOf(kind), circleId] });

/** Reload the lists, and only then forget the sent entries, so nothing jumps back on screen for a moment. */
async function finish(sent: OutboxEntry[]) {
  const lists = [...new Map(sent.map((e) => [`${listOf(e.kind)}|${e.circleId}`, e])).values()];
  await Promise.race([
    Promise.allSettled(lists.map(refresh)),
    new Promise((resolve) => setTimeout(resolve, REFRESH_MAX_MS)),
  ]);
  useOutbox.getState().remove(sent.map((e) => e.id));
}

/** After a failed try, keep new entries on the phone straight away for this long instead of waiting again. */
const DOWN_MS = 30_000;
const downAt = { quick: 0, files: 0 };
/** Saves take turns, so "give now" never overtakes the skip it belongs to. */
const turn: Record<Lane, Promise<unknown>> = { quick: Promise.resolve(), files: Promise.resolve() };

/**
 * Save something now, or keep it on the phone if it cannot be sent. Throws only when the server
 * refuses it (no permission, already marked…). It is written to the phone before the first try, so
 * closing the app in the middle never loses it.
 */
export function saveEntry<K extends JobKind>(circleId: string, kind: K, body: Jobs[K]): Promise<SaveResult> {
  const online = onlineManager.isOnline();
  const entry = {
    id: newEntryId(),
    userId: useSessionStore.getState().user?.id ?? '',
    circleId,
    at: new Date().toISOString(),
    kind,
    body,
    state: online ? 'sending' : 'waiting',
  } as OutboxEntry;
  useOutbox.getState().add(entry);
  if (!online) return Promise.resolve({ queued: true, id: entry.id });

  const lane = laneOf(entry);
  const result = turn[lane].then(() => firstTry(entry, lane));
  turn[lane] = result.catch(() => {});
  return result;
}

async function firstTry(entry: OutboxEntry, lane: Lane): Promise<SaveResult> {
  const { update, remove } = useOutbox.getState();
  const keep = () => {
    update(entry.id, { state: 'waiting' });
    return { queued: true, id: entry.id };
  };
  if (Date.now() - downAt[lane] < DOWN_MS) return keep();
  // Older entries go first.
  const olderWaiting = () => useOutbox.getState().entries.some((e) => e.userId === entry.userId && e.state === 'waiting' && laneOf(e) === lane);
  if (olderWaiting()) {
    await sendLane(lane);
    if (olderWaiting()) return keep();
  }
  try {
    const reading = await send(entry);
    update(entry.id, { state: 'sent' });
    void finish([entry]);
    return { queued: false, id: entry.id, reading };
  } catch (error) {
    if (isTemporary(error)) {
      downAt[lane] = Date.now();
      return keep();
    }
    // Nobody is looking at a form any more for files and chat messages: keep it and say so, do not lose it.
    if (entry.kind === 'noteFile' || entry.kind === 'expenseBill' || entry.kind === 'chat') update(entry.id, { state: 'failed', reason: getErrorMessageKey(error) });
    else remove([entry.id]);
    void refresh(entry);
    throw error;
  }
}

const running: Record<Lane, Promise<void> | null> = { quick: null, files: null };

/** Send everything that is waiting, oldest first. Stops at the first sign of no internet. */
export async function sendWaiting(): Promise<void> {
  await Promise.all(LANES.map(sendLane));
}

function sendLane(lane: Lane): Promise<void> {
  return (running[lane] ??= sendAll(lane).finally(() => {
    running[lane] = null;
  }));
}

async function sendAll(lane: Lane) {
  const sent: OutboxEntry[] = [];
  for (;;) {
    const { status, user } = useSessionStore.getState();
    const { entries, update } = useOutbox.getState();
    const next = entries.find((e) => e.userId === user?.id && e.state === 'waiting' && laneOf(e) === lane);
    if (status !== 'signedIn' || !next) break;
    try {
      await send(next);
      downAt[lane] = 0;
      update(next.id, { state: 'sent' });
      sent.push(next);
    } catch (error) {
      // Login ended (401): keep it for when this person logs in again.
      if (isTemporary(error) || (error instanceof ApiError && error.status === 401)) break;
      update(next.id, { state: 'failed', reason: getErrorMessageKey(error) });
    }
  }
  if (sent.length) void finish(sent);
}

/** "Try again" on an entry the server refused. */
export function retryEntry(id: string) {
  useOutbox.getState().update(id, { state: 'waiting', reason: undefined });
  return sendWaiting();
}
