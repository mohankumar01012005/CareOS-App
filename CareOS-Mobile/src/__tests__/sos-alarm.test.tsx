import { fireEvent, render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import OpenScreen from '@/app/open';
import { TurnOnCard } from '@/components/notifications/TurnOnCard';
import type { Role } from '@/constants/roles';
import { sosAlarm, sosAlarmNeeds, type SosAlarmNeeds } from '@/features/sos/alarm';
import '@/i18n';
import { useSessionStore } from '@/store/session-store';
import { useSettingsStore } from '@/store/settings-store';

let mockNeeds: SosAlarmNeeds = null;
let mockRole: Role = 'FAMILY_MEMBER';
let mockParams = {};
const mockRead = jest.fn();
const mockRedirect = jest.fn((_: unknown) => null);
jest.mock('@react-native-community/netinfo', () => require('@react-native-community/netinfo/jest/netinfo-mock'));
jest.mock('expo-router', () => ({ Redirect: ({ href }: { href: unknown }) => mockRedirect(href), useLocalSearchParams: () => mockParams }));
jest.mock('@/features/notifications/use-notifications', () => ({ useMarkRead: () => ({ mutate: mockRead }) }));
jest.mock('@/features/notifications/reminders', () => ({ useRemindersOn: () => true }));
jest.mock('@/features/circles/use-circles', () => ({
  useActiveCircle: () => ({ role: mockRole }),
  useCircles: () => ({ isPending: false, data: [{ id: 'c1' }, { id: 'c2' }] }),
}));
jest.mock('@/features/notifications/device', () => ({
  usePermissionStore: (pick: (s: object) => unknown) => pick({ permission: 'granted', onTime: true, sosNeeds: mockNeeds }),
}));
jest.mock('@/features/sos/alarm', () => ({
  ...jest.requireActual('@/features/sos/alarm'),
  sosAlarm: { openLockScreenSettings: jest.fn(), openOverAppsSettings: jest.fn() },
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockRole = 'FAMILY_MEMBER';
  useSettingsStore.setState({ hideSosAlarmCard: false });
});

const phone = (lock: boolean, over: boolean) => ({ canShowOnLockScreen: () => lock, canShowOverApps: () => over });

it('asks for the lock screen first, then for other apps', () => {
  expect(sosAlarmNeeds(phone(false, false))).toBe('lockScreen');
  expect(sosAlarmNeeds(phone(true, false))).toBe('overApps');
  expect(sosAlarmNeeds(phone(true, true))).toBeNull();
  expect(sosAlarmNeeds(null)).toBeNull(); // Expo Go, iPhone
});

it('the card opens the right settings page and can be put away', async () => {
  mockNeeds = 'lockScreen';
  const first = await render(<TurnOnCard />);
  await fireEvent.press(first.getByText('Open settings'));
  expect(sosAlarm?.openLockScreenSettings).toHaveBeenCalled();
  await first.unmount();

  mockNeeds = 'overApps';
  const second = await render(<TurnOnCard />);
  await fireEvent.press(second.getByText('Open settings'));
  expect(sosAlarm?.openOverAppsSettings).toHaveBeenCalled();
  await fireEvent.press(second.getByText('Not now'));
  expect(second.queryByText('Open settings')).toBeNull();
});

it('is not shown to the patient, who never gets an SOS', async () => {
  mockNeeds = 'overApps';
  mockRole = 'CARE_RECEIVER';
  const { queryByText } = await render(<TurnOnCard always />);
  expect(queryByText('Open settings')).toBeNull();
});

it('"See and help" opens that SOS, for the right patient, and marks it as read', async () => {
  useSessionStore.setState({ activeCircleId: 'c1' });
  mockParams = { to: 'sos', sosId: 's1', circleId: 'c2', notificationId: 'n1', at: String(Date.now()) };
  await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <OpenScreen />
    </SafeAreaProvider>,
  );
  expect(useSessionStore.getState().activeCircleId).toBe('c2');
  expect(mockRedirect).toHaveBeenLastCalledWith({ pathname: '/sos/[id]', params: { id: 's1' } });
  expect(mockRead).toHaveBeenCalledWith(['n1']);
});

it('an old link does not bring back an SOS from hours ago', async () => {
  useSessionStore.setState({ activeCircleId: 'c2' });
  mockParams = { to: 'sos', sosId: 's1', circleId: 'c2', at: String(Date.now() - 3600_000) };
  await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <OpenScreen />
    </SafeAreaProvider>,
  );
  expect(mockRedirect).toHaveBeenLastCalledWith('/home');
});
