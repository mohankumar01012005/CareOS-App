import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import type { TFunction } from 'i18next';
import { Platform } from 'react-native';

import { ApiError, getErrorMessageKey } from '@/api/errors';
import { startSocial, type SocialProvider } from '@/api/social.api';

export const SOCIAL_NAMES = { google: 'Google', facebook: 'Facebook' } as const satisfies Record<SocialProvider, string>;

/** Why the person goes to Google or Facebook: to log in, or to prove who they are before deleting their account. */
export type SocialPurpose = 'login' | 'delete';

// On the phone's safe storage: Android may close the app while the browser is in front.
const keyOf = (provider: SocialProvider) => `careos.${provider}Login`;

/** Our page /google-login or /facebook-login. Expo Go calls itself a real build, so Linking would give an address that it cannot open. */
const returnAddress = (provider: SocialProvider) =>
  isRunningInExpoGo() ? `exp://${Constants.expoConfig?.hostUri}/--/${provider}-login` : Linking.createURL(`${provider}-login`);

/**
 * Android's usual way leaves the old page open, and the next login would show that one again. So the page opens in
 * our own window, which closes it when the login comes back; Expo Go cannot do that and needs a second window.
 */
const androidWindow = () => (isRunningInExpoGo() ? { useProxyActivity: false, showInRecents: true } : { createTask: false });

/** Opens Google or Facebook in the browser. It comes back to our page with a ticket. */
export async function openSocial(provider: SocialProvider, purpose: SocialPurpose) {
  const returnTo = returnAddress(provider);
  const { url, secret } = await startSocial(provider, returnTo);
  await SecureStore.setItemAsync(keyOf(provider), JSON.stringify({ secret, purpose }));
  const result = await WebBrowser.openAuthSessionAsync(url, returnTo, androidWindow());
  // Android opens the link by itself; an iPhone hands it to us.
  if (Platform.OS === 'ios' && result.type === 'success') {
    const { ticket, error } = Linking.parse(result.url).queryParams ?? {};
    router.push({ pathname: provider === 'google' ? '/google-login' : '/facebook-login', params: { ticket: ticket as string, error: error as string } });
  }
}

/** The secret of the login this phone started last, or null. */
export async function startedSocial(provider: SocialProvider): Promise<{ secret: string; purpose: SocialPurpose } | null> {
  const saved = await SecureStore.getItemAsync(keyOf(provider));
  return saved ? JSON.parse(saved) : null;
}

export const forgetSocial = (provider: SocialProvider) => SecureStore.deleteItemAsync(keyOf(provider));

/** What went wrong, with the name of the company that the person used, or should have used. */
export function socialErrorText(t: TFunction, error: unknown, provider: SocialProvider) {
  const other = error instanceof ApiError && error.code === 'USE_OTHER_LOGIN' ? (error.data as { provider?: string } | undefined)?.provider : null;
  return t(getErrorMessageKey(error), { name: other ?? SOCIAL_NAMES[provider] });
}
