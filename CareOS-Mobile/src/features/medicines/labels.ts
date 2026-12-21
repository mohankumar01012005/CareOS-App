import type { TFunction } from 'i18next';

import { MED_FORMS, type MedForm } from '@/api/medicines.api';
import type { FoodTiming, MedSlot } from '@/api/today.api';
import type { IconName } from '@/components/ui/Icon';
import { formatClock } from '@/utils/time';

/** Sun and moon signs for the parts of the day. */
export const SLOT_ICONS = {
  morning: 'morning',
  afternoon: 'afternoon',
  evening: 'evening',
  night: 'night',
  as_needed: 'time',
} as const satisfies Record<MedSlot, IconName>;

export function formKey(form?: string | null): MedForm {
  return (MED_FORMS as readonly string[]).includes(form ?? '') ? (form as MedForm) : 'other';
}

/** "1 tablet" / "2 drops" */
export function doseAmount(t: TFunction, form?: string | null, qty?: number | null) {
  return t(`forms.${formKey(form)}`, { count: qty ?? 1 });
}

export function foodLabel(t: TFunction, food?: FoodTiming | null) {
  return food && food !== 'no_restriction' ? t(`food.${food}`) : null;
}

/** "1 tablet • After food • 8:00 AM" */
export function doseLine(
  t: TFunction,
  d: { form?: string | null; doseQuantity?: number | null; foodTiming?: FoodTiming | null; scheduledTime?: string | null; slot?: MedSlot },
) {
  return [
    doseAmount(t, d.form, d.doseQuantity),
    foodLabel(t, d.foodTiming),
    d.slot === 'as_needed' ? t('slots.as_needed') : formatClock(d.scheduledTime),
  ]
    .filter(Boolean)
    .join(' • ');
}

/**
 * Skip reasons. Saved to the server in English so the web app and doctors can read them;
 * shown in the user's language.
 */
export const SKIP_REASONS = {
  refused: 'Patient refused',
  asleep: 'Patient was asleep',
  unwell: 'Felt unwell / vomiting',
  notAvailable: 'Medicine not available',
  doctorStopped: 'Doctor said stop',
  other: 'Other reason',
} as const;
export type SkipReasonKey = keyof typeof SKIP_REASONS;

export function skipReasonLabel(t: TFunction, saved?: string | null) {
  if (!saved) return null;
  const key = (Object.keys(SKIP_REASONS) as SkipReasonKey[]).find((k) => SKIP_REASONS[k] === saved);
  return key ? t(`meds.skip.reasons.${key}`) : saved;
}
