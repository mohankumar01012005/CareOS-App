import { useNetInfo } from '@react-native-community/netinfo';

/**
 * True only when we know the phone is offline.
 * `isInternetReachable` is null while unknown, so we don't flash the banner on startup.
 */
export function useIsOffline() {
  const { isConnected, isInternetReachable } = useNetInfo();
  return isConnected === false || isInternetReachable === false;
}
