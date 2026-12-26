import type { Medication, TodaySchedule } from '@/api/today.api';
import { ApiError } from '@/api/errors';
import { canStillMark, markGiven, type ReminderData } from '@/features/notifications/quick-actions';
import { planReminders, reminderCategory } from '@/features/notifications/reminders';
import { saveEntry } from '@/features/outbox/outbox';

jest.mock('@/features/outbox/outbox', () => ({ saveEntry: jest.fn() }));
const save = jest.mocked(saveEntry);

const now = new Date(2026, 11, 19, 7, 0);
const med = (id: string, name: string, extra: object = {}) =>
  ({ id, name, dosage: '5mg', status: 'ACTIVE', schedule: [{ slot: 'morning', time: '08:00', doseQuantity: 2 }], ...extra }) as unknown as Medication;
const plan = (medications: Medication[], extra: object = {}) =>
  planReminders([{ circleId: 'c1', patientName: 'Papa', medications, role: 'PAID_CARETAKER', ...extra }], now);

describe('medicine reminders', () => {
  it('ring once for all medicines of the same time, and carry what "Given" needs', () => {
    const [first, second] = plan([med('a', 'Amlodipine'), med('b', 'Metformin')]);
    expect(first.at).toEqual(new Date(2026, 11, 19, 8, 0));
    expect(first.medicines).toEqual(['Amlodipine 5mg', 'Metformin 5mg']);
    expect(first.doses).toEqual([
      { medicationId: 'a', name: 'Amlodipine', slot: 'morning', quantity: 2 },
      { medicationId: 'b', name: 'Metformin', slot: 'morning', quantity: 2 },
    ]);
    expect(second.at).toEqual(new Date(2026, 11, 20, 8, 0));
  });

  it('do not ring again today for a dose that is already marked', () => {
    const today = { date: '2026-12-19', timeline: { morning: { slot: 'morning', items: [{ medicationId: 'a', isLogged: true }] } } } as unknown as TodaySchedule;
    expect(plan([med('a', 'Amlodipine')], { today })[0].at).toEqual(new Date(2026, 11, 20, 8, 0));
  });

  it('are not made for stopped medicines or "when needed"', () => {
    expect(plan([med('a', 'Old', { status: 'DISCONTINUED' }), med('b', 'Pain', { schedule: [{ slot: 'as_needed' }] })])).toEqual([]);
  });
});

describe('buttons under a reminder', () => {
  it('depend on what the person may do', () => {
    expect(reminderCategory('PAID_CARETAKER')).toBe('medicine_give_note');
    expect(reminderCategory('CARE_RECEIVER')).toBe('medicine_give_note');
    expect(reminderCategory(undefined)).toBeNull();
  });

  const at = now.getTime();
  const hours = (n: number) => at + n * 3_600_000;
  it('work the same day and shortly after midnight, not on an old reminder', () => {
    expect(canStillMark(at, hours(10))).toBe(true);
    const late = new Date(2026, 11, 19, 23, 45).getTime();
    expect(canStillMark(late, late + 30 * 60_000)).toBe(true);
    expect(canStillMark(late, late + 5 * 3_600_000)).toBe(false);
    expect(canStillMark(at, hours(24))).toBe(false);
  });

  const data: ReminderData = {
    type: 'MEDICINE',
    circleId: 'c1',
    at: new Date(2026, 11, 19, 23, 45).getTime(),
    doses: [
      { medicationId: 'a', name: 'Amlodipine', slot: 'night', quantity: 1 },
      { medicationId: 'b', name: 'Metformin', slot: 'night', quantity: 2 },
    ],
  };
  beforeEach(() => save.mockReset());

  it('mark every medicine of the reminder, for the day it was due', async () => {
    expect(await markGiven(data)).toBeNull();
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith('c1', 'dose', expect.objectContaining({ medicationId: 'b', scheduledDate: '2026-12-19', status: 'TAKEN', quantityTaken: 2 }));
  });

  it('still mark the second medicine when the first one fails, and say so', async () => {
    const error = new Error('no');
    save.mockRejectedValueOnce(error);
    expect(await markGiven(data)).toBe(error);
    expect(save).toHaveBeenCalledTimes(2);
  });

  it('say nothing when somebody already marked it', async () => {
    save.mockRejectedValueOnce(new ApiError(409, 'DOSE_ALREADY_LOGGED', 'x'));
    expect(await markGiven(data)).toBeNull();
  });
});
