import type { DoctorVisit } from '@/api/visits.api';
import { getPermissions } from '@/constants/roles';
import { canAnswer, homeVisit, nextPlanOf, planOf, requestState, requestsFor, splitVisits, visitText } from '@/features/visits/visits';
import i18n, { LANGUAGES } from '@/i18n';
import { monthDays } from '@/utils/date-labels';

const visit = (id: string, date: string, extra: Partial<DoctorVisit> = {}): DoctorVisit => ({
  id,
  doctorName: 'Dr. Verma',
  date,
  carry: [],
  questions: [],
  status: 'PLANNED',
  ...extra,
});
const now = new Date(2027, 2, 10, 9); // 10 March 2027
const home = (...visits: DoctorVisit[]) => homeVisit(visits, now)?.id ?? null;

describe('doctor visits', () => {
  beforeAll(() => i18n.changeLanguage('en'));

  it('lists what is coming nearest first, and earlier visits newest first', () => {
    const { coming, past } = splitVisits([
      visit('later', '2027-04-01'),
      visit('anyTime', '2027-03-12'),
      visit('morning', '2027-03-12', { time: '09:00' }),
      visit('old', '2027-01-01', { status: 'DONE' }),
      visit('cancelled', '2027-02-01', { status: 'CANCELLED' }),
    ]);
    expect(coming.map((v) => v.id)).toEqual(['morning', 'anyTime', 'later']);
    expect(past.map((v) => v.id)).toEqual(['cancelled', 'old']);
  });

  it('shows on Home only what is close', () => {
    expect(home(visit('a', '2027-03-13'), visit('b', '2027-03-11'))).toBe('b');
    expect(home(visit('a', '2027-03-14'))).toBeNull();
    expect(home(visit('a', '2027-03-11', { status: 'CANCELLED' }))).toBeNull();
    expect(homeVisit(undefined, now)).toBeNull();
  });

  it('asks how it went for a few days, but a coming visit is more important', () => {
    expect(home(visit('older', '2027-03-07'), visit('yesterday', '2027-03-09'))).toBe('yesterday');
    expect(home(visit('yesterday', '2027-03-09'), visit('tomorrow', '2027-03-11'))).toBe('tomorrow');
    expect(home(visit('long ago', '2027-03-06'))).toBeNull();
    expect(home(visit('done', '2027-03-09', { status: 'DONE' }))).toBeNull();
  });

  const full = visit('v', '2027-03-12', {
    time: '11:00',
    place: 'City Hospital',
    companion: { _id: 'u1', name: 'Meena' },
    carry: [
      { _id: 'c1', key: 'REPORTS', done: true },
      { _id: 'c2', text: 'Old X-ray', done: false },
    ],
    questions: [
      { _id: 'q1', text: 'Asked?', done: true },
      { _id: 'q2', text: 'Not asked?', done: false },
    ],
  });

  it('changing a visit keeps the ticks', () => {
    const plan = planOf(full);
    expect(plan.companion).toBe('u1');
    expect(plan.carry[0]).toMatchObject({ _id: 'c1', done: true });
  });

  it('the next visit starts without ticks, with the questions nobody asked', () => {
    const plan = nextPlanOf(full);
    expect(plan.doctorName).toBe('Dr. Verma');
    expect(plan.carry).toEqual([{ key: 'REPORTS', text: undefined }, { key: undefined, text: 'Old X-ray' }]);
    expect(plan.questions).toEqual([{ text: 'Not asked?' }]);
  });

  it('can be sent to somebody without the app', () => {
    const text = visitText(i18n.t.bind(i18n), full, 'Ramesh');
    expect(text).toContain('Doctor visit for Ramesh');
    expect(text).toContain('When: 12 Mar 2027, 11:00 AM');
    expect(text).toContain('• Test reports\n• Old X-ray');
    expect(text).not.toMatch(/undefined|null|Phone/);
  });

  it('each role sees the right buttons', () => {
    expect(getPermissions('FAMILY_MEMBER')).toMatchObject({ planVisit: true, helpVisit: true, deleteAnyVisit: false });
    expect(getPermissions('PAID_CARETAKER')).toMatchObject({ planVisit: false, helpVisit: true });
    expect(getPermissions('CARE_RECEIVER')).toMatchObject({ planVisit: true, helpVisit: true, deleteAnyVisit: false });
  });
});

