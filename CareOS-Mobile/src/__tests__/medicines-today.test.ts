import type { Medication, ScheduleItem, TodaySchedule } from '@/api/today.api';
import { lowStockMedicines, pendingDoses } from '@/features/today/use-today';

const item = (name: string, isLogged: boolean, scheduledTime = '08:00'): ScheduleItem => ({
  medicationId: name,
  name,
  scheduledTime,
  isLogged,
  logStatus: isLogged ? 'TAKEN' : 'PENDING',
});

const schedule = (timeline: TodaySchedule['timeline']): TodaySchedule => ({
  date: '2026-12-18',
  summary: { totalScheduledCount: 0, totalCompletedCount: 0, totalSkippedCount: 0, pendingCount: 0, adherenceRate: 0 },
  timeline,
});

describe('medicines still to give today', () => {
  it('lists only doses not yet marked, morning to night', () => {
    const s = schedule({
      night: { slot: 'night', label: 'Night', status: 'PENDING', items: [item('Amlodipine', false, '21:00')] },
      morning: {
        slot: 'morning',
        label: 'Morning',
        status: 'PARTIAL',
        items: [item('Metformin', true), item('Aspirin', false)],
      },
    });
    expect(pendingDoses(s).map((d) => `${d.slot}:${d.name}`)).toEqual(['morning:Aspirin', 'night:Amlodipine']);
  });

  it('leaves out "when needed" medicines and copes with no schedule', () => {
    const s = schedule({
      as_needed: { slot: 'as_needed', label: 'When needed', status: 'PENDING', items: [item('Paracetamol', false)] },
    });
    expect(pendingDoses(s)).toEqual([]);
    expect(pendingDoses(undefined)).toEqual([]);
  });
});

describe('running-low warning', () => {
  const med = (name: string, qty: number, perDay: number, extra: Partial<Medication> = {}): Medication => ({
    name,
    status: 'ACTIVE',
    schedule: Array.from({ length: perDay }, () => ({ slot: 'morning' as const, doseQuantity: 1 })),
    stock: { tracked: true, currentQuantity: qty, lowStockThreshold: 0 },
    ...extra,
  });

  it('warns at 5 days or less, lowest first', () => {
    const list = lowStockMedicines([med('A', 30, 1), med('B', 4, 2), med('C', 5, 1)]);
    expect(list.map((x) => [x.medication.name, x.daysLeft])).toEqual([
      ['B', 2],
      ['C', 5],
    ]);
  });

  it('ignores stopped medicines and stock that is not tracked', () => {
    const list = lowStockMedicines([
      med('Stopped', 1, 1, { status: 'DISCONTINUED' }),
      med('Untracked', 1, 1, { stock: { tracked: false, currentQuantity: 1 } }),
    ]);
    expect(list).toEqual([]);
  });

  it('warns when stock is at the threshold set by the family', () => {
    const list = lowStockMedicines([med('D', 20, 1, { stock: { tracked: true, currentQuantity: 20, lowStockThreshold: 20 } })]);
    expect(list.map((x) => x.medication.name)).toEqual(['D']);
  });
});
