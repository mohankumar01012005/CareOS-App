import { apiRequest } from './client';
import type { DoseLog, FoodTiming, Medication, MedSlot } from './today.api';

/**
 * Medicine endpoints (`/api/care-circles/:circleId/medications`). Today's schedule and
 * one-tap dose recording live in `today.api.ts`, shared with the Home screen.
 */

export const MED_FORMS = ['tablet', 'capsule', 'syrup', 'injection', 'drops', 'ointment', 'inhaler', 'powder'] as const;
export type MedForm = (typeof MED_FORMS)[number] | 'other';

export type MedicationDetail = Medication & {
  /** Number of edits so far; sent back when saving an edit so nobody overwrites a newer one. */
  editVersion?: number;
  id: string;
  genericName?: string | null;
  form?: MedForm;
  formDetails?: string | null;
  frequency?: string;
  instructions?: string | null;
  foodTiming?: FoodTiming;
  prescribedBy?: { doctorName?: string | null; specialty?: string | null; hospital?: string | null } | null;
  startDate?: string | null;
  endDate?: string | null;
  createdBy?: { name?: string } | null;
  updatedAt?: string;
  stock?: {
    tracked?: boolean;
    currentQuantity?: number;
    lowStockThreshold?: number;
    unit?: string;
    packageSize?: number;
    pharmacy?: string | null;
  } | null;
};

export type MedicationDetailResponse = {
  medication: MedicationDetail;
  recentDoses: DoseLog[];
  telemetry: { dailyDoseCount: number; daysRemaining: number; isLowStock: boolean };
};

export type AdherenceStats = {
  averageAdherenceRate: number;
  streakDays: number;
  history: { date: string; scheduled: number; taken: number; skipped: number; percentage: number }[];
};

export function getMedication(circleId: string, medicationId: string) {
  return apiRequest<MedicationDetailResponse>(`/api/care-circles/${circleId}/medications/${medicationId}`);
}

export function getAdherence(circleId: string) {
  return apiRequest<AdherenceStats>(`/api/care-circles/${circleId}/medications/adherence/stats`);
}

/** Change a recorded dose, e.g. a skipped dose that was given later ("Give now"). */
export function updateDoseLog(
  circleId: string,
  doseLogId: string,
  body: { status?: 'TAKEN' | 'SKIPPED'; skipReason?: string | null; administeredAt?: string },
) {
  return apiRequest<{ doseLog: DoseLog }>(`/api/care-circles/${circleId}/medications/doses/${doseLogId}`, {
    method: 'PATCH',
    body,
  });
}

export function refillStock(circleId: string, medicationId: string, quantity: number) {
  return apiRequest<{ medicationId: string }>(`/api/care-circles/${circleId}/medications/${medicationId}/refill`, {
    method: 'PATCH',
    body: { quantity },
  });
}

export type NewMedication = {
  name: string;
  dosage: string;
  form?: Exclude<MedForm, 'other'>;
  schedule: { slot: MedSlot; time?: string; doseQuantity?: number }[];
  foodTiming?: FoodTiming;
  instructions?: string;
  prescribedBy?: { doctorName?: string };
  stock?: { tracked: boolean; currentQuantity: number; lowStockThreshold?: number; unit?: string };
};

export function createMedication(circleId: string, body: NewMedication) {
  return apiRequest<{ medication: MedicationDetail }>(`/api/care-circles/${circleId}/medications`, {
    method: 'POST',
    body,
  });
}

export type MedicationUpdate = Partial<Omit<NewMedication, 'stock' | 'prescribedBy'>> & {
  stock?: { tracked: boolean; currentQuantity?: number; lowStockThreshold?: number };
  prescribedBy?: { doctorName?: string | null };
  status?: 'ACTIVE' | 'PAUSED' | 'DISCONTINUED';
  editVersion?: number;
};

export function updateMedication(circleId: string, medicationId: string, body: MedicationUpdate) {
  return apiRequest<{ medication: MedicationDetail }>(`/api/care-circles/${circleId}/medications/${medicationId}`, {
    method: 'PATCH',
    body,
  });
}

/** POST …/photo — a JPEG of the strip or bottle, replaces the old one. */
export function saveMedicinePhoto(circleId: string, medicationId: string, uri: string) {
  const form = new FormData();
  // React Native's FormData takes { uri, name, type } for files (sent via XHR in client.ts).
  form.append('file', { uri, name: 'medicine.jpg', type: 'image/jpeg' } as unknown as Blob);
  return apiRequest<{ medication: MedicationDetail }>(`/api/care-circles/${circleId}/medications/${medicationId}/photo`, {
    method: 'POST',
    body: form,
    timeoutMs: 60_000,
  });
}

export function removeMedicinePhoto(circleId: string, medicationId: string) {
  return apiRequest<{ medication: MedicationDetail }>(`/api/care-circles/${circleId}/medications/${medicationId}/photo`, { method: 'DELETE' });
}

/** Stops a medicine (backend marks it DISCONTINUED; its dose history is kept). */
export function stopMedication(circleId: string, medicationId: string) {
  return apiRequest<unknown>(`/api/care-circles/${circleId}/medications/${medicationId}`, { method: 'DELETE' });
}
