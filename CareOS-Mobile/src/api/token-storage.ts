import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Auth tokens live in the phone's encrypted keychain/keystore (expo-secure-store),
 * never in AsyncStorage. On web (dev only) we fall back to localStorage.
 */

const ACCESS_KEY = 'careos.accessToken';
const REFRESH_KEY = 'careos.refreshToken';

export type Tokens = {
  accessToken: string;
  refreshToken: string;
};

const isWeb = Platform.OS === 'web';

async function getItem(key: string) {
  if (isWeb) return globalThis.localStorage?.getItem(key) ?? null;
  return SecureStore.getItemAsync(key);
}

async function setItem(key: string, value: string) {
  if (isWeb) return globalThis.localStorage?.setItem(key, value);
  return SecureStore.setItemAsync(key, value);
}

async function deleteItem(key: string) {
  if (isWeb) return globalThis.localStorage?.removeItem(key);
  return SecureStore.deleteItemAsync(key);
}

// In-memory copy so every request doesn't hit the keystore.
let cache: Tokens | null | undefined;

export const tokenStorage = {
  async get(): Promise<Tokens | null> {
    if (cache !== undefined) return cache;
    const [accessToken, refreshToken] = await Promise.all([getItem(ACCESS_KEY), getItem(REFRESH_KEY)]);
    cache = accessToken && refreshToken ? { accessToken, refreshToken } : null;
    return cache;
  },

  async set(tokens: Tokens) {
    cache = tokens;
    await Promise.all([setItem(ACCESS_KEY, tokens.accessToken), setItem(REFRESH_KEY, tokens.refreshToken)]);
  },

  async clear() {
    cache = null;
    await Promise.all([deleteItem(ACCESS_KEY), deleteItem(REFRESH_KEY)]);
  },
};
