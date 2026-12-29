import { ApiError } from '@/api/errors';
import type { MedSlot } from '@/api/today.api';
import type { RoutineInput } from '@/api/routine.api';
import { routineDate } from '@/features/routine/routine';
import { saveEntry } from '@/features/outbox/outbox';
import { localDateString } from '@/utils/time';

export type ReminderDose = { medicationId: string; name: string; slot: MedSlot; quantity: number };
export type ReminderData = { type: 'MEDICINE'; circleId: string; at: number; doses: ReminderDose[] };

export type RoutineReminderData = { type: 'ROUTINE'; circleId: string; at: number; marks: Omit<RoutineInput, 'date'>[] };

/** Families mark late doses too, but an old reminder must not mark the wrong day by accident. */
const LATE_LIMIT = 4 * 60 * 60_000;

export function canStillMark(at: number, now = Date.now()) {
  return localDateString(new Date(at)) === localDateString(new Date(now)) || (now >= at && now - at < LATE_LIMIT);
}

/**
 * "Given ✓" was tapped: marks every medicine of the reminder, for the day it was due. Works without internet
 * (features/outbox). Returns the error of a dose that was not saved, or null. Already marked by someone else is fine.
 */
export async function markGiven({ circleId, at, doses }: ReminderData) {
  let failed: unknown = null;
  for (const dose of doses) {
    try {
      await saveEntry(circleId, 'dose', {
        medicationId: dose.medicationId,
        name: dose.name,
        slot: dose.slot,
        scheduledDate: localDateString(new Date(at)),
        status: 'TAKEN',
        quantityTaken: dose.quantity,
      });
    } catch (error) {
      if (!(error instanceof ApiError && error.code === 'DOSE_ALREADY_LOGGED')) failed = error;
    }
  }
  return failed;
}

/** "Done ✓" under a gentle reminder: marks everything it named, now. Returns the error of one that was not saved, or null. */
export async function markRoutine({ circleId, marks }: RoutineReminderData) {
  let failed: unknown = null;
  for (const mark of marks) {
    try {
      await saveEntry(circleId, 'routine', { ...mark, date: routineDate(mark.what) });
    } catch (error) {
      failed = error;
    }
  }
  return failed;
}
