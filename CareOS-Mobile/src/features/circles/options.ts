import type { BloodGroup, Gender } from '@/api/circles.api';

/**
 * Choices for the "Add patient" form. `value` is what we send to the server (English, so the
 * web app and doctors can read it); the label comes from translations.
 */

export const GENDER_OPTIONS: { value: Gender; key: 'male' | 'female' | 'other' }[] = [
  { value: 'male', key: 'male' },
  { value: 'female', key: 'female' },
  { value: 'other', key: 'other' },
];

export const BLOOD_GROUP_OPTIONS: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-', 'unknown'];

export const CONDITION_OPTIONS = [
  { key: 'diabetes', value: 'Diabetes' },
  { key: 'bp', value: 'High blood pressure' },
  { key: 'heart', value: 'Heart disease' },
  { key: 'thyroid', value: 'Thyroid' },
  { key: 'arthritis', value: 'Arthritis / joint pain' },
  { key: 'memory', value: 'Memory loss / dementia' },
  { key: 'breathing', value: 'Asthma / breathing problem' },
  { key: 'kidney', value: 'Kidney disease' },
  { key: 'stroke', value: 'Stroke / paralysis' },
  { key: 'cancer', value: 'Cancer' },
] as const;

export type ConditionKey = (typeof CONDITION_OPTIONS)[number]['key'];

export const RELATION_OPTIONS = [
  { key: 'son', value: 'Son' },
  { key: 'daughter', value: 'Daughter' },
  { key: 'spouse', value: 'Husband / Wife' },
  { key: 'sibling', value: 'Brother / Sister' },
  { key: 'relative', value: 'Relative' },
  { key: 'neighbour', value: 'Neighbour' },
] as const;

export type RelationKey = (typeof RELATION_OPTIONS)[number]['key'];

/** The option behind a saved value ("Diabetes" → "diabetes"), or null when somebody typed their own. */
export function keyOfSaved<K extends string>(options: readonly { key: K; value: string }[], saved?: string | null): K | null {
  const text = saved?.trim().toLowerCase();
  return options.find((o) => o.value.toLowerCase() === text)?.key ?? null;
}

/** We ask for age (easier than a date). Store it as 1 January of the birth year. */
export function dobFromAge(age: number) {
  return `${new Date().getFullYear() - age}-01-01`;
}

/** Common allergies as quick chips. Saved in English (readable by doctors / web), label from translations. */
export const ALLERGY_OPTIONS = [
  { key: 'penicillin', value: 'Penicillin' },
  { key: 'sulfa', value: 'Sulfa medicines' },
  { key: 'aspirin', value: 'Aspirin' },
  { key: 'painkillers', value: 'Painkillers (NSAIDs)' },
  { key: 'milk', value: 'Milk' },
  { key: 'peanuts', value: 'Peanuts' },
  { key: 'dust', value: 'Dust' },
] as const;

export type AllergyKey = (typeof ALLERGY_OPTIONS)[number]['key'];
