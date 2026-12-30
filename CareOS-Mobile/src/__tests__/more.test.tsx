import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import MoreTab from '@/app/(tabs)/more';
import SettingsScreen from '@/app/settings';
import { getPermissions, type Role } from '@/constants/roles';
import '@/i18n';
import { useSettingsStore } from '@/store/settings-store';

let mockRole: Role = 'MAIN_CARETAKER';
const mockCan = (role: Role) => getPermissions(role);
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true, replace: jest.fn() } }));
jest.mock('@/components/navigation/TabScreen', () => ({ TabScreen: ({ children }: { children: ReactNode }) => children }));
jest.mock('@/components/auth/LogoutDialog', () => ({ useLogout: () => ({ askLogout: jest.fn(), logoutDialog: null }) }));
jest.mock('@/features/circles/use-circles', () => ({
  useActiveCircle: () => ({ circle: { id: 'c1' }, circles: { data: [{}, {}], refetch: jest.fn() }, can: mockCan(mockRole), role: mockRole }),
}));
jest.mock('@/features/circles/use-members', () => ({
  useCircleMembers: () => ({ data: { members: [{ id: 'm1', user: { id: 'u2', name: 'Ravi' } }] }, refetch: jest.fn(), isRefetching: false }),
}));

beforeEach(() => {
  mockRole = 'MAIN_CARETAKER';
  jest.mocked(router.push).mockClear();
});

describe('More', () => {
  it('opens every page, and the settings are on their own page', async () => {
    const { getByLabelText, getByText, queryByText } = await render(<MoreTab />);
    const pages: [string, string][] = [
      ['Emergency documents', '/documents/emergency'],
      ['Doctor visits', '/visits'],
      ['Daily routine', '/routine'],
      ['Documents', '/documents'],
      ['Health Trends', '/health/trends'],
      ['Health alerts', '/health/alerts'],
      ["Doctor's Brief", '/health/brief'],
      ['Care summary', '/summary'],
      ['Search', '/search'],
      ['Normal ranges', '/health/ranges'],
      ['Messages', '/chats'],
      ['Family & Caretakers', '/circle/members'],
      ['Expenses', '/expenses'],
      ['Patient details', '/circle/patient'],
      ['Switch patient', '/circle/choose'],
      ['Add a patient', '/circle/create'],
      ['Join with invite', '/invite'],
      ['App settings', '/settings'],
      ['Notifications', '/notifications'],
      ['My profile', '/profile'],
      ['Help', '/help'],
      ['Terms & Privacy', '/terms'],
    ];
    for (const [label, href] of pages) {
      await fireEvent.press(getByLabelText(label));
      expect(router.push).toHaveBeenLastCalledWith(href);
    }
    getByText('Ravi');
    getByLabelText('Simple mode for elders');
    getByLabelText('Log out');
    expect(queryByText('Text size')).toBeNull();
  });

  it('hides what a family member cannot change', async () => {
    mockRole = 'FAMILY_MEMBER';
    const { getByLabelText, queryByLabelText } = await render(<MoreTab />);
    expect(queryByLabelText('Normal ranges')).toBeNull();
    expect(queryByLabelText('Patient details')).toBeNull();
    getByLabelText('Emergency QR card'); // everybody can show it
  });

  it('the patient finds everything except the alert limits', async () => {
    mockRole = 'CARE_RECEIVER';
    const { getByLabelText, queryByLabelText } = await render(<MoreTab />);
    for (const label of ['Emergency documents', 'Emergency QR card', 'Doctor visits', 'Documents', 'Health Trends', 'Health alerts', "Doctor's Brief", 'Care summary', 'Search', 'Family & Caretakers', 'My details', 'Simple mode for elders', 'Log out'])
      getByLabelText(label);
    expect(queryByLabelText('Normal ranges')).toBeNull();
  });
});

it('App settings has language, text size, dark screen and read aloud', async () => {
  const { getByTestId, getByText } = await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <SettingsScreen />
    </SafeAreaProvider>,
  );
  getByTestId('language-setting');
  await fireEvent.press(getByText('Large'));
  await fireEvent.press(getByText('Dark'));
  await fireEvent.press(getByText('Off'));
  expect(useSettingsStore.getState()).toMatchObject({ textSize: 'large', theme: 'dark', readAloud: false });
});
