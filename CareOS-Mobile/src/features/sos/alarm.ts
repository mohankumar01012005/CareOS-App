import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';

/**
 * The SOS alarm of this phone (modules/sos-alarm, Android only): when an SOS arrives it rings and vibrates for two
 * minutes with a red full screen, also while the phone is locked or CareOS is closed. All of that runs without
 * JavaScript. Null in Expo Go, on iPhones and in older APKs: there an SOS is a normal, loud notification.
 */
export const sosAlarm = Platform.OS === 'android' ? requireOptionalNativeModule<SosAlarmModule>('SosAlarm') : null;

/** Words and the key for chat notifications, which can be answered while CareOS is closed (only in APKs newer than 13). */
type ChatText = 'reply' | 'me' | 'everyone' | 'photo' | 'video' | 'voice' | 'notSent' | 'retry' | 'pushToken' | 'replyKey';
/** Words for calls (only in APKs from 1.5.0, see features/calls/phone.ts). */
type CallText = 'callGroup' | 'callVideo' | 'callAudio' | 'callDecline' | 'callAccept' | 'callMissed' | 'callBack' | 'callChannel' | 'callOngoing';

type SosAlarmModule = {
  /** `server`: where the phone confirms a chat message that arrived while CareOS is closed (two ticks for the writer). */
  setTexts(texts: Partial<Record<'open' | 'stop' | 'channel' | 'server' | ChatText | CallText, string>>): void;
  /** Only in APKs newer than 13: shows a message that just arrived, with "Reply". `received` comes with the push. */
  showChat?(received: string): boolean;
  /** Only in APKs newer than 13: takes the notification of this chat away. */
  clearChat?(circleId: string, chatId: string): void;
  canShowOnLockScreen(): boolean;
  canShowOverApps(): boolean;
  openLockScreenSettings(): void;
  openOverAppsSettings(): void;
};

/** What the person still has to allow, the most important first. Null when the alarm can always fill the screen. */
export type SosAlarmNeeds = 'lockScreen' | 'overApps' | null;

export function sosAlarmNeeds(alarm: Pick<SosAlarmModule, 'canShowOnLockScreen' | 'canShowOverApps'> | null = sosAlarm): SosAlarmNeeds {
  if (!alarm) return null;
  if (!alarm.canShowOnLockScreen()) return 'lockScreen';
  return alarm.canShowOverApps() ? null : 'overApps';
}
