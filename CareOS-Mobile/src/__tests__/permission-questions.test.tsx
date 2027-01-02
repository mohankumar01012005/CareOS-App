import { act, fireEvent, render } from '@testing-library/react-native';
import { AppState, Linking } from 'react-native';

import type { PermissionQuestions as Questions } from '@/components/permissions/PermissionQuestions';
import type { Role } from '@/constants/roles';
import '@/i18n';

// Every start loads the app parts anew: slow the first time on a machine without a cache (GitHub).
jest.setTimeout(60_000);

type Answer = { granted: boolean; canAskAgain: boolean };
const YES = { granted: true, canAskAgain: true };
const NOT_YET = { granted: false, canAskAgain: true };
const NEVER_AGAIN = { granted: false, canAskAgain: false };

let mockRole: Role | null = 'FAMILY_MEMBER';
let mockPath = '/home';
let mockSignedIn = true;
let mockBySos = false;
const mockHas: Record<string, Answer> = {};
const mockBox = jest.fn((_: string) => {});
const mockStore = { permission: 'granted', onTime: true, refresh: jest.fn(async () => {}), request: jest.fn(async () => mockBox('notifications')), requestOnTime: jest.fn(async () => {}) };
const mockAlarm = { lock: true, over: true, canShowOnLockScreen: () => mockAlarm.lock, canShowOverApps: () => mockAlarm.over, openLockScreenSettings: jest.fn(), openOverAppsSettings: jest.fn() };

jest.mock('expo-router', () => ({ usePathname: () => mockPath }));
jest.mock('expo-notifications', () => ({ getPermissionsAsync: async () => mockHas.notifications }));
jest.mock('expo-image-picker', () => ({ getCameraPermissionsAsync: async () => mockHas.camera, requestCameraPermissionsAsync: async () => mockBox('camera') }));
jest.mock('expo-audio', () => ({ getRecordingPermissionsAsync: async () => mockHas.microphone, requestRecordingPermissionsAsync: async () => mockBox('microphone') }));
jest.mock('expo-location', () => ({ getForegroundPermissionsAsync: async () => mockHas.location, requestForegroundPermissionsAsync: async () => mockBox('location') }));
jest.mock('@/components/brand/LogoIntro', () => ({ openedInHurry: () => mockBySos }));
jest.mock('@/store/session-store', () => ({ useSessionStore: (pick: (s: object) => unknown) => pick({ status: mockSignedIn ? 'signedIn' : 'signedOut' }) }));
jest.mock('@/features/circles/use-circles', () => ({ useActiveCircle: () => ({ role: mockRole }) }));
jest.mock('@/features/notifications/reminders', () => ({ useRemindersOn: () => true }));
jest.mock('@/features/notifications/device', () => ({ notificationsSupported: true, usePermissionStore: { getState: () => mockStore } }));
jest.mock('@/features/sos/alarm', () => ({ ...jest.requireActual('@/features/sos/alarm'), sosAlarm: mockAlarm }));

let appState: ((s: string) => void)[] = [];
beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockRole = 'FAMILY_MEMBER';
  mockPath = '/home';
  mockSignedIn = true;
  mockBySos = false;
  Object.assign(mockHas, { notifications: YES, camera: YES, microphone: YES, location: YES });
  Object.assign(mockStore, { permission: 'granted', onTime: true });
  Object.assign(mockAlarm, { lock: true, over: true });
  appState = [];
  jest.spyOn(Linking, 'openSettings').mockResolvedValue();
  jest.spyOn(AppState, 'addEventListener').mockImplementation(((_: string, f: (s: string) => void) => {
    appState.push(f);
    return { remove: () => (appState = appState.filter((x) => x !== f)) };
  }) as never);
});
afterEach(() => jest.useRealTimers());

const settle = () => act(async () => void (await jest.advanceTimersByTimeAsync(1500)));
/** The person comes back from the phone's settings. */
const comeBack = () => act(async () => {
  for (const state of ['background', 'active']) [...appState].forEach((f) => f(state));
  await jest.advanceTimersByTimeAsync(500);
});

