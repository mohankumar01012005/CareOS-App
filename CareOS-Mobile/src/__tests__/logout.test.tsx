import { act, fireEvent, render, renderHook, waitFor } from '@testing-library/react-native';

import { LogoutButton } from '@/components/auth/LogoutButton';
import { useStartAfterLogout } from '@/features/auth/use-start-after-logout';
import '@/i18n';
import { useSessionStore } from '@/store/session-store';

let mockPath = '/home';
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ router: { replace: (to: string) => mockReplace(to) }, usePathname: () => mockPath }));

const user = { id: 'u1', name: 'Asha', email: 'asha@gmail.com' } as never;
const set = (status: 'signedIn' | 'signedOut' | 'booting') => act(async () => useSessionStore.setState({ status, user: status === 'signedIn' ? user : null }));

beforeEach(async () => {
  mockPath = '/home';
  await set('booting');
  mockReplace.mockClear();
});

it('goes to the start page after every logout, once', async () => {
  await renderHook(() => useStartAfterLogout());
  await set('signedIn');
  expect(mockReplace).not.toHaveBeenCalled();
  await set('signedOut');
  expect(mockReplace.mock.calls).toEqual([['/']]);
});

it('does nothing when the app opens logged out', async () => {
  await renderHook(() => useStartAfterLogout());
  await set('signedOut');
  expect(mockReplace).not.toHaveBeenCalled();
});

it('stays on an invite after "log out and continue"', async () => {
  mockPath = '/invite/abc';
  await renderHook(() => useStartAfterLogout());
  await set('signedIn');
  await set('signedOut');
  expect(mockReplace).not.toHaveBeenCalled();
});

it('the button asks first, in the app\'s own popup', async () => {
  const signOut = jest.fn(async () => {});
  const before = useSessionStore.getState().signOut;
  useSessionStore.setState({ signOut });
  const { getByText, getByTestId, queryByText } = await render(<LogoutButton />);
  await fireEvent.press(getByText('Log out'));
  getByText('Log out?');
  getByText('You will need to log in again to use CareOS.');
  await fireEvent.press(getByText('Cancel'));
  await waitFor(() => expect(queryByText('Log out?')).toBeNull());
  expect(signOut).not.toHaveBeenCalled();

  await fireEvent.press(getByText('Log out'));
  await fireEvent.press(getByTestId('confirm-yes'));
  await waitFor(() => expect(signOut).toHaveBeenCalledTimes(1));
  useSessionStore.setState({ signOut: before });
});
