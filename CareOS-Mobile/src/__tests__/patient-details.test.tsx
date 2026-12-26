import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { CircleSummary } from '@/api/circles.api';
import PatientDetailsScreen from '@/app/circle/patient';
import { PatientSummary } from '@/components/home/TodayCards';
import { getPermissions, type Role } from '@/constants/roles';
import '@/i18n';

let mockCircle: CircleSummary;
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true, replace: jest.fn() } }));
jest.mock('@/components/circle/PatientPhoto', () => ({ PatientPhotoBlock: () => null }));
jest.mock('@/features/circles/use-circles', () => ({
  ...jest.requireActual('@/utils/age'),
  useActiveCircle: () => ({
    circle: mockCircle,
    can: mockCan(mockCircle.role),
    role: mockCircle.role,
    circles: { isPending: false, isRefetching: false, refetch: jest.fn() },
  }),
}));
const mockCan = (role: Role) => getPermissions(role);

const circleFor = (role: Role): CircleSummary => ({
  id: 'c1',
  name: 'Papa care',
  status: 'ACTIVE',
  role,
  membershipStatus: 'ACTIVE',
  careRecipient: {
    fullName: 'Ramesh Kumar',
    bloodGroup: 'B+',
    gender: 'male',
    knownConditions: ['Diabetes', 'Back pain'],
    allergies: ['Penicillin'],
    emergencyContact: { name: 'Suresh', relationship: 'Son', phone: '9811122233' },
  },
});

const page = (
  <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
    <PatientDetailsScreen />
  </SafeAreaProvider>
);

describe('patient details', () => {
  it('shows everything that is saved, and says what is missing', async () => {
    mockCircle = circleFor('FAMILY_MEMBER');
    const { getByText, getByLabelText } = await render(page);
    getByText('Ramesh Kumar');
    getByLabelText('Age: Not added yet');
    getByLabelText('Blood group: B+');
    getByLabelText('Illnesses: Sugar (diabetes), Back pain');
    getByText('Allergy: Penicillin');
    getByLabelText('Relation to patient: Son');
    getByText('9811122233');
    getByText('Papa care');
  });

  it.each(['MAIN_CARETAKER', 'SUB_CARETAKER', 'CARE_RECEIVER'] as const)('%s can open the edit form', async (role) => {
    mockCircle = circleFor(role);
    const { getByLabelText } = await render(page);
    await fireEvent.press(getByLabelText('Edit details'));
    expect(router.push).toHaveBeenLastCalledWith('/circle/edit');
  });

  it.each(['FAMILY_MEMBER', 'PAID_CARETAKER', 'PAID_DOCTOR'] as const)('%s can only read', async (role) => {
    mockCircle = circleFor(role);
    const { queryByLabelText } = await render(page);
    expect(queryByLabelText('Edit details')).toBeNull();
  });

  it('opens from the patient card on Today', async () => {
    const { getByLabelText } = await render(<PatientSummary circle={circleFor('MAIN_CARETAKER')} />);
    await fireEvent.press(getByLabelText(/^Ramesh Kumar.*See patient details$/));
    expect(router.push).toHaveBeenLastCalledWith('/circle/patient');
  });
});
