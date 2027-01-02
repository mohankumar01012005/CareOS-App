import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import type { TFunction } from 'i18next';
import { Platform } from 'react-native';
import { create } from 'zustand';

import { ApiError } from '@/api/errors';
import { registerDevice, removeDevice } from '@/api/notifications.api';
import { Env } from '@/config/env';
import { isOpenChat } from '@/features/chat/open-chat';
import { sosAlarm, sosAlarmNeeds, type SosAlarmNeeds } from '@/features/sos/alarm';
import type { LanguageCode } from '@/i18n';

import { ADD_NOTE, CATEGORIES, GIVEN } from './actions';
import { medicineChannel, soundFile, type ReminderSound } from './sounds';

/** Phone side of notifications: permission, Android channels and the push address of this phone. */

export const notificationsSupported = Platform.OS !== 'web';

/** The server names these in its messages (notify.util.js). Android never changes the sound or vibration of an existing channel. */
export const CHANNELS = { family: 'family', sos: 'sos', missed: 'dose_missed', routine: 'routine', checkIn: 'check_in' } as const;

const PUSH_TOKEN_KEY = 'careos-push-token';

if (notificationsSupported) {
  Notifications.setNotificationHandler({
    handleNotification: async ({ request }) => {
      const { data } = request.content;
      // A chat message gets a notification that can be answered; it makes its own sound.
      const show = !isOpenChat(data) && !(data?.type === 'CHAT_MESSAGE' && sosAlarm?.showChat?.(String(data.received)));
      return { shouldShowBanner: show, shouldShowList: show, shouldPlaySound: show, shouldSetBadge: false };
    },
  });
}

// ---------------------------------------------------------------------------
// Permission
// ---------------------------------------------------------------------------

/** `ask`: we may show the phone's permission box. `blocked`: only the phone's settings can turn it on. */
type Permission = 'unknown' | 'granted' | 'ask' | 'blocked';

const toPermission = (p: { granted: boolean; canAskAgain: boolean }): Permission =>
  p.granted ? 'granted' : p.canAskAgain ? 'ask' : 'blocked';

export const usePermissionStore = create<{
  permission: Permission;
  /** Android's "Alarms & reminders" permission. Without it a reminder can ring up to an hour late. */
  onTime: boolean | null;
  /** What the SOS alarm still needs to fill the whole screen. */
  sosNeeds: SosAlarmNeeds;
  refresh: () => Promise<void>;
  request: () => Promise<void>;
  /** Opens the phone's "Alarms & reminders" screen for CareOS. */
  requestOnTime: () => Promise<void>;
}>((set) => ({
  permission: 'unknown',
  onTime: null,
  sosNeeds: null,
  refresh: async () => {
    if (!notificationsSupported) return;
    const [permission, exact] = await Promise.all([
      Notifications.getPermissionsAsync(),
      Notifications.getExactAlarmPermissionsAsync(),
    ]);
    set({ permission: toPermission(permission), onTime: exact.granted, sosNeeds: sosAlarmNeeds() });
  },
  requestOnTime: async () => {
    if (!notificationsSupported) return;
    set({ onTime: (await Notifications.requestExactAlarmPermissionsAsync()).granted });
  },
  request: async () => {
    if (!notificationsSupported) return;
    set({ permission: toPermission(await Notifications.requestPermissionsAsync()) });
  },
}));

/** The channel of the chosen reminder sound. Others are only made when somebody picks them. */
export async function setupMedicineChannel(t: TFunction, sound: ReminderSound) {
  if (Platform.OS !== 'android') return;
  const file = soundFile(sound);
  await Notifications.setNotificationChannelAsync(medicineChannel(sound), {
    name: file ? `${t('notif.channelMedicine')} (${t(`notif.sounds.${sound}`)})` : t('notif.channelMedicine'),
    importance: AndroidImportance.HIGH,
    vibrationPattern: [0, 400, 200, 400],
    ...(file && { sound: file }),
  });
}

/** The buttons under a medicine reminder. They open the app, which does the work (also after it was closed). */
export async function setupQuickActions(t: TFunction) {
  if (!notificationsSupported) return;
  const options = { opensAppToForeground: true };
  const given = { identifier: GIVEN, buttonTitle: t('notif.actionGiven'), options };
  const note = { identifier: ADD_NOTE, buttonTitle: t('notif.actionNote'), options };
  await Notifications.setNotificationCategoryAsync(CATEGORIES.giveAndNote, [given, note]);
  await Notifications.setNotificationCategoryAsync(CATEGORIES.give, [given]);
  await Notifications.setNotificationCategoryAsync(CATEGORIES.routine, [{ identifier: GIVEN, buttonTitle: t('routine.done'), options }]);
}

