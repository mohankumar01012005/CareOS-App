import * as Location from 'expo-location';

import type { SosLocation } from '@/api/sos.api';

/** Finding the exact place can take long indoors; a rough place from the last minutes is better than none. */
const EXACT_MS = 15_000;
const RECENT_MS = 10 * 60 * 1000;

/** Where this phone is now. Null when not allowed, switched off or not found: SOS works without it. */
export async function findLocation(): Promise<SosLocation | null> {
  try {
    if (!(await Location.requestForegroundPermissionsAsync()).granted) return null;
    const exact = await Promise.race([
      // Without the option Android may cover the emergency buttons with a long "Location Accuracy" question.
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High, mayShowUserSettingsDialog: false }).catch(() => null),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), EXACT_MS)),
    ]);
    const found = exact ?? (await Location.getLastKnownPositionAsync({ maxAge: RECENT_MS }));
    return found && { latitude: found.coords.latitude, longitude: found.coords.longitude, accuracy: found.coords.accuracy };
  } catch {
    return null;
  }
}
