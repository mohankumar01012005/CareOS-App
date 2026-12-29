import { fireEvent, render } from '@testing-library/react-native';

import type { CircleSummary, WithPatient } from '@/api/circles.api';
import { WithPatientCard } from '@/components/routine/WithPatient';
import { getPermissions, type Role } from '@/constants/roles';
import { canMark } from '@/features/routine/with-patient';
import '@/i18n';

const mockMutate = jest.fn();
let mockCircle: CircleSummary;
let mockMembers: unknown[] = [];
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@tanstack/react-query', () => ({ ...jest.requireActual('@tanstack/react-query'), useQueryClient: () => ({}), useMutation: () => ({ mutate: mockMutate }) }));
jest.mock('@/features/circles/use-members', () => ({ useCircleMembers: () => ({ data: { members: mockMembers } }) }));
jest.mock('@/features/circles/use-circles', () => ({ circleKeys: {}, useActiveCircle: () => ({ circle: mockCircle, role: mockCircle.role, can: mockCan(mockCircle.role) }) }));
const mockCan = getPermissions;

const no: WithPatient = { can: false, mode: 'OFF', until: null, asked: false };
const circle = (role: Role, withPatient?: WithPatient) => ({ id: 'c', memberId: 'm1', name: 'Family', role, withPatient, careRecipient: { fullName: 'Papa' } }) as CircleSummary;

beforeEach(() => mockMutate.mockClear());

it('"today only" ends by itself', () => {
  const c = circle('FAMILY_MEMBER', { can: true, mode: 'TODAY', until: '2026-12-29T22:30:00.000Z', asked: false });
  expect(canMark(c, Date.parse('2026-12-29T22:00:00Z'))).toBe(true);
  expect(canMark(c, Date.parse('2026-12-29T23:00:00Z'))).toBe(false);
});

it('before the list is loaded again, only the patient and the helper can mark', () => {
  const can = (['MAIN_CARETAKER', 'SUB_CARETAKER', 'FAMILY_MEMBER', 'PAID_DOCTOR', 'CARE_RECEIVER', 'PAID_CARETAKER'] as const).filter((r) => canMark(circle(r)));
  expect(can).toEqual(['CARE_RECEIVER', 'PAID_CARETAKER']);
});

it('a family member asks, and then waits', async () => {
  mockCircle = circle('FAMILY_MEMBER', no);
  const { getByText, queryByText, rerender } = await render(<WithPatientCard />);
  getByText('Nobody can mark now');
  await fireEvent.press(getByText('I am with Papa'));
  expect(mockMutate).toHaveBeenCalledTimes(1);
  mockCircle = circle('FAMILY_MEMBER', { ...no, asked: true });
  await rerender(<WithPatientCard />);
  expect(queryByText('I am with Papa')).toBeNull();
  getByText('You asked. You can mark as soon as a caretaker says yes.');
});

it('a caretaker turns it on without asking, and sees who asks', async () => {
  mockCircle = circle('SUB_CARETAKER', no);
  mockMembers = [{ id: 'm2', role: 'FAMILY_MEMBER', withPatient: { ...no, asked: true }, user: { id: 'u2', name: 'Ravi' } }, { id: 'm3', role: 'PAID_CARETAKER', withPatient: { ...no, can: true, mode: 'ALWAYS' }, user: { id: 'u3', name: 'Meena' } }];
  const { getByText } = await render(<WithPatientCard />);
  getByText('Can mark now: Meena');
  getByText('Ravi asks to mark. Answer');
  await fireEvent.press(getByText('Today only'));
  expect(mockMutate.mock.calls[0][0]).toEqual({ memberId: 'm1', mode: 'TODAY' });
});

it('a doctor only sees', async () => {
  mockCircle = circle('PAID_DOCTOR', no);
  const { queryByText } = await render(<WithPatientCard />);
  expect(queryByText('I am with Papa')).toBeNull();
  expect(queryByText('Today only')).toBeNull();
});
