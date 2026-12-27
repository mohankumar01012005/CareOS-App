import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/**
 * The SOS alarm of this phone (modules/sos-alarm, Android only): when an SOS arrives it rings and vibrates for two
 * minutes with a red full screen, also while the phone is locked or CareOS is closed. All of that runs without
 * JavaScript. Null in Expo Go, on iPhones and in older APKs: there an SOS is a normal, loud notification.
 */
type SosAlarmModule = {
  /** `server`: where the phone confirms a chat message that arrived while CareOS is closed (two ticks for the writer). */
  setTexts(texts: Record<'open' | 'stop' | 'channel' | 'server', string>): void;
  canShowOnLockScreen(): boolean;
  canShowOverApps(): boolean;
  openLockScreenSettings(): void;
  openOverAppsSettings(): void;
};

export const sosAlarm = Platform.OS === 'android' ? requireOptionalNativeModule<SosAlarmModule>('SosAlarm') : null;

/** What the person still has to allow, the most important first. Null when the alarm can always fill the screen. */
export type SosAlarmNeeds = 'lockScreen' | 'overApps' | null;

export function sosAlarmNeeds(alarm: Pick<SosAlarmModule, 'canShowOnLockScreen' | 'canShowOverApps'> | null = sosAlarm): SosAlarmNeeds {
  if (!alarm) return null;
  if (!alarm.canShowOnLockScreen()) return 'lockScreen';
  return alarm.canShowOverApps() ? null : 'overApps';
}
