import type { TFunction } from 'i18next';

import type { Medication } from '@/api/today.api';
import { lowStockMedicines, usedPerDay } from '@/features/today/use-today';

/** Medicines to buy: what is finishing, how much to ask for, and the message for the chemist. */

/** Buy about a month at a time, in strips of ten. */
const BUY_DAYS = 30;
export const STRIP = 10;
const MAX_QUANTITY = 990;
/** Only these are counted one by one. Of a syrup or cream you buy a bottle or tube. */
const COUNTED_FORMS = ['tablet', 'capsule'];

export type ShoppingItem = {
  id: string;
  medication: Medication;
  /** "Metformin 500mg" */
  label: string;
  low: boolean;
  daysLeft: number | null;
  /** Tablets and capsules; otherwise the number means bottles, tubes or packs. */
  counted: boolean;
  /** How many to change the number by with one tap. */
  step: number;
  quantity: number;
};

/** The name with its dose, without repeating a dose that is already in the name. */
export function medicineLabel({ name, dosage }: Pick<Medication, 'name' | 'dosage'>) {
  const dose = dosage?.trim();
  return dose && !name.toLowerCase().includes(dose.toLowerCase()) ? `${name} ${dose}` : name;
}

/** Every medicine in use: the ones that are finishing first. */
export function shoppingItems(medications?: Medication[]): ShoppingItem[] {
  const low = new Map(lowStockMedicines(medications).map((x) => [x.medication, x.daysLeft]));
  const others = (medications ?? []).filter((m) => m.status === 'ACTIVE' && !low.has(m));
  return [...low.keys(), ...others].map((m) => {
    const counted = COUNTED_FORMS.includes(m.form ?? 'tablet');
    const strips = Math.max(1, Math.ceil((usedPerDay(m) * BUY_DAYS) / STRIP));
    return {
      id: (m.id ?? m._id) as string,
      medication: m,
      label: medicineLabel(m),
      low: low.has(m),
      daysLeft: low.get(m) ?? null,
      counted,
      step: counted ? STRIP : 1,
      quantity: counted ? Math.min(strips * STRIP, MAX_QUANTITY) : 1,
    };
  });
}

export function changeQuantity(item: ShoppingItem, by: 1 | -1) {
  return Math.min(MAX_QUANTITY, Math.max(item.step, item.quantity + by * item.step));
}

/** "30 tablets" / "1 pack" */
export function quantityText(t: TFunction, item: ShoppingItem) {
  if (!item.counted) return t('shopping.packs', { count: item.quantity });
  return t(item.medication.form === 'capsule' ? 'forms.capsule' : 'forms.tablet', { count: item.quantity });
}

/** Only what the chemist needs. The patient's name and illness are not in it. */
export function chemistMessage(t: TFunction, items: ShoppingItem[]) {
  return [
    t('shopping.messageStart'),
    '',
    ...items.map((item, i) => `${i + 1}. ${item.label} - ${quantityText(t, item)}`),
    '',
    t('shopping.messageEnd'),
  ].join('\n');
}
