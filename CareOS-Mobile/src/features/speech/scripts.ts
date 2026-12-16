import type { TFunction } from 'i18next';

import type { ScheduleItem } from '@/api/today.api';
import { doseAmount, foodLabel } from '@/features/medicines/labels';

/** What the 🔊 button says for a list of doses, e.g. "Morning medicines. Metformin 500mg, 1 tablet, after food. Given." */
export function medicinesSpeech(t: TFunction, heading: string, items: ScheduleItem[]) {
  if (!items.length) return t('speech.noMedicines');
  const lines = items.map((i) => {
    const status =
      i.logStatus === 'TAKEN' ? t('speech.given') : i.logStatus === 'SKIPPED' ? t('speech.skipped') : t('speech.notGiven');
    const what = [`${i.name} ${i.dosage ?? ''}`.trim(), doseAmount(t, i.form, i.doseQuantity), foodLabel(t, i.foodTiming)]
      .filter(Boolean)
      .join(', ');
    return `${what}. ${status}.`;
  });
  return [`${heading}.`, ...lines].join(' ');
}