/** Closing the app and starting it again: everything the code remembers in memory is gone. */
async function startApp(ready = true) {
  let PermissionQuestions!: typeof Questions;
  jest.isolateModules(() => {
    // The same React as the test, or hooks do not work.
    jest.doMock('react', () => mockReact);
    jest.doMock('react-native', () => mockNative);
    ({ PermissionQuestions } = jest.requireActual('@/components/permissions/PermissionQuestions'));
  });
  const view = await render(<PermissionQuestions ready={ready} />);
  await settle();
  return { ...view, again: () => view.rerender(<PermissionQuestions ready />) };
}
const mockReact = jest.requireActual('react');
const mockNative = jest.requireActual('react-native');

it("asks with the phone's own box for each missing permission, one after the other", async () => {
  Object.assign(mockHas, { notifications: NOT_YET, camera: NOT_YET, location: NOT_YET });
  const view = await startApp();
  expect(mockBox.mock.calls.flat()).toEqual(['notifications', 'camera', 'location']); // the microphone is allowed already
  expect(view.queryByText('Open settings')).toBeNull();
});

it('asks once in a start, and again for exactly the refused one after the app was closed', async () => {
  mockHas.camera = NOT_YET;
  const first = await startApp();
  mockPath = '/tasks';
  await first.again();
  mockPath = '/home';
  await first.again();
  await settle();
  expect(mockBox.mock.calls.flat()).toEqual(['camera']);
  await first.unmount();
  await startApp();
  expect(mockBox.mock.calls.flat()).toEqual(['camera', 'camera']);
});

it('what the phone does not ask any more is named in a popup that opens the settings', async () => {
  Object.assign(mockHas, { camera: NEVER_AGAIN, location: NEVER_AGAIN });
  const view = await startApp();
  expect(mockBox).not.toHaveBeenCalled();
  expect(view.getByText(/Camera, Location/)).toBeTruthy();
  await fireEvent.press(view.getByText('Open settings'));
  await settle();
  expect(Linking.openSettings).toHaveBeenCalledTimes(1);
});

it('then exact reminders, the lock screen and other apps, each with its own settings page', async () => {
  mockStore.onTime = false;
  Object.assign(mockAlarm, { lock: false, over: false });
  const view = await startApp();
  await fireEvent.press(view.getByText('Open settings'));
  await comeBack();
  expect(mockStore.requestOnTime).toHaveBeenCalled();
  expect(view.getByText(/also when the phone is locked/)).toBeTruthy();
  await fireEvent.press(view.getByText('Not now'));
  await settle();
  expect(mockAlarm.openLockScreenSettings).not.toHaveBeenCalled();
  expect(view.getByText(/Display over other apps/)).toBeTruthy();
  await fireEvent.press(view.getByText('Open settings'));
  await comeBack();
  expect(mockAlarm.openOverAppsSettings).toHaveBeenCalled();
});

it('the patient is not asked about the SOS alarm; without notifications nobody is asked about alarms', async () => {
  Object.assign(mockAlarm, { lock: false, over: false });
  mockRole = 'CARE_RECEIVER';
  // Calls come to the patient too: they need the lock screen, but not "over other apps".
  expect((await startApp()).queryByText('Let calls fill the whole screen')).not.toBeNull();
  Object.assign(mockAlarm, { lock: true, over: false });
  expect((await startApp()).queryByText('Open settings')).toBeNull();
  Object.assign(mockAlarm, { lock: false, over: false });
  mockRole = 'FAMILY_MEMBER';
  mockStore.permission = 'ask';
  expect((await startApp()).queryByText('Open settings')).toBeNull();
});

it('waits for the logo, the login, a patient and Home, and never covers an SOS', async () => {
  mockHas.camera = NOT_YET;
  await startApp(false);
  mockSignedIn = false;
  await startApp();
  mockSignedIn = true;
  mockRole = null;
  await startApp();
  mockRole = 'FAMILY_MEMBER';
  mockPath = '/sos/1';
  await startApp();
  mockPath = '/home';
  mockBySos = true;
  await startApp();
  expect(mockBox).not.toHaveBeenCalled();
});

it('an SOS that opens meanwhile takes the popup away and stops the questions', async () => {
  mockStore.onTime = false;
  mockAlarm.over = false;
  const view = await startApp();
  expect(view.getByText('Open settings')).toBeTruthy();
  mockPath = '/sos/1';
  await view.again();
  await settle();
  expect(view.queryByText('Open settings')).toBeNull();
});
