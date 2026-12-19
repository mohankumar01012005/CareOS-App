import type { Baseline, MealContext, Measurements, SymptomCategory, SymptomSeverity } from '@/api/health.api';
import type { VitalType } from '@/api/today.api';
import type { IconName } from '@/components/ui';

/** The readings families record most, in the kit's order. */
export const VITAL_TABS = ['BLOOD_PRESSURE', 'BLOOD_SUGAR', 'OXYGEN_SATURATION', 'TEMPERATURE', 'WEIGHT'] as const;
export type VitalTab = (typeof VITAL_TABS)[number];
export const isVitalTab = (v?: string): v is VitalTab => (VITAL_TABS as readonly string[]).includes(v ?? '');

export const SUGAR_CONTEXTS = ['FASTING', 'POST_PRANDIAL', 'RANDOM'] as const satisfies readonly MealContext[];

/** Number fields typed on the pad. */
export type PadKeyName = 'systolic' | 'diastolic' | 'pulse' | 'sugarLevel' | 'spO2' | 'temperature' | 'weight';

export const SYMPTOM_ICONS: Partial<Record<SymptomCategory, IconName>> = {
  DIZZINESS: 'warning',
  PAIN: 'error',
  FATIGUE: 'time',
  FEVER: 'health',
  HEADACHE: 'warning',
  BREATHING_DIFFICULTY: 'health',
};

export const SEVERITIES: SymptomSeverity[] = ['MILD', 'MODERATE', 'SEVERE'];

/** "Since when" chips → hours (0 = just now). */
export const SINCE_OPTIONS = [
  { key: 'now', hours: 0 },
  { key: 'hours', hours: 2 },
  { key: 'today', hours: 8 },
  { key: 'days', hours: 48 },
] as const;
export type SinceKey = (typeof SINCE_OPTIONS)[number]['key'];

/** Fields typed on the number pad for each reading. */
export const FIELDS: Record<VitalTab, { key: PadKeyName; decimals: boolean; maxLen: number }[]> = {
  BLOOD_PRESSURE: [
    { key: 'systolic', decimals: false, maxLen: 3 },
    { key: 'diastolic', decimals: false, maxLen: 3 },
    { key: 'pulse', decimals: false, maxLen: 3 },
  ],
  BLOOD_SUGAR: [{ key: 'sugarLevel', decimals: false, maxLen: 3 }],
  OXYGEN_SATURATION: [{ key: 'spO2', decimals: false, maxLen: 3 }],
  TEMPERATURE: [{ key: 'temperature', decimals: true, maxLen: 5 }],
  WEIGHT: [{ key: 'weight', decimals: true, maxLen: 5 }],
};

/** Valid ranges the backend accepts (outside these the save is refused). */
export const VALID_RANGE: Partial<Record<keyof Measurements, [number, number]>> = {
  systolic: [30, 300],
  diastolic: [20, 200],
  pulse: [20, 300],
  sugarLevel: [10, 1000],
  spO2: [40, 100],
  temperature: [80, 115],
  weight: [1, 500],
};

export type Level = 'normal' | 'warning' | 'critical' | 'none';
export type Direction = 'high' | 'low' | null;

export const DEFAULT_BASELINE: Baseline = {
  bpSystolicMin: 90,
  bpSystolicMax: 140,
  bpDiastolicMin: 60,
  bpDiastolicMax: 90,
  heartRateMin: 50,
  heartRateMax: 100,
  bloodSugarFastingMin: 70,
  bloodSugarFastingMax: 130,
  bloodSugarPostPrandialMin: 80,
  bloodSugarPostPrandialMax: 180,
  spO2Min: 94,
  temperatureMin: 97,
  temperatureMax: 99.5,
  criticalOverrides: {
    bpSystolicCriticalHigh: 180,
    bpSystolicCriticalLow: 80,
    bpDiastolicCriticalHigh: 110,
    bpDiastolicCriticalLow: 50,
    spO2CriticalLow: 90,
    heartRateCriticalHigh: 130,
    heartRateCriticalLow: 40,
    bloodSugarCriticalHigh: 300,
    bloodSugarCriticalLow: 55,
    temperatureCriticalHigh: 102.5,
    temperatureCriticalLow: 95,
  },
};

const sugarRange = (b: Baseline, ctx?: MealContext | null): [number, number] =>
  ctx === 'FASTING' || ctx === 'BEFORE_MEAL'
    ? [b.bloodSugarFastingMin, b.bloodSugarFastingMax]
    : [b.bloodSugarPostPrandialMin, b.bloodSugarPostPrandialMax];

/**
 * Instant check while typing — mirrors the backend's rules with the patient's own normal range.
 * The server still decides the saved alert.
 */
