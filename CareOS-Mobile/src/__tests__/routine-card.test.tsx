import { router } from 'expo-router';
import { act, fireEvent, render } from '@testing-library/react-native';

import { deleteRoutineEntry, type RoutineDay } from '@/api/routine.api';
import { RoutineCard, RoutineStrip, RoutineSummary } from '@/components/routine/RoutineButtons';
import { saveEntry } from '@/features/outbox/outbox';
import { NO_PLAN } from '@/features/routine/routine';
import '@/i18n';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/features/outbox/outbox', () => ({ saveEntry: jest.fn(async () => ({ queued: false, id: 'e1' })) }));
jest.mock('@/api/routine.api', () => ({ ...jest.requireActual('@/api/routine.api'), deleteRoutineEntry: jest.fn(async () => undefined) }));
let mockDay = { date: '', entries: [], sleepBefore: null, plan: { ...NO_PLAN, waterGoal: 8 } } as RoutineDay;
jest.mock('@tanstack/react-query', () => ({ ...jest.requireActual('@tanstack/react-query'), useQuery: () => ({ data: mockDay }), useQueryClient: () => ({ invalidateQueries: jest.fn() }) }));

it('one tap saves a glass of water, a double tap does not save two, and it can be undone', async () => {
  const { getByLabelText, getByText, queryByText } = await render(<RoutineCard circleId="c1" />);
  const water = getByLabelText('Water, 0 of 8 glasses');
  await fireEvent.press(water);
  await fireEvent.press(water);
  expect(saveEntry).toHaveBeenCalledTimes(1);
  expect(saveEntry).toHaveBeenCalledWith('c1', 'routine', expect.objectContaining({ kind: 'WATER', what: null }));
  getByText('Water: marked ✓');
  await act(async () => void (await fireEvent.press(getByText('UNDO'))));
  expect(deleteRoutineEntry).toHaveBeenCalledWith('c1', 'e1');
  expect(queryByText('Water: marked ✓')).toBeNull();
});

it('the slim strip saves with one tap too, and offers undo in place of the title', async () => {
  const { getByLabelText, getByText, queryByText } = await render(<RoutineStrip circleId="c1" />);
  getByText('0/8');
  await fireEvent.press(getByLabelText('Toilet, Today: 0'));
  expect(saveEntry).toHaveBeenLastCalledWith('c1', 'routine', expect.objectContaining({ kind: 'TOILET' }));
  getByText('Toilet: marked ✓');
  getByText('UNDO');
  expect(queryByText('See all')).toBeNull();
});

it('family far away reads one line; a tap opens the page', async () => {
  const entry = { how: null, at: new Date().toISOString(), date: '', by: null };
  const { getByText, rerender } = await render(<RoutineSummary circleId="c1" />);
  getByText('Nothing marked');
  mockDay = { ...mockDay, entries: [{ ...entry, id: '1', kind: 'MEAL', what: 'LUNCH' }, { ...entry, id: '2', kind: 'WATER', what: null }, { ...entry, id: '3', kind: 'WALK', what: null }] };
  await rerender(<RoutineSummary circleId="c1" />);
  await fireEvent.press(getByText('Lunch ✓ • Water 1 • Walk ✓'));
  expect(router.push).toHaveBeenCalledWith('/routine');
});
