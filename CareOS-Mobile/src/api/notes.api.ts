import { apiRequest, apiRequestRaw } from './client';
import type { PersonRef } from './today.api';

/**
 * Duty notes / shift handover (`server/src/controllers/careNote.controller.js`).
 * Notes have no photo field on the backend yet, so photos are not sent.
 */

export const NOTE_CATEGORIES = [
  'HANDOVER',
  'GENERAL',
  'INCIDENT',
  'DOCTOR_VISIT',
  'MEDICATION_OBSERVATION',
  'VITALS_DIET',
  'NIGHT_ROUTINE',
] as const;
export type NoteCategory = (typeof NOTE_CATEGORIES)[number];

export const NOTE_SHIFTS = ['morning', 'afternoon', 'evening', 'night'] as const;
export type NoteShift = (typeof NOTE_SHIFTS)[number] | 'none';
export type NoteUrgency = 'NORMAL' | 'IMPORTANT' | 'URGENT';

export const APPETITE = ['poor', 'fair', 'good', 'excellent'] as const;
export const MOODS = ['calm', 'happy', 'anxious', 'tired', 'irritable', 'confused'] as const;
export const BOWEL = ['none', 'normal', 'loose', 'constipated'] as const;
export type Appetite = (typeof APPETITE)[number];
export type Mood = (typeof MOODS)[number];
export type Bowel = (typeof BOWEL)[number];

export type VitalsSnapshot = {
  bpSystolic?: number | null;
  bpDiastolic?: number | null;
  heartRate?: number | null;
  bloodSugar?: number | null;
  temperature?: number | null;
  spO2?: number | null;
};

export type DietMood = { appetite?: Appetite | null; mood?: Mood | null; bowelMovement?: Bowel | null };

export type Note = {
  /** Number of edits so far; sent back when saving an edit so nobody overwrites a newer one. */
  editVersion?: number;
  id: string;
  title?: string | null;
  content: string;
  category: NoteCategory;
  shift?: NoteShift | null;
  noteDate: string;
  urgency: NoteUrgency;
  vitalsSnapshot?: VitalsSnapshot | null;
  dietMood?: DietMood | null;
  isPinned?: boolean;
  acknowledgedBy?: { user: PersonRef | string; acknowledgedAt: string }[];
  author?: PersonRef;
  createdAt: string;
  editedAt?: string | null;
  editedBy?: PersonRef;
  /** Still on this phone, not on the server yet (features/outbox). */
  waiting?: boolean;
};

export type NoteInput = {
  content: string;
  category: NoteCategory;
  shift: NoteShift;
  urgency: NoteUrgency;
  noteDate: string;
  vitalsSnapshot?: VitalsSnapshot;
  dietMood?: DietMood;
};

export type DailyNoteSummary = {
  date: string;
  summary: {
    totalNotesCount: number;
    urgentNotesCount: number;
    handoverCount: number;
    vitalsLoggedCount: number;
    latestVitals?: VitalsSnapshot | null;
  };
};

const base = (circleId: string) => `/api/care-circles/${circleId}/notes`;

export async function listNotes(circleId: string, query: { category?: NoteCategory; urgency?: NoteUrgency; limit?: number } = {}) {
  const res = await apiRequestRaw<{ notes: Note[] }>(base(circleId), { query: { limit: 30, ...query } });
  return { notes: res.data?.notes ?? [], total: (res as unknown as { total?: number }).total ?? 0 };
}

export function getDailyNoteSummary(circleId: string, date: string) {
  return apiRequest<DailyNoteSummary>(`${base(circleId)}/summary/daily`, { query: { date } });
}

export async function createNote(circleId: string, body: NoteInput & { id?: string; writtenAt?: string }) {
  const data = await apiRequest<{ note: Note }>(base(circleId), { method: 'POST', body });
  return data.note;
}

export async function getNote(circleId: string, noteId: string) {
  const data = await apiRequest<{ note: Note }>(`${base(circleId)}/${noteId}`);
  return data.note;
}

/** Author or a caretaker. New words also clear everybody's "Seen" marks. */
export async function updateNote(circleId: string, noteId: string, body: Partial<NoteInput> & { editVersion?: number }) {
  const data = await apiRequest<{ note: Note }>(`${base(circleId)}/${noteId}`, { method: 'PATCH', body });
  return data.note;
}

export async function acknowledgeNote(circleId: string, noteId: string) {
  const data = await apiRequest<{ note: Note }>(`${base(circleId)}/${noteId}/acknowledge`, { method: 'POST' });
  return data.note;
}

export async function pinNote(circleId: string, noteId: string, isPinned: boolean) {
  const data = await apiRequest<{ note: Note }>(`${base(circleId)}/${noteId}/pin`, { method: 'PATCH', body: { isPinned } });
  return data.note;
}

export function deleteNote(circleId: string, noteId: string) {
  return apiRequest<{ noteId: string }>(`${base(circleId)}/${noteId}`, { method: 'DELETE' });
}

/** Has this person already tapped "Seen ✓" on the note? */
export function isSeenBy(note: Note, userId?: string) {
  if (!userId) return false;
  return (note.acknowledgedBy ?? []).some((a) => {
    const u = a.user;
    const id = typeof u === 'string' ? u : (u?.id ?? u?._id);
    return id === userId;
  });
}
