import { render } from '@testing-library/react-native';

import type { EmergencyCard } from '@/api/emergency-card.api';
import EmergencyCardScreen from '@/app/emergency-card';
import { ROLES, type Role } from '@/constants/roles';

jest.mock('react-native-safe-area-context', () => jest.requireActual('react-native-safe-area-context/jest/mock').default);

let mockRole: Role = 'FAMILY_MEMBER';
let mockData: EmergencyCard;
jest.mock('@/features/circles/use-circles', () => ({
  useActiveCircle: () => ({ circle: { id: 'c1' }, role: mockRole, can: jest.requireActual('@/constants/roles').getPermissions(mockRole) }),
}));
jest.mock('@/features/emergency-card/use-emergency-card', () => ({
  useEmergencyCard: () => ({ data: mockData }),
  useChangeEmergencyCard: () => ({ mutate: jest.fn(), isPending: false }),
}));

const info: EmergencyCard['info'] = {
  name: 'Ramesh',
  photo: null,
  age: 74,
  gender: 'male',
  bloodGroup: 'B+',
  allergies: [],
  conditions: [],
  contacts: [],
  medicines: [],
  documents: [{ id: 'd1', title: 'Insurance paper', category: 'OTHER', issuedDate: null }],
};
const card = { url: `https://web.example.com/e/${'A'.repeat(22)}`, createdAt: '2026-12-30T05:00:00Z', lastOpenedAt: null };
const others = ROLES.filter((role) => role !== 'CARE_RECEIVER');

it.each(others)('%s sees and prints the code, but cannot change it', async (role) => {
  mockRole = role;
  mockData = { card, info };
  const { getByText, queryByText } = await render(<EmergencyCardScreen />);
  for (const text of ['Scan this in an emergency', 'Card for the wallet', 'Insurance paper', 'See the page']) getByText(text);
  for (const text of ['Make a new code', 'Turn off the card', 'Picture for the lock screen']) expect(queryByText(text)).toBeNull();
});

it.each(others)('%s reads that the patient has not made it yet', async (role) => {
  mockRole = role;
  mockData = { card: null, info: null };
  const { getByText, queryByText } = await render(<EmergencyCardScreen />);
  getByText(/The patient has not made this card yet/);
  expect(queryByText('Make my QR card')).toBeNull();
});

it('the patient makes it and has every choice', async () => {
  mockRole = 'CARE_RECEIVER';
  mockData = { card: null, info };
  const start = await render(<EmergencyCardScreen />);
  start.getByText('Make my QR card');
  start.getByText('Insurance paper');
  await start.unmount();
  mockData = { card, info };
  const { getByText } = await render(<EmergencyCardScreen />);
  for (const text of ['Scan this in an emergency', 'Picture for the lock screen', 'Make a new code', 'Turn off the card']) getByText(text);
});
