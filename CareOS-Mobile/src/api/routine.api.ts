import type { WithMode } from './circles.api';
import { apiRequest } from './client';

/** Meals, water, sleep, toilet and walking (`/api/care-circles/:circleId/routine`). Everybody sees it; who is with the patient marks. */

export const MEALS = ['BREAKFAST', 'LUNCH', 'SNACK', 'DINNER'] as const;
export type Meal = (typeof MEALS)[number];
export type RoutineKind = 'MEAL' | 'WATER' | 'SLEEP' | 'TOILET' | 'WALK';
/** START: went to sleep. END: woke up. */
export type RoutineWhat = Meal | 'START' | 'END' | null;

/** The optional detail for each kind. */
export const HOW = {
  MEAL: ['ALL', 'HALF', 'LITTLE'],
  WATER: [],
  SLEEP: ['WELL', 'BADLY'],
  TOILET: ['URINE', 'NORMAL', 'LOOSE', 'HARD'],
  WALK: ['M10', 'M20', 'M30', 'M60'],
} as const satisfies Record<RoutineKind, readonly string[]>;
export type RoutineHow = (typeof HOW)[RoutineKind][number];

export type RoutineEntry = {
  id: string;
  kind: RoutineKind;
  what: RoutineWhat;
  how: RoutineHow | null;
  at: string;
  /** Day on the phone that marked it, YYYY-MM-DD. */
  date: string;
  by: { id: string; name?: string } | null;
  /** Still on this phone, not on the server yet. */
  waiting?: boolean;
};

export const PLAN_TIMES = [...MEALS, 'WALK', 'SLEEP'] as const;
export type PlanTime = (typeof PLAN_TIMES)[number];
/** When the phones remind. Null and 0 = off. */
export type RoutinePlan = {
  times: Record<PlanTime, string | null>;
  /** Hours between two reminders. */
  waterEvery: number;
  toiletEvery: number;
  /** Glasses in a day; 0 = no number. */
  waterGoal: number;
  editVersion: number;
};

export type RoutineDay = {
  date: string;
  /** Oldest first. */
  entries: RoutineEntry[];
  /** The last sleep entry of an earlier day: went to sleep yesterday, woke up today. */
  sleepBefore: RoutineEntry | null;
  plan: RoutinePlan;
};

export type RoutineInput = Pick<RoutineEntry, 'kind' | 'what' | 'date'>;

const base = (circleId: string) => `/api/care-circles/${circleId}/routine`;

export function getRoutineDay(circleId: string, date: string) {
  return apiRequest<RoutineDay>(`${base(circleId)}?date=${date}`);
}

export function createRoutineEntry(circleId: string, body: RoutineInput & { id: string; at: string }) {
  return apiRequest<unknown>(base(circleId), { method: 'POST', body });
}

export function updateRoutineEntry(circleId: string, id: string, body: { how?: RoutineHow | null; at?: string }) {
  return apiRequest<unknown>(`${base(circleId)}/${id}`, { method: 'PATCH', body });
}

export function deleteRoutineEntry(circleId: string, id: string) {
  return apiRequest<unknown>(`${base(circleId)}/${id}`, { method: 'DELETE' });
}

export function saveRoutinePlan(circleId: string, body: RoutinePlan) {
  return apiRequest<{ plan: RoutinePlan }>(`${base(circleId)}/plan`, { method: 'PUT', body });
}

/** "I am with the patient": the caretakers are asked. */
export function askWithPatient(circleId: string) {
  return apiRequest<unknown>(`${base(circleId)}/ask`, { method: 'POST' });
}

export function setWithPatient(circleId: string, memberId: string, mode: WithMode) {
  return apiRequest<unknown>(`${base(circleId)}/with-patient/${memberId}`, { method: 'PUT', body: { mode } });
}
