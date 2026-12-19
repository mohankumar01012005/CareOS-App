import type { Baseline } from '@/api/health.api';

import { DEFAULT_BASELINE } from './labels';

export type RangeKey = Exclude<keyof Baseline, 'criticalOverrides' | 'configuredBy' | 'updatedAt'>;
export type RangeValues = Record<RangeKey, number>;
type Box = [key: RangeKey, smallest: number, biggest: number];

/** Each range with the smallest and biggest number the server takes (always inside the danger limits). */
export const RANGE_GROUPS = [
  { name: 'bpTop', unit: 'mmHg', min: ['bpSystolicMin', 81, 179], max: ['bpSystolicMax', 81, 179] },
  { name: 'bpBottom', unit: 'mmHg', min: ['bpDiastolicMin', 51, 109], max: ['bpDiastolicMax', 51, 109] },
  { name: 'sugarFasting', unit: 'mg/dL', min: ['bloodSugarFastingMin', 56, 200], max: ['bloodSugarFastingMax', 70, 299] },
  { name: 'sugarAfterFood', unit: 'mg/dL', min: ['bloodSugarPostPrandialMin', 56, 250], max: ['bloodSugarPostPrandialMax', 80, 299] },
  { name: 'oxygen', unit: '%', min: ['spO2Min', 91, 99], max: null },
  { name: 'temperature', unit: '°F', min: ['temperatureMin', 95.1, 100], max: ['temperatureMax', 98, 102.4], decimals: true },
  { name: 'pulse', unit: null, min: ['heartRateMin', 41, 120], max: ['heartRateMax', 60, 129] },
] as const satisfies readonly { name: string; unit: string | null; min: Box; max: Box | null; decimals?: boolean }[];

const KEYS = RANGE_GROUPS.flatMap((g) => [g.min[0], ...(g.max ? [g.max[0]] : [])]) as RangeKey[];

/** Numbers as text for the form; `standard` when the patient has none of their own. */
export const rangeTexts = (b: Baseline = DEFAULT_BASELINE) =>
  Object.fromEntries(KEYS.map((k) => [k, String(b[k] ?? DEFAULT_BASELINE[k])])) as Record<RangeKey, string>;

export type RangeError = { kind: 'limits'; from: number; to: number } | { kind: 'order' };

/** Typed boxes → numbers to save, plus what is wrong, by box. */
export function readRanges(typed: Record<RangeKey, string>) {
  const ranges: Partial<RangeValues> = {};
  const errors: Partial<Record<RangeKey, RangeError>> = {};
  for (const group of RANGE_GROUPS) {
    const decimals = 'decimals' in group;
    for (const [key, from, to] of group.max ? [group.min, group.max] : [group.min]) {
      const text = typed[key].trim().replace(',', '.');
      const value = Number(text);
      if (!(decimals ? /^\d+(\.\d)?$/ : /^\d+$/).test(text) || value < from || value > to) errors[key] = { kind: 'limits', from, to };
      else ranges[key] = value;
    }
    if (group.max) {
      const low = ranges[group.min[0]];
      const high = ranges[group.max[0]];
      if (low !== undefined && high !== undefined && low >= high) errors[group.max[0]] = { kind: 'order' };
    }
  }
  return { ranges: ranges as RangeValues, errors, ok: !Object.keys(errors).length };
}
