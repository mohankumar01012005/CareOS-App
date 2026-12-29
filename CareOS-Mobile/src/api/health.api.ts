import { apiRequestRaw } from './client';
import type { PersonRef, VitalType } from './today.api';

/**
 * Health tracker (`server/src/controllers/healthTracker.controller.js`).
 * NOTE: unlike other modules these endpoints put their payload at the top level
 * (`vitalReading`, `vitalReadings`, `dataPoints`, `doctorsBrief`…) instead of under `data`,
 * so every call here reads the raw envelope.
 */

export type MealContext = 'FASTING' | 'POST_PRANDIAL' | 'BEFORE_MEAL' | 'AFTER_MEAL' | 'BEDTIME' | 'RANDOM';
export type AlertSeverity = 'NORMAL' | 'WARNING' | 'CRITICAL';

export type Measurements = {
  systolic?: number | null;
  diastolic?: number | null;
  pulse?: number | null;
  sugarLevel?: number | null;
  mealContext?: MealContext | null;
  bpm?: number | null;
  spO2?: number | null;
  temperature?: number | null;
  temperatureUnit?: 'F' | 'C';
  weight?: number | null;
  weightUnit?: 'kg' | 'lbs';
};

export type VitalReading = {
  id: string;
  vitalType: VitalType;
  recordedAt: string;
  measurements: Measurements;
  isAbnormal: boolean;
  alertSeverity: AlertSeverity;
  abnormalReasons?: string[];
  recordedBy?: PersonRef;
  notes?: string | null;
};

export type Baseline = {
  /** Number of edits so far; sent back when saving an edit so nobody overwrites a newer one. */
  editVersion?: number;
  bpSystolicMin: number;
  bpSystolicMax: number;
  bpDiastolicMin: number;
  bpDiastolicMax: number;
  heartRateMin: number;
  heartRateMax: number;
  bloodSugarFastingMin: number;
  bloodSugarFastingMax: number;
  bloodSugarPostPrandialMin: number;
  bloodSugarPostPrandialMax: number;
  spO2Min: number;
  temperatureMin: number;
  temperatureMax: number;
  criticalOverrides?: Partial<{
    bpSystolicCriticalHigh: number;
    bpSystolicCriticalLow: number;
    bpDiastolicCriticalHigh: number;
    bpDiastolicCriticalLow: number;
    spO2CriticalLow: number;
    heartRateCriticalHigh: number;
    heartRateCriticalLow: number;
    bloodSugarCriticalHigh: number;
    bloodSugarCriticalLow: number;
    temperatureCriticalHigh: number;
    temperatureCriticalLow: number;
  }>;
  /** Who changed the ranges last; missing while the standard ones are used. */
  configuredBy?: PersonRef;
};

export type TrendPoint = Pick<VitalReading, 'id' | 'recordedAt' | 'measurements' | 'isAbnormal' | 'alertSeverity'>;
export type Trends = { vitalType: VitalType; days: number; points: TrendPoint[]; abnormalCount: number };

export const SYMPTOM_CATEGORIES = [
  'DIZZINESS',
  'PAIN',
  'FATIGUE',
  'FEVER',
  'HEADACHE',
  'BREATHING_DIFFICULTY',
  'NAUSEA',
  'INSOMNIA',
  'CONFUSION',
] as const;
export type SymptomCategory = (typeof SYMPTOM_CATEGORIES)[number] | 'OTHER' | 'DIGESTIVE_ISSUE' | 'MOOD_ALTERATION' | 'MOBILITY_ISSUE';
export type SymptomSeverity = 'MILD' | 'MODERATE' | 'SEVERE' | 'CRITICAL';

export type SymptomInput = {
  symptomCategory: SymptomCategory;
  symptomName: string;
  severity: SymptomSeverity;
  /** When it started (ISO). Defaults to now on the backend. */
  onsetTime?: string;
  durationHours?: number;
  isOngoing: boolean;
};

