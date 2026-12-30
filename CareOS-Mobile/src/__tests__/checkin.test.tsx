import { act, fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';

import type { CheckIn, CheckIns, Feeling } from '@/api/checkin.api';
import { CheckInCard } from '@/components/checkin/CheckInCard';
import { CheckInStatus } from '@/components/checkin/CheckInStatus';
import { getPermissions } from '@/constants/roles';
import { familyStatus, indiaDate, latestToday, withCheckIns } from '@/features/checkin/checkin';
import { saveEntry } from '@/features/outbox/outbox';
import type { OutboxEntry } from '@/features/outbox/store';
import '@/i18n';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/features/outbox/outbox', () => ({ saveEntry: jest.fn(async () => ({ queued: false, id: 'e1' })) }));
jest.mock('@/features/circles/use-circles', () => ({ useActiveCircle: () => ({ circle: { id: 'c1', name: 'Family', careRecipient: { fullName: 'Ramesh Kumar' } } }) }));
jest.mock('@/features/circles/use-members', () => ({ useCircleMembers: () => ({ data: { members: [{ role: 'CARE_RECEIVER', user: { id: 'u9' } }] } }) }));
let mockData: CheckIns;
jest.mock('@tanstack/react-query', () => ({ ...jest.requireActual('@tanstack/react-query'), useQuery: () => ({ data: mockData }), useQueryClient: () => ({}) }));

const at = (clock: string) => Date.parse(`2027-01-05T${clock}:00+05:30`);
const entry = (feeling: Feeling, time: number, waiting?: boolean): CheckIn => ({ id: `${feeling}${time}`, feeling, at: new Date(time).toISOString(), date: indiaDate(time), waiting });
const make = (entries: CheckIn[] = [], more: Partial<CheckIns> = {}): CheckIns => ({ entries, hasPatient: true, plan: { on: true, time: '10:00', editVersion: 0 }, ...more });

describe('what the family sees', () => {
  it('nothing while the patient does not use it, or the alert is off', () => {
    expect(familyStatus(undefined)).toBeNull();
    expect(familyStatus(make([], { hasPatient: false }), at('11:00'))).toBeNull();
    expect(familyStatus(make([], { plan: { on: false, time: '10:00', editVersion: 0 } }), at('11:00'))).toBeNull();
  });
  it('waits until the time, then says that nothing came', () => {
    expect(familyStatus(make(), at('09:59'))).toEqual({ kind: 'none' });
    expect(familyStatus(make(), at('10:00'))).toEqual({ kind: 'late' });
  });
  it('the newest message of today counts, by the day in India', () => {
    const data = make([entry('UNWELL', at('09:00')), entry('OK', at('00:30'))]);
    expect(latestToday(data, at('12:00'))?.feeling).toBe('UNWELL');
    expect(latestToday(data, at('12:00') + 86_400_000)).toBeUndefined();
    expect(indiaDate(at('00:30'))).toBe('2027-01-05'); // still the 4th in London
  });
});

it('a tap without internet is in the list, marked as waiting, and not twice after sending', () => {
  const waiting = { id: 'x1', kind: 'checkin', body: { feeling: 'CALL_ME' }, at: new Date(at('08:00')).toISOString(), state: 'waiting' } as OutboxEntry;
  const data = withCheckIns(make([entry('OK', at('07:00'))]), [waiting]);
  expect(data.entries.map((e) => [e.feeling, !!e.waiting])).toEqual([['CALL_ME', true], ['OK', false]]);
  expect(withCheckIns(data, [waiting]).entries).toHaveLength(2);
});

it('only the patient can tap', () => {
  expect(getPermissions('CARE_RECEIVER').tellFamily).toBe(true);
  for (const role of ['MAIN_CARETAKER', 'SUB_CARETAKER', 'FAMILY_MEMBER', 'PAID_CARETAKER', 'PAID_DOCTOR'] as const) expect(getPermissions(role).tellFamily).toBe(false);
});

it('one tap tells the family, a double tap does it once, and there are other messages', async () => {
  mockData = make();
  const { getByText, getByTestId, rerender, queryByText } = await render(<CheckInCard circleId="c1" />);
  await fireEvent.press(getByTestId('checkin-ok'));
  await fireEvent.press(getByTestId('checkin-ok'));
  expect(saveEntry).toHaveBeenCalledTimes(1);
  expect(saveEntry).toHaveBeenCalledWith('c1', 'checkin', { feeling: 'OK' });
  mockData = make([entry('OK', Date.now())]);
  await rerender(<CheckInCard circleId="c1" />);
  getByText(/Your family was told at/);
  await fireEvent.press(getByTestId('checkin-ok'));
  expect(saveEntry).toHaveBeenCalledTimes(1);
  await act(async () => void (await fireEvent.press(getByText('Please call me'))));
  expect(saveEntry).toHaveBeenLastCalledWith('c1', 'checkin', { feeling: 'CALL_ME' });
  mockData = make([entry('CALL_ME', Date.now(), true)]);
  await rerender(<CheckInCard circleId="c1" />);
  getByText(/your family does not know this yet/);
  expect(queryByText(/Your family was told at/)).toBeNull();
});

it('the family reads it on Home and can contact the patient when something is needed', async () => {
  mockData = make([entry('OK', Date.now())]);
  const { getByText, queryByText, rerender } = await render(<CheckInStatus circleId="c1" />);
  getByText('Ramesh is OK today');
  expect(queryByText('Write to Ramesh')).toBeNull();
  mockData = make([entry('NEED_THINGS', Date.now())]);
  await rerender(<CheckInStatus circleId="c1" />);
  getByText('Ramesh needs something');
  await fireEvent.press(getByText('Write to Ramesh'));
  expect(router.push).toHaveBeenCalledWith({ pathname: '/chat/[id]', params: { id: 'u9' } });
});
