import { isRunningInExpoGo } from 'expo';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import type { ReactNode } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ApiError } from '@/api/errors';
import * as api from '@/api/social.api';
import FacebookLoginRoute from '@/app/facebook-login';
import GoogleLoginRoute from '@/app/google-login';
import { SocialButtons } from '@/components/auth/SocialButtons';
import '@/i18n';

let mockParams: { ticket?: string; error?: string } = {};
const mockSignIn = jest.fn(async () => {});
const mockReplace = jest.fn();
jest.mock('expo', () => ({ ...jest.requireActual('expo'), isRunningInExpoGo: jest.fn(() => false) }));
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true, replace: (to: unknown) => mockReplace(to) },
  useLocalSearchParams: () => mockParams,
}));
jest.mock('expo-secure-store', () => {
  const saved: Record<string, string> = {};
  return {
    getItemAsync: jest.fn(async (k: string) => saved[k] ?? null),
    setItemAsync: jest.fn(async (k: string, v: string) => void (saved[k] = v)),
    deleteItemAsync: jest.fn(async (k: string) => void delete saved[k]),
  };
});
jest.mock('expo-linking', () => ({ createURL: (path: string) => `careosmobile://${path}` }));
jest.mock('expo-web-browser', () => ({ openAuthSessionAsync: jest.fn(async () => ({ type: 'dismiss' })) }));
jest.mock('@/api/social.api');
jest.mock('@/store/session-store', () => {
  const state = { status: 'signedOut', user: null, signIn: mockSignInLater };
  return { useSessionStore: Object.assign((pick: (s: typeof state) => unknown) => pick(state), { getState: () => state }) };
});
function mockSignInLater() {
  return mockSignIn();
}
// The page's movement is tested elsewhere; here only what is on it counts.
jest.mock('@/components/auth/AuthScreen', () => {
  const { useImperativeHandle } = jest.requireActual('react');
  return {
    AuthScreen: ({ ref, children }: { ref?: unknown; children: ReactNode }) => {
      useImperativeHandle(ref, () => ({ leave: async (next: () => Promise<void>) => next() }));
      return children;
    },
  };
});

const social = jest.mocked(api);
const session = { user: { id: 'u1', name: 'Asha', email: 'asha@gmail.com' }, tokens: { accessToken: 'a', refreshToken: 'r' } };
const KEY = 'careos.googleLogin';

const show = (page: ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { networkMode: 'always', gcTime: Infinity } } })}>
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 800 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
        {page}
      </SafeAreaProvider>
    </QueryClientProvider>,
  );

beforeEach(async () => {
  jest.clearAllMocks();
  mockParams = { ticket: 't1' };
  await SecureStore.setItemAsync(KEY, JSON.stringify({ secret: 's1', purpose: 'login' }));
});

describe('the Google button', () => {
  it('opens Google and keeps the secret on this phone', async () => {
    social.startSocial.mockResolvedValue({ url: 'https://accounts.google.com/x', secret: 's2' });
    const { getByLabelText } = await show(<SocialButtons />);
    await fireEvent.press(getByLabelText('Continue with Google'));
    await waitFor(() => expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalled());
    expect(jest.mocked(WebBrowser.openAuthSessionAsync).mock.calls[0][0]).toBe('https://accounts.google.com/x');
    // Otherwise Android shows the page of the last login again.
    expect(jest.mocked(WebBrowser.openAuthSessionAsync).mock.calls[0][2]).toMatchObject({ createTask: false });
    expect(social.startSocial.mock.calls[0][1]).toMatch(/google-login$/);
    expect(JSON.parse((await SecureStore.getItemAsync(KEY)) ?? '')).toEqual({ secret: 's2', purpose: 'login' });
  });

  it('comes back to Expo Go when the app is tested there', async () => {
    jest.mocked(isRunningInExpoGo).mockReturnValue(true);
    social.startSocial.mockResolvedValue({ url: 'https://accounts.google.com/x', secret: 's2' });
    const { getByLabelText } = await show(<SocialButtons />);
    await fireEvent.press(getByLabelText('Continue with Google'));
    await waitFor(() => expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalled());
    expect(social.startSocial.mock.calls[0][1]).toMatch(/^exp:.*\/--\/google-login$/);
    jest.mocked(isRunningInExpoGo).mockReturnValue(false);
  });

  it('says "not available right now" while the server has no settings for it, and for Apple', async () => {
    social.startSocial.mockRejectedValue(new ApiError(503, 'GOOGLE_NOT_CONFIGURED', ''));
    const { getByLabelText, findByText } = await show(<SocialButtons />);
    await fireEvent.press(getByLabelText('Continue with Google'));
    await findByText(/^Google login is not available right now/);
    social.startSocial.mockRejectedValue(new ApiError(503, 'FACEBOOK_NOT_CONFIGURED', ''));
    await fireEvent.press(getByLabelText('Continue with Facebook'));
    await findByText(/^Facebook login is not available right now/);
    await fireEvent.press(getByLabelText('Continue with Apple'));
    await findByText(/^Apple login is not available right now/);
    expect(WebBrowser.openAuthSessionAsync).not.toHaveBeenCalled();
  });

  it('says so when there is no internet', async () => {
    social.startSocial.mockRejectedValue(new ApiError(0, 'NETWORK_ERROR', ''));
    const { getByLabelText, findByText } = await show(<SocialButtons />);
    await fireEvent.press(getByLabelText('Continue with Google'));
    await findByText(/Could not reach CareOS/);
  });
});

