import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';

import { startGoogle } from '@/api/google.api';

/** Why the person goes to Google: to log in, or to prove who they are before deleting their account. */
export type GooglePurpose = 'login' | 'delete';

// On the phone's safe storage: Android may close the app while the browser is in front.
const KEY = 'careos.googleLogin';

/** Our page /google-login. Expo Go calls itself a real build, so Linking would give an address that it cannot open. */
const returnAddress = () =>
  isRunningInExpoGo() ? `exp://${Constants.expoConfig?.hostUri}/--/google-login` : Linking.createURL('google-login');

/**
 * Android's usual way leaves the old page open, and the next login would show that one again. So the page opens in
 * our own window, which closes it when Google comes back; Expo Go cannot do that and needs a second window.
 */
const androidWindow = () => (isRunningInExpoGo() ? { useProxyActivity: false, showInRecents: true } : { createTask: false });

/** Opens Google in the browser. It comes back to the page /google-login with a ticket. */
export async function openGoogle(purpose: GooglePurpose) {
  const returnTo = returnAddress();
  const { url, secret } = await startGoogle(returnTo);
  await SecureStore.setItemAsync(KEY, JSON.stringify({ secret, purpose }));
  const result = await WebBrowser.openAuthSessionAsync(url, returnTo, androidWindow());
  // Android opens the link by itself; an iPhone hands it to us.
  if (Platform.OS === 'ios' && result.type === 'success') {
    const { ticket, error } = Linking.parse(result.url).queryParams ?? {};
    router.push({ pathname: '/google-login', params: { ticket: ticket as string, error: error as string } });
  }
}

/** The secret of the login this phone started last, or null. */
export async function startedGoogle(): Promise<{ secret: string; purpose: GooglePurpose } | null> {
  const saved = await SecureStore.getItemAsync(KEY);
  return saved ? JSON.parse(saved) : null;
}

export const forgetGoogle = () => SecureStore.deleteItemAsync(KEY);
