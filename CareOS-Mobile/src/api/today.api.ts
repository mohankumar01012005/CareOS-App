import { apiRequest, apiRequestRaw } from './client';
import type { Note } from './notes.api';

/**
 * Endpoints behind the Home "Today" screen. Shapes follow the backend controllers
 * (`server/src/controllers/*.controller.js`). Everything is scoped to one care circle.
 */

export type PersonRef = { _id?: string; id?: string; name?: string; email?: string } | null;

// ---------------------------------------------------------------------------
// Medicines
// ---------------------------------------------------------------------------

export type MedSlot = 'morning' | 'afternoon' | 'evening' | 'night' | 'as_needed';
export type FoodTiming = 'with_meal' | 'before_meal' | 'after_meal' | 'empty_stomach' | 'no_restriction';

export type DoseStatus = 'TAKEN' | 'SKIPPED' | 'MISSED' | 'RESCHEDULED';

export type DoseLog = {
  id: string;
  slot: MedSlot;
  scheduledDate: string;
  scheduledTime?: string | null;
  status: DoseStatus;
  administeredBy?: PersonRef;
  administeredAt?: string | null;
  quantityTaken?: number;
  notes?: string | null;
  skipReason?: string | null;
  createdAt?: string;
};

export type ScheduleItem = {
  medicationId: string;
  name: string;
  dosage?: string;
  form?: string;
  /** Address of the photo of the strip or bottle. */
  photo?: string | null;
  doseQuantity?: number;
  scheduledTime?: string | null;
  instructions?: string | null;
  foodTiming?: FoodTiming | null;
  stockRemaining?: number | null;
  isLogged: boolean;
  logStatus: DoseStatus | 'PENDING';
  doseLog?: DoseLog | null;
};

export type ScheduleSlot = {
  slot: MedSlot;
  label: string;
  scheduledTime?: string | null;
  status: string;
  items: ScheduleItem[];
};

export type TodaySchedule = {
  date: string;
  summary: {
    totalScheduledCount: number;
    totalCompletedCount: number;
    totalSkippedCount: number;
    pendingCount: number;
    adherenceRate: number;
  };
  timeline: Partial<Record<MedSlot, ScheduleSlot>>;
};

export type Medication = {
  id?: string;
  _id?: string;
  name: string;
  dosage?: string;
  frequency?: string;
  form?: string;
  photo?: string | null;
  foodTiming?: FoodTiming | null;
  status: 'ACTIVE' | 'PAUSED' | 'DISCONTINUED';
  schedule?: { slot: MedSlot; time?: string | null; doseQuantity?: number }[];
  startDate?: string | null;
  endDate?: string | null;
  stock?: { tracked?: boolean; currentQuantity?: number; lowStockThreshold?: number; unit?: string } | null;
};

export function getTodaySchedule(circleId: string, date: string) {
  return apiRequest<TodaySchedule>(`/api/care-circles/${circleId}/medications/schedule/today`, { query: { date } });
}

export async function listMedications(circleId: string) {
  const data = await apiRequest<{ medications: Medication[] }>(`/api/care-circles/${circleId}/medications`, {
    query: { status: 'ACTIVE' },
  });
  return data.medications ?? [];
}

export function recordDose(
  circleId: string,
  medicationId: string,
  body: {
    slot: MedSlot;
    scheduledDate: string;
    status: 'TAKEN' | 'SKIPPED';
    quantityTaken?: number;
    skipReason?: string;
    id?: string;
    administeredAt?: string;
  },
) {
  return apiRequest<{ stockRemaining?: number }>(`/api/care-circles/${circleId}/medications/${medicationId}/doses`, {
    method: 'POST',
    body,
  });
}

// ---------------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------------

export type TaskSlot = 'morning' | 'afternoon' | 'evening' | 'night' | 'anytime';
export type TaskCategory = 'MEDICATION' | 'VITALS' | 'MEALS' | 'MOBILITY' | 'APPOINTMENT' | 'ERRAND' | 'HYGIENE' | 'GENERAL';

export type CareTask = {
  id: string;
  title: string;
  category: TaskCategory;
  priority: 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
  status: 'PENDING' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
  dueDate: string;
  timeSlot?: TaskSlot | null;
  exactTime?: string | null;
  assignedTo?: PersonRef;
  completedBy?: PersonRef;
  completedAt?: string | null;
};

export type TodayTasks = {
  date: string;
  summary: { totalCount: number; completedCount: number; pendingCount: number; cancelledCount: number; completionPercentage: number };
  timeline: Record<TaskSlot, { slot: TaskSlot; label: string; items: CareTask[] }>;
};

export function getTodayTasks(circleId: string, date: string) {
  return apiRequest<TodayTasks>(`/api/care-circles/${circleId}/tasks/summary/today`, { query: { date } });
}

// ---------------------------------------------------------------------------
// Duty notes
// ---------------------------------------------------------------------------

export type CareNote = Note;

/**
 * Newest note of type Handover. (The backend's /notes/recent/handover also returns any note
 * that has a shift set, so an urgent incident would show up as the handover.)
 */
export async function getLatestHandover(circleId: string) {
  const data = await apiRequest<{ notes: CareNote[] }>(`/api/care-circles/${circleId}/notes`, {
    query: { category: 'HANDOVER', limit: 1 },
  });
  return data.notes?.[0] ?? null;
}

// ---------------------------------------------------------------------------
// Health alerts
// ---------------------------------------------------------------------------

export type VitalType =
  | 'BLOOD_PRESSURE'
  | 'BLOOD_SUGAR'
  | 'HEART_RATE'
  | 'OXYGEN_SATURATION'
  | 'TEMPERATURE'
  | 'WEIGHT'
  | 'RESPIRATORY_RATE';

export type VitalAlert = {
  id: string;
  vitalType: VitalType;
  recordedAt: string;
  measurements: {
    systolic?: number;
    diastolic?: number;
    pulse?: number;
    sugarLevel?: number;
    bpm?: number;
    spO2?: number;
    temperature?: number;
    temperatureUnit?: string;
    weight?: number;
    weightUnit?: string;
    respiratoryRate?: number;
  };
  alertSeverity: 'NORMAL' | 'WARNING' | 'CRITICAL';
  abnormalReasons?: string[];
  recordedBy?: PersonRef;
};

/** Latest abnormal reading, or null. (This endpoint returns `alerts` at the top level, not in `data`.) */
export async function getLatestAlert(circleId: string) {
  const res = await apiRequestRaw<unknown>(`/api/care-circles/${circleId}/health/vitals/alerts`, { query: { limit: 1 } });
  const alerts = (res as unknown as { alerts?: VitalAlert[] }).alerts ?? [];
  return alerts[0] ?? null;
}

/** Abnormal readings, newest first (up to `limit`). Optionally only CRITICAL or WARNING. */
export async function getAlerts(circleId: string, query: { limit?: number; severity?: 'CRITICAL' | 'WARNING' } = {}) {
  const res = await apiRequestRaw<unknown>(`/api/care-circles/${circleId}/health/vitals/alerts`, { query: { limit: 50, ...query } });
  return (res as unknown as { alerts?: VitalAlert[] }).alerts ?? [];
}