/** Android needs channels before it shows anything. Calling again only updates the names (language change). */
export async function setupChannels(t: TFunction) {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNELS.family, {
    name: t('notif.channelFamily'),
    importance: AndroidImportance.HIGH,
  });
  await Notifications.setNotificationChannelAsync(CHANNELS.sos, {
    name: t('notif.channelSos'),
    importance: AndroidImportance.MAX,
    vibrationPattern: [0, 1000, 400, 1000, 400, 1000],
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  });
  sosAlarm?.setTexts({ open: t('sos.alarm.open'), stop: t('sos.alarm.stop'), channel: t('notif.channelSos'), server: Env.apiUrl });
  sosAlarm?.setTexts({
    reply: t('chat.actions.reply'),
    me: t('chat.me'),
    everyone: t('chat.everyone'),
    photo: t('notes.files.photo'),
    video: t('chat.files.video'),
    voice: t('notes.files.voice'),
    notSent: t('chat.notSent'),
    retry: t('common.tryAgain'),
  });
  sosAlarm?.setTexts({
    callGroup: t('calls.callsEveryone', { patient: '{{patient}}' }),
    callVideo: t('calls.video'),
    callAudio: t('calls.voice'),
    callDecline: t('calls.decline'),
    callAccept: t('calls.answer'),
    callMissed: t('calls.kinds.missed'),
    callBack: t('calls.back'),
    callChannel: t('calls.title'),
    callOngoing: t('calls.ongoing'),
  });
  // Gentle: a soft tune, no vibration, and it does not pop up over other apps.
  await Notifications.setNotificationChannelAsync(CHANNELS.routine, {
    name: t('routine.title'),
    importance: AndroidImportance.DEFAULT,
    enableVibrate: false,
    sound: soundFile('chime') ?? undefined,
  });
  // The patient asks for something, or nobody heard from them this morning.
  await Notifications.setNotificationChannelAsync(CHANNELS.checkIn, {
    name: t('checkin.title'),
    importance: AndroidImportance.MAX,
    vibrationPattern: [0, 800, 300, 800, 300, 800],
    sound: soundFile('long') ?? undefined,
  });
  // A medicine nobody marked: five long vibrations and a long sound, but only a notification.
  await Notifications.setNotificationChannelAsync(CHANNELS.missed, {
    name: t('notif.channelMissed'),
    importance: AndroidImportance.MAX,
    vibrationPattern: [0, 1000, 400, 1000, 400, 1000, 400, 1000, 400, 1000],
    sound: soundFile('long') ?? undefined,
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
  });
}

// ---------------------------------------------------------------------------
// Push address (Expo push token)
// ---------------------------------------------------------------------------

/**
 * Tell the backend where to send this user's push messages. Fails quietly: without internet, without
 * Firebase or in Expo Go the bell list and medicine reminders still work, and the next start tries again.
 */
export async function registerForPush(language: LanguageCode) {
  try {
    const projectId: string | undefined = Constants.expoConfig?.extra?.eas?.projectId;
    // CareOS Dev (npm run phone) has its own name, but Expo has the Firebase key under the name of the real app.
    const applicationId = __DEV__ && Platform.OS === 'android' ? 'com.careos.app' : undefined;
    const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId, applicationId });
    const saved = await registerDevice(token, language).catch((error) => {
      // A server that does not know this language yet still sends its messages, in English.
      if (language !== 'en' && error instanceof ApiError && error.status === 400) return registerDevice(token, 'en');
      throw error;
    });
    await AsyncStorage.setItem(PUSH_TOKEN_KEY, token);
    // With this the phone may answer a message from its notification. An older server does not send it.
    if (saved?.replyKey) sosAlarm?.setTexts({ pushToken: token, replyKey: saved.replyKey });
  } catch (error) {
    if (__DEV__) console.log('[push] not registered:', error instanceof Error ? error.message : error);
  }
}

/** Nobody is logged in: messages can no longer be answered from a notification. */
function forgetReplyKey() {
  sosAlarm?.setTexts({ replyKey: '' });
}

/** Before logging out: stop push messages to this phone. Best effort, logging out must always work. */
export async function unregisterForPush() {
  forgetReplyKey();
  try {
    const token = await AsyncStorage.getItem(PUSH_TOKEN_KEY);
    if (!token) return;
    await AsyncStorage.removeItem(PUSH_TOKEN_KEY);
    await removeDevice(token);
  } catch {
    // Offline: the backend forgets the phone later, or when someone else logs in on it.
  }
}

/** The chat was opened: its messages do not have to wait in the phone's list any more. */
export async function dismissChatNotifications(circleId: string, chatWith: string) {
  if (!notificationsSupported) return;
  sosAlarm?.clearChat?.(circleId, chatWith);
  try {
    for (const { request } of await Notifications.getPresentedNotificationsAsync()) {
      const data = request.content.data;
      if (data?.type === 'CHAT_MESSAGE' && data.circleId === circleId && data.chatId === chatWith)
        await Notifications.dismissNotificationAsync(request.identifier);
    }
  } catch (error) {
    if (__DEV__) console.log('[notifications] chat not dismissed:', error);
  }
}

/** After logging out, also when the login ended by itself. */
export async function clearAllNotifications() {
  if (!notificationsSupported) return;
  forgetReplyKey();
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.dismissAllNotificationsAsync();
}