export type DoctorsBrief = {
  generatedAt: string;
  timeframeDays: number;
  careRecipient: {
    fullName: string;
    dateOfBirth?: string | null;
    gender?: string | null;
    bloodGroup?: string | null;
    knownConditions?: string[];
    allergies?: string[];
  };
  vitalSummary: Partial<
    Record<
      VitalType,
      {
        count: number;
        latest: Measurements;
        latestRecordedAt: string;
        abnormalCount: number;
        /** The last readings, oldest first, for the mini chart. Missing on older servers. */
        points?: { recordedAt: string; measurements: Measurements; isAbnormal: boolean }[];
      }
    >
  >;
  /** The patient's normal ranges (shown behind the mini charts). */
  baseline?: Baseline;
  abnormalAlerts: (TrendPoint & { vitalType: VitalType; abnormalReasons?: string[] })[];
  symptoms: {
    activeCount: number;
    active: { id: string; symptomCategory: SymptomCategory; symptomName: string; severity: SymptomSeverity; onsetTime?: string }[];
    recentTotalInWindow: number;
  };
  medications: {
    activeCount: number;
    adherenceRate: string | number | null;
    doseMetrics?: { totalScheduled: number; taken: number; skipped: number; missed: number };
    list: { id: string; name: string; dosage?: string; form?: string; frequency?: string; foodTiming?: string }[];
  };
  recentHandoverObservations: { id: string; content: string; noteDate: string; urgency: string; authorName?: string }[];
};

const base = (circleId: string) => `/api/care-circles/${circleId}/health`;
type Raw = Record<string, unknown>;
const raw = async (path: string, options?: Parameters<typeof apiRequestRaw>[1]) =>
  (await apiRequestRaw<unknown>(path, options)) as unknown as Raw;

export async function recordVital(
  circleId: string,
  body: { vitalType: VitalType; measurements: Measurements; notes?: string; id?: string; recordedAt?: string },
) {
  const res = await raw(`${base(circleId)}/vitals`, { method: 'POST', body });
  return res.vitalReading as VitalReading;
}

export async function getVital(circleId: string, id: string) {
  const res = await raw(`${base(circleId)}/vitals/${id}`);
  return res.vitalReading as VitalReading;
}

/** Correct a reading. The server checks again whether it is normal. */
export async function updateVital(circleId: string, id: string, measurements: Measurements) {
  const res = await raw(`${base(circleId)}/vitals/${id}`, { method: 'PATCH', body: { measurements } });
  return res.vitalReading as VitalReading;
}

export function deleteVital(circleId: string, id: string) {
  return raw(`${base(circleId)}/vitals/${id}`, { method: 'DELETE' });
}

export async function listVitals(circleId: string, query: { vitalType?: VitalType; limit?: number } = {}) {
  const res = await raw(`${base(circleId)}/vitals`, { query: { limit: 10, ...query } });
  return (res.vitalReadings as VitalReading[] | undefined) ?? [];
}

export async function getTrends(circleId: string, vitalType: VitalType, days: number): Promise<Trends> {
  const res = await raw(`${base(circleId)}/vitals/trends`, { query: { vitalType, days } });
  const summary = (res.summary as { abnormalCount?: number } | undefined) ?? {};
  return {
    vitalType,
    days,
    points: (res.dataPoints as TrendPoint[] | undefined) ?? [],
    abnormalCount: summary.abnormalCount ?? 0,
  };
}

export async function getBaseline(circleId: string) {
  const res = await raw(`${base(circleId)}/baseline`);
  return res.baseline as Baseline;
}

/** Caretakers and doctors. Used for readings saved from now on. */
export async function saveBaseline(circleId: string, body: Partial<Baseline>) {
  const res = await raw(`${base(circleId)}/baseline`, { method: 'PUT', body });
  return res.baseline as Baseline;
}

export async function recordSymptom(circleId: string, body: SymptomInput & { id?: string }) {
  const res = await raw(`${base(circleId)}/symptoms`, { method: 'POST', body });
  return res.symptomLog as { id: string };
}

export async function getDoctorsBrief(circleId: string, days = 30) {
  const res = await raw(`${base(circleId)}/doctors-brief`, { query: { days } });
  return res.doctorsBrief as DoctorsBrief;
}