describe('coming back from Google', () => {
  it('logs in, and forgets the secret', async () => {
    social.exchangeSocial.mockResolvedValue(session as never);
    await show(<GoogleLoginRoute />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'));
    expect(social.exchangeSocial).toHaveBeenCalledWith('google', { ticket: 't1', secret: 's1' });
    expect(mockSignIn).toHaveBeenCalledTimes(1);
    expect(await SecureStore.getItemAsync(KEY)).toBeNull();
  });

  it('makes no account before the person agrees to the terms', async () => {
    social.exchangeSocial.mockResolvedValue({ next: 'register', name: 'Asha Devi', email: 'asha@gmail.com' });
    social.registerWithSocial.mockResolvedValue(session as never);
    const { findByText, getByText, getByRole } = await show(<GoogleLoginRoute />);
    await fireEvent.press(await findByText('Create account'));
    getByText('Please agree to continue.');
    expect(social.registerWithSocial).not.toHaveBeenCalled();
    await fireEvent.press(getByRole('checkbox'));
    await fireEvent.press(getByText('Create account'));
    await waitFor(() => expect(mockSignIn).toHaveBeenCalled());
    expect(social.registerWithSocial.mock.calls[0][1]).toMatchObject({ ticket: 't1', secret: 's1', name: 'Asha Devi' });
  });

  it('asks once for the password of an account that exists', async () => {
    social.exchangeSocial.mockResolvedValue({ next: 'link', email: 'asha@gmail.com' });
    social.linkSocial.mockRejectedValueOnce(new ApiError(400, 'PASSWORD_INCORRECT', '')).mockResolvedValue(session as never);
    const { findByText, findByLabelText, getByText } = await show(<GoogleLoginRoute />);
    await fireEvent.changeText(await findByLabelText('Password'), 'Test1234');
    await fireEvent.press(getByText('Log in'));
    await findByText('The password is not correct.');
    expect(mockSignIn).not.toHaveBeenCalled();
    await fireEvent.press(getByText('Log in'));
    await waitFor(() => expect(mockSignIn).toHaveBeenCalled());
  });

  it('a link this phone did not start does nothing', async () => {
    await SecureStore.deleteItemAsync(KEY);
    const { findByText } = await show(<GoogleLoginRoute />);
    await findByText(/That took too long/);
    expect(social.exchangeSocial).not.toHaveBeenCalled();
  });

  it('says when it was cancelled', async () => {
    mockParams = { error: 'cancelled' };
    const { getByText } = await show(<GoogleLoginRoute />);
    getByText('Google login was cancelled.');
    await act(async () => {});
    expect(social.exchangeSocial).not.toHaveBeenCalled();
  });

  it('before deleting an account it only confirms who it is', async () => {
    await SecureStore.setItemAsync(KEY, JSON.stringify({ secret: 's1', purpose: 'delete' }));
    const { findByText } = await show(<GoogleLoginRoute />);
    await findByText('Delete my account');
    expect(social.exchangeSocial).not.toHaveBeenCalled();
  });
});

describe('Facebook', () => {
  const FB_KEY = 'careos.facebookLogin';
  beforeEach(() => SecureStore.setItemAsync(FB_KEY, JSON.stringify({ secret: 'f1', purpose: 'login' })));

  it('opens Facebook and comes back to its own page', async () => {
    social.startSocial.mockResolvedValue({ url: 'https://www.facebook.com/x', secret: 'f2' });
    const { getByLabelText } = await show(<SocialButtons />);
    await fireEvent.press(getByLabelText('Continue with Facebook'));
    await waitFor(() => expect(WebBrowser.openAuthSessionAsync).toHaveBeenCalled());
    expect(social.startSocial.mock.calls[0]).toEqual(['facebook', 'careosmobile://facebook-login']);
    expect(JSON.parse((await SecureStore.getItemAsync(FB_KEY)) ?? '')).toEqual({ secret: 'f2', purpose: 'login' });
  });

  it('makes an account also when Facebook gives no email', async () => {
    social.exchangeSocial.mockResolvedValue({ next: 'register', name: 'Kamla', email: null });
    social.registerWithSocial.mockResolvedValue(session as never);
    const { findByText, getByText, getByRole, queryByLabelText } = await show(<FacebookLoginRoute />);
    await findByText('Create account');
    expect(queryByLabelText('Email')).toBeNull();
    await fireEvent.press(getByRole('checkbox'));
    await fireEvent.press(getByText('Create account'));
    await waitFor(() => expect(mockSignIn).toHaveBeenCalled());
    expect(social.registerWithSocial).toHaveBeenCalledWith('facebook', expect.objectContaining({ ticket: 't1', secret: 'f1', name: 'Kamla' }));
  });

  it('says which login the account was made with', async () => {
    social.exchangeSocial.mockRejectedValue(new ApiError(409, 'USE_OTHER_LOGIN', '', undefined, { provider: 'Google' }));
    const { findByText } = await show(<FacebookLoginRoute />);
    await findByText(/Please log in with Google\.$/);
  });

  it('names Facebook when something went wrong', async () => {
    mockParams = { error: 'failed' };
    const { getByText } = await show(<FacebookLoginRoute />);
    getByText('Facebook login did not work. Please try again.');
  });
});
