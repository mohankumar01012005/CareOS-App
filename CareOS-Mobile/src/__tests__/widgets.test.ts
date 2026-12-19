import type { CareTask, Medication } from '@/api/today.api';
import { loggedOutWidget, medicineWidget, taskWidget } from '@/features/widgets/plan';
import i18n from '@/i18n';

const t = i18n.t.bind(i18n);
const now = new Date(2026, 11, 19, 8, 30);

const metformin: Medication = { id: 'm1', name: 'Metformin', dosage: '500mg', status: 'ACTIVE', schedule: [{ slot: 'morning', time: '08:00' }, { slot: 'night', time: '21:00' }] };
const telma: Medication = { id: 'm2', name: 'Telma', dosage: '40mg', status: 'ACTIVE', schedule: [{ slot: 'morning', time: '08:00' }] };
const papa = { circleId: 'c1', patientName: 'Papa', medications: [metformin, telma] };

const given = (medicationId: string) =>
  ({
    date: '2026-12-19',
    summary: {},
    timeline: { morning: { slot: 'morning', label: '', items: [{ medicationId, isLogged: true }] } },
  }) as never;

const task = (over: Partial<CareTask>): CareTask => ({
  id: 'x', title: 'Walk', category: 'MOBILITY', priority: 'LOW', status: 'PENDING', dueDate: '2026-12-19T00:00:00.000Z', timeSlot: 'evening', assignedTo: null, ...over,
});

describe('next medicine widget', () => {
  it('keeps a medicine for an hour after its time, then moves on', () => {
    const { entries } = medicineWidget(t, [papa], now);
    expect(entries[0]).toMatchObject({ title: 'Metformin 500mg, Telma 40mg', time: '8:00 AM' });
    expect(new Date(entries[0].until).getHours()).toBe(9);
    expect(entries[1].time).toBe('9:00 PM');
  });

  it('leaves out a medicine that is already given', () => {
    expect(medicineWidget(t, [{ ...papa, today: given('m1') }], now).entries[0].title).toBe('Telma 40mg');
  });

  it('does not bring back a late dose of yesterday after midnight', () => {
    const late = { ...metformin, schedule: [{ slot: 'night' as const, time: '23:45' }] };
    const { entries } = medicineWidget(t, [{ ...papa, medications: [late] }], new Date(2026, 11, 20, 0, 10));
    expect(new Date(entries[0].at).getDate()).toBe(20);
  });

  it('names the patient only when there are several, and opens the right one', () => {
    expect(medicineWidget(t, [papa], now).entries[0].patient).toBeUndefined();
    const two = medicineWidget(t, [papa, { circleId: 'c2', patientName: 'Maa', medications: [telma] }], now);
    expect(two.entries.map((e) => e.patient)).toEqual(expect.arrayContaining(['Papa', 'Maa']));
    expect(two.entries.find((e) => e.patient === 'Maa')?.url).toBe('careosmobile:///open?to=medicines&circleId=c2');
  });
});

describe('next work widget', () => {
  it('shows only my own open work, in order, until the day is over', () => {
    const tasks = [
      task({ id: '1', title: 'Evening walk' }),
      task({ id: '2', title: 'Check BP', exactTime: '10:00', assignedTo: { id: 'me' } }),
      task({ id: '3', title: 'Not mine', exactTime: '09:00', assignedTo: { id: 'other' } }),
      task({ id: '4', title: 'Done', exactTime: '09:00', status: 'COMPLETED' }),
      task({ id: '5', title: 'Doctor', dueDate: '2026-12-21', exactTime: '11:00' }),
      task({ id: '2', title: 'Check BP', exactTime: '10:00', assignedTo: { id: 'me' } }),
    ];
    const { entries } = taskWidget(t, [{ circleId: 'c1', patientName: 'Papa', tasks }], 'me', now);
    expect(entries.map((e) => e.title)).toEqual(['Check BP', 'Evening walk', 'Doctor']);
    expect(new Date(entries[0].until).getDate()).toBe(20);
  });
});

it('never sends an undefined value, which Android refuses', () => {
  const tasks = [task({}), task({ id: 'y', exactTime: '10:00' })];
  const all = [medicineWidget(t, [papa], now), taskWidget(t, [{ circleId: 'c1', patientName: 'Papa', tasks }], 'me', now), loggedOutWidget(t, 'task')];
  for (const props of all) expect(props).toStrictEqual(JSON.parse(JSON.stringify(props)));
});

it('shows nothing about the patient after logging out', () => {
  expect(loggedOutWidget(t, 'medicine').entries).toEqual([]);
  expect(loggedOutWidget(t, 'medicine').updated).toBe('');
});
