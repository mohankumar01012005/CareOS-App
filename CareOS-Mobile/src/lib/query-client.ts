import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import { QueryClient, focusManager, onlineManager } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

import { ApiError } from '@/api/errors';

const ONE_MINUTE = 60 * 1000;
const ONE_DAY = 24 * 60 * ONE_MINUTE;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Data is "fresh" for 1 minute; after that we refetch when the screen is used again.
      staleTime: ONE_MINUTE,
      // Keep data for a day so it can be shown offline.
      gcTime: ONE_DAY,
      // Retry network blips, never retry 4xx (wrong input / no permission won't fix itself).
      retry: (failureCount, error) => {
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
        return failureCount < 2;
      },
      // Show cached data when offline instead of an error.
      networkMode: 'offlineFirst',
    },
    mutations: {
      retry: false,
      // Always try the save and fail fast with "Check your internet" when offline.
      // (Pausing silently left a spinner forever, and the save was lost if the app was closed.)
      networkMode: 'always',
    },
  },
});

/** Saves the query cache to the phone so the app shows last-known data offline. */
export const queryPersister = createAsyncStoragePersister({
  storage: AsyncStorage,
  key: 'careos-query-cache',
  throttleTime: 2000,
});

export const PERSIST_MAX_AGE = ONE_DAY;

/** Bumping this throws away old cached data after an app update changes data shapes. */
export const CACHE_BUSTER = 'v1';

let wired = false;

/** Connect TanStack Query to the phone's network status and app foreground/background. */
export function wireQueryClientToDevice() {
  if (wired) return;
  wired = true;

  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => {
      setOnline(state.isConnected !== false && state.isInternetReachable !== false);
    }),
  );

  if (Platform.OS !== 'web') {
    AppState.addEventListener('change', (status) => {
      focusManager.setFocused(status === 'active');
    });
  }
}
