import { apiRequest } from './client';

/** "I am OK today" (`/api/care-circles/:circleId/checkin`). The patient taps, everybody sees it. */

export const FEELINGS = ['OK', 'UNWELL', 'CALL_ME', 'COME', 'NEED_THINGS'] as const;
export type Feeling = (typeof FEELINGS)[number];

export type CheckIn = {
  id: string;
  feeling: Feeling;
  at: string;
  /** Day in India, YYYY-MM-DD. */
  date: string;
  /** Still on this phone: the family does not know yet. */
  waiting?: boolean;
};

/** When the family is told that nothing came. */
export type CheckInPlan = { on: boolean; /** "HH:MM" in India. */ time: string; editVersion: number };

export type CheckIns = {
  /** The last 7 days, newest first. */
  entries: CheckIn[];
  plan: CheckInPlan;
  /** Somebody uses CareOS as the patient. */
  hasPatient: boolean;
};

const base = (circleId: string) => `/api/care-circles/${circleId}/checkin`;

export function getCheckIns(circleId: string) {
  return apiRequest<CheckIns>(base(circleId));
}

export function createCheckIn(circleId: string, body: { id: string; feeling: Feeling; at: string }) {
  return apiRequest<unknown>(base(circleId), { method: 'POST', body });
}

export function saveCheckInPlan(circleId: string, body: CheckInPlan) {
  return apiRequest<{ plan: CheckInPlan }>(`${base(circleId)}/plan`, { method: 'PUT', body });
}
