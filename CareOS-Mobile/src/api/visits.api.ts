import { apiRequest } from './client';

/** Doctor visits (`/api/care-circles/:circleId/visits`). Everyone can read; the server checks who may change what. */

export const CARRY_KEYS = ['PRESCRIPTIONS', 'REPORTS', 'MEDICINES', 'READINGS', 'ID_CARD', 'INSURANCE', 'MONEY'] as const;
export type CarryKey = (typeof CARRY_KEYS)[number];

type Person = { id?: string; _id?: string; name?: string; profilePhoto?: string | null } | null;

export type CarryItem = { _id: string; key?: CarryKey | null; text?: string | null; done: boolean };
export type VisitQuestion = { _id: string; text: string; done: boolean; addedBy?: Person };
export type VisitStatus = 'PLANNED' | 'DONE' | 'CANCELLED';
/** The linked doctor's answer; null when no doctor in CareOS is linked. */
export type VisitRequestStatus = 'PENDING' | 'ACCEPTED' | 'RESCHEDULED' | 'CANCELLED';
export type VisitRequest = {
  status: VisitRequestStatus | null;
  /** The doctor's reason for moving or cancelling. */
  note?: string | null;
  answeredAt?: string | null;
  /** The day and time before the doctor moved it. */
  fromDate?: string | null;
  fromTime?: string | null;
};
export type VisitAnswer = { answer: 'ACCEPT' | 'RESCHEDULE' | 'CANCEL'; note?: string | null; date?: string; time?: string | null; editVersion?: number };

export type DoctorVisit = {
  id: string;
  doctorName: string;
  /** A doctor of this family who uses CareOS; they are asked to accept, reschedule or cancel. */
  doctor?: Person;
  request?: VisitRequest | null;
  place?: string | null;
  phone?: string | null;
  /** YYYY-MM-DD */
  date: string;
  /** HH:MM */
  time?: string | null;
  reason?: string | null;
  /** Who goes along. */
  companion?: Person;
  carry: CarryItem[];
  questions: VisitQuestion[];
  status: VisitStatus;
  doctorSaid?: string | null;
  createdBy?: Person;
  /** Number of edits so far; sent back when saving so nobody overwrites a newer one. */
  editVersion?: number;
};

export type VisitPlan = {
  /** User id of a doctor of this family, or null. */
  doctor: string | null;
  doctorName: string;
  place: string | null;
  phone: string | null;
  date: string;
  time: string | null;
  reason: string | null;
  companion: string | null;
  carry: { _id?: string; key?: CarryKey | null; text?: string | null; done?: boolean }[];
  questions: { _id?: string; text: string; done?: boolean }[];
};
export type VisitPatch = Partial<VisitPlan> & { status?: VisitStatus; doctorSaid?: string | null; editVersion?: number };

const base = (circleId: string) => `/api/care-circles/${circleId}/visits`;
type One = { visit: DoctorVisit };

export async function listVisits(circleId: string) {
  return (await apiRequest<{ visits: DoctorVisit[] }>(base(circleId))).visits;
}

/** `id` is made on the phone, so a visit whose reply was lost is not saved twice. */
export async function createVisit(circleId: string, body: VisitPlan & { id: string }) {
  return (await apiRequest<One>(base(circleId), { method: 'POST', body })).visit;
}

export async function updateVisit(circleId: string, id: string, body: VisitPatch) {
  return (await apiRequest<One>(`${base(circleId)}/${id}`, { method: 'PATCH', body })).visit;
}

/** The visit's doctor accepts, moves or cancels it. */
export async function answerVisit(circleId: string, id: string, body: VisitAnswer) {
  return (await apiRequest<One>(`${base(circleId)}/${id}/answer`, { method: 'POST', body })).visit;
}

/** Tick one thing to carry or one question. */
export async function tickVisitItem(circleId: string, id: string, itemId: string, done: boolean) {
  return (await apiRequest<One>(`${base(circleId)}/${id}/items/${itemId}`, { method: 'PATCH', body: { done } })).visit;
}

export async function addVisitQuestion(circleId: string, id: string, body: { id: string; text: string }) {
  return (await apiRequest<One>(`${base(circleId)}/${id}/questions`, { method: 'POST', body })).visit;
}

export function deleteVisit(circleId: string, id: string) {
  return apiRequest<unknown>(`${base(circleId)}/${id}`, { method: 'DELETE' });
}
