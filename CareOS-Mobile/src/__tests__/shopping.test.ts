import type { Medication } from '@/api/today.api';
import { changeQuantity, chemistMessage, quantityText, shoppingItems } from '@/features/medicines/shopping';
import { lowStockMedicines } from '@/features/today/use-today';
import i18n from '@/i18n';

const med = (name: string, left: number, perDay: number, extra: Partial<Medication> = {}): Medication => ({
  id: name,
  name,
  dosage: '5mg',
  form: 'tablet',
  status: 'ACTIVE',
  schedule: [{ slot: 'morning', doseQuantity: perDay }],
  stock: { tracked: true, currentQuantity: left, lowStockThreshold: 0 },
  ...extra,
});
const t = i18n.t.bind(i18n);

describe('medicines to buy', () => {
  beforeAll(() => i18n.changeLanguage('en'));

  it('puts what is finishing first and asks for about a month in full strips', () => {
    const items = shoppingItems([med('Plenty', 90, 1), med('Half', 2, 0.5), med('Two', 4, 2), med('Often', 1, 3)]);
    expect(items.map((i) => [i.label, i.low, i.quantity])).toEqual([
      ['Often 5mg', true, 90],
      ['Two 5mg', true, 60],
      ['Half 5mg', true, 20],
      ['Plenty 5mg', false, 30],
    ]);
  });

  it('knows that a weekly medicine lasts longer', () => {
    const weekly = med('Vitamin D', 4, 1, { frequency: 'weekly' });
    expect(lowStockMedicines([weekly])).toEqual([]);
    expect(shoppingItems([weekly])[0].quantity).toBe(10);
  });

  it('includes medicines whose stock nobody counts, and leaves out stopped ones', () => {
    const items = shoppingItems([med('Uncounted', 0, 1, { stock: { tracked: false, currentQuantity: 0 } }), med('Stopped', 0, 1, { status: 'DISCONTINUED' })]);
    expect(items.map((i) => [i.label, i.low])).toEqual([['Uncounted 5mg', false]]);
  });

  it('asks for a bottle of syrup, not for a number of spoons', () => {
    const [syrup] = shoppingItems([med('Cough syrup', 1, 10, { form: 'syrup' })]);
    expect(quantityText(t, syrup)).toBe('1 pack');
    expect(changeQuantity(syrup, 1)).toBe(2);
    expect(changeQuantity(syrup, -1)).toBe(1);
  });

  it('never goes below one strip', () => {
    const [item] = shoppingItems([med('A', 1, 1)]);
    expect(changeQuantity(item, 1)).toBe(40);
    expect(changeQuantity({ ...item, quantity: 10 }, -1)).toBe(10);
  });

  it('writes a short message without repeating the dose', () => {
    const items = shoppingItems([med('Metformin 500mg', 1, 1, { dosage: '500mg' }), med('Amlodipine', 2, 1)]);
    expect(chemistMessage(t, items)).toBe(
      'Hello, I need these medicines:\n\n1. Metformin 500mg - 30 tablets\n2. Amlodipine 5mg - 30 tablets\n\nPlease tell me if they are available and the total price.',
    );
  });
});