it('the calendar starts on the right weekday and knows leap years', () => {
  const march = monthDays(2027, 2); // 1 March 2027 is a Monday
  expect(march.slice(0, 2)).toEqual([null, '2027-03-01']);
  expect(march.at(-1)).toBe('2027-03-31');
  expect(monthDays(2028, 1).at(-1)).toBe('2028-02-29');
});

describe('visit requests to a doctor in CareOS', () => {
  const rao = { id: 'rao', name: 'Dr Rao' };
  const asked = (id: string, date: string, status: 'PENDING' | 'ACCEPTED' | 'RESCHEDULED' | 'CANCELLED', extra: Partial<DoctorVisit> = {}) =>
    visit(id, date, { doctor: rao, request: { status }, ...extra });

  it('lists only the requests waiting for this doctor, nearest first', () => {
    const list = [
      asked('later', '2027-03-20', 'PENDING'),
      asked('soon', '2027-03-12', 'PENDING'),
      asked('done', '2027-03-11', 'ACCEPTED'),
      asked('gone', '2027-03-11', 'PENDING', { status: 'CANCELLED' }),
      visit('other', '2027-03-11', { doctor: { id: 'sen' }, request: { status: 'PENDING' } }),
      visit('noDoctor', '2027-03-11'),
    ];
    expect(requestsFor(list, 'rao').map((v) => v.id)).toEqual(['soon', 'later']);
    expect(requestsFor(list, null)).toEqual([]);
  });

  it('only the linked doctor answers, and only a planned visit', () => {
    expect(canAnswer(asked('a', '2027-03-12', 'PENDING'), 'rao')).toBe(true);
    expect(canAnswer(asked('a', '2027-03-12', 'ACCEPTED'), 'rao')).toBe(true); // can still move or cancel
    expect(canAnswer(asked('a', '2027-03-12', 'PENDING'), 'sen')).toBe(false);
    expect(canAnswer(asked('a', '2027-03-12', 'CANCELLED', { status: 'CANCELLED' }), 'rao')).toBe(false);
    expect(canAnswer(visit('a', '2027-03-12'), 'rao')).toBe(false);
  });

  it('shows the answer only when a doctor is linked', () => {
    expect(requestState(asked('a', '2027-03-12', 'RESCHEDULED'))).toBe('RESCHEDULED');
    expect(requestState(visit('a', '2027-03-12', { request: { status: 'PENDING' } }))).toBeNull();
    expect(requestState(visit('a', '2027-03-12'))).toBeNull();
  });

  it('keeps the linked doctor when changing or planning the next visit', () => {
    expect(planOf(asked('a', '2027-03-12', 'ACCEPTED')).doctor).toBe('rao');
    expect(nextPlanOf(asked('a', '2027-03-12', 'ACCEPTED')).doctor).toBe('rao');
    expect(planOf(visit('a', '2027-03-12')).doctor).toBeNull();
  });

  it('has the words in every language', async () => {
    for (const { code: lng } of LANGUAGES) {
      await i18n.changeLanguage(lng);
      for (const k of ['PENDING', 'ACCEPTED', 'RESCHEDULED', 'CANCELLED']) expect(i18n.exists(`visits.request.${k}`)).toBe(true);
      expect(i18n.t('notif.visitReply.RESCHEDULED', { actor: 'Dr Rao', patient: 'Ramesh' })).toContain('Dr Rao');
    }
    await i18n.changeLanguage('en');
  });
});