export function classify(type: VitalTab, m: Measurements, baseline?: Baseline | null): { level: Level; direction: Direction } {
  const b = baseline ?? DEFAULT_BASELINE;
  const c = { ...DEFAULT_BASELINE.criticalOverrides, ...b.criticalOverrides };
  const out = (level: Level, direction: Direction) => ({ level, direction });
  switch (type) {
    case 'BLOOD_PRESSURE': {
      const { systolic: s, diastolic: d, pulse: p } = m;
      if (!s || !d) return out('none', null);
      if (s >= c.bpSystolicCriticalHigh! || d >= c.bpDiastolicCriticalHigh!) return out('critical', 'high');
      if (s <= c.bpSystolicCriticalLow! || d <= c.bpDiastolicCriticalLow!) return out('critical', 'low');
      if (s > b.bpSystolicMax || d > b.bpDiastolicMax) return out('warning', 'high');
      if (s < b.bpSystolicMin || d < b.bpDiastolicMin) return out('warning', 'low');
      if (p && (p > b.heartRateMax || p < b.heartRateMin)) return out('warning', p > b.heartRateMax ? 'high' : 'low');
      return out('normal', null);
    }
    case 'BLOOD_SUGAR': {
      const v = m.sugarLevel;
      if (!v) return out('none', null);
      if (v >= c.bloodSugarCriticalHigh!) return out('critical', 'high');
      if (v <= c.bloodSugarCriticalLow!) return out('critical', 'low');
      const [lo, hi] = sugarRange(b, m.mealContext);
      if (v > hi) return out('warning', 'high');
      if (v < lo) return out('warning', 'low');
      return out('normal', null);
    }
    case 'OXYGEN_SATURATION': {
      const v = m.spO2;
      if (!v) return out('none', null);
      if (v <= c.spO2CriticalLow!) return out('critical', 'low');
      if (v < b.spO2Min) return out('warning', 'low');
      return out('normal', null);
    }
    case 'TEMPERATURE': {
      const v = m.temperature;
      if (!v) return out('none', null);
      if (v >= c.temperatureCriticalHigh!) return out('critical', 'high');
      if (v <= c.temperatureCriticalLow!) return out('critical', 'low');
      if (v > b.temperatureMax) return out('warning', 'high');
      if (v < b.temperatureMin) return out('warning', 'low');
      return out('normal', null);
    }
    default:
      return out('none', null);
  }
}

/** The patient's normal band for the chart (main line only). */
export function normalBand(type: VitalTab, baseline?: Baseline | null): [number, number] | null {
  const b = baseline ?? DEFAULT_BASELINE;
  switch (type) {
    case 'BLOOD_PRESSURE':
      return [b.bpSystolicMin, b.bpSystolicMax];
    case 'BLOOD_SUGAR':
      return [b.bloodSugarFastingMin, b.bloodSugarPostPrandialMax];
    case 'OXYGEN_SATURATION':
      return [b.spO2Min, 100];
    case 'TEMPERATURE':
      return [b.temperatureMin, b.temperatureMax];
    default:
      return null;
  }
}

/** Main number for the chart line. */
export function mainValue(type: VitalTab, m: Measurements): number | null {
  const v = { BLOOD_PRESSURE: m.systolic, BLOOD_SUGAR: m.sugarLevel, OXYGEN_SATURATION: m.spO2, TEMPERATURE: m.temperature, WEIGHT: m.weight }[type];
  return typeof v === 'number' ? v : null;
}

const num = (n?: number | null, digits = 0) => (typeof n === 'number' ? (digits ? Math.round(n * 10) / 10 : Math.round(n)).toString() : '--');

/** "160/100", "118", "98%", "98.6°F", "64 kg" */
export function formatReading(type: VitalType, m: Measurements) {
  switch (type) {
    case 'BLOOD_PRESSURE':
      return `${num(m.systolic)}/${num(m.diastolic)}`;
    case 'BLOOD_SUGAR':
      return num(m.sugarLevel);
    case 'OXYGEN_SATURATION':
      return `${num(m.spO2)}%`;
    case 'TEMPERATURE':
      return `${num(m.temperature, 1)}°${m.temperatureUnit ?? 'F'}`;
    case 'WEIGHT':
      return `${num(m.weight, 1)} ${m.weightUnit ?? 'kg'}`;
    case 'HEART_RATE':
      return num(m.bpm);
    default:
      return '--';
  }
}

export const UNITS: Partial<Record<VitalType, string>> = {
  BLOOD_PRESSURE: 'mmHg',
  BLOOD_SUGAR: 'mg/dL',
  HEART_RATE: 'bpm',
};

/** Pill tone + icon for a saved reading. */
export function severityStyle(severity: string, direction: Direction) {
  if (severity === 'CRITICAL') return { tone: 'danger' as const, icon: 'error' as const, key: 'critical' as const };
  if (severity === 'WARNING') return { tone: 'warning' as const, icon: 'warning' as const, key: direction === 'low' ? ('low' as const) : ('high' as const) };
  return { tone: 'success' as const, icon: 'check' as const, key: 'normal' as const };
}

/** Is a saved, abnormal reading high or low? (from the backend's reason codes) */
export function directionFromReasons(reasons?: string[]): Direction {
  const r = (reasons ?? []).join(' ');
  if (/HIGH/.test(r)) return 'high';
  if (/LOW/.test(r)) return 'low';
  return null;
}
