import { getRecordingPermissionsAsync, requestRecordingPermissionsAsync } from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import * as Location from 'expo-location';
import * as Notifications from 'expo-notifications';
import { AppState, Linking, Platform } from 'react-native';

import { usePermissionStore } from '@/features/notifications/device';
import { sosAlarm, sosAlarmNeeds } from '@/features/sos/alarm';

/** What the phone asks for in its own box. */
export type BoxPermission = 'notifications' | 'camera' | 'microphone' | 'location';
/** What only a page of the phone's settings can allow: we explain it first in a popup. */
export type Question = { kind: 'blocked'; names: BoxPermission[] } | { kind: 'onTime' } | { kind: 'lockScreen' } | { kind: 'overApps' };

type Answer = { granted: boolean; canAskAgain: boolean };

const BOXES: { name: BoxPermission; get: () => Promise<Answer>; request: () => Promise<unknown> }[] = [
  // Through the store, so that this phone is registered for messages at once.
  { name: 'notifications', get: () => Notifications.getPermissionsAsync(), request: () => usePermissionStore.getState().request() },
  { name: 'camera', get: () => ImagePicker.getCameraPermissionsAsync(), request: () => ImagePicker.requestCameraPermissionsAsync() },
  { name: 'microphone', get: () => getRecordingPermissionsAsync(), request: () => requestRecordingPermissionsAsync() },
  { name: 'location', get: () => Location.getForegroundPermissionsAsync(), request: () => Location.requestForegroundPermissionsAsync() },
];

/** Before Android 13 there is no box for notifications, only the settings. */
const hasNoBox = (name: BoxPermission) => name === 'notifications' && Platform.OS === 'android' && Number(Platform.Version) < 33;

/** Opens a page of the phone's settings and waits until the person is back in CareOS. */
export function openAndWait(open: () => unknown) {
  return new Promise<void>((resolve) => {
    let left = false;
    const done = () => {
      sub.remove();
      clearTimeout(notOpened);
      resolve();
    };
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') left = true;
      else if (left) done();
    });
    const notOpened = setTimeout(() => {
      if (!left) done();
    }, 3000);
    void Promise.resolve(open()).catch(() => {});
  });
}

/**
 * Asks for everything that is still missing, one after the other. What the phone does not ask any more (refused
 * twice) and what has no box at all comes as a popup of ours: `explain` shows it and answers true for "Open settings".
 */
export async function askForAll({
  remindersOn,
  getsSos,
  explain,
  stopped,
}: {
  remindersOn: boolean;
  /** The patient sends the SOS and never gets one. */
  getsSos: boolean;
  explain: (question: Question) => Promise<boolean>;
  /** An SOS is on the screen: nothing may cover it. */
  stopped: () => boolean;
}) {
  const blocked: BoxPermission[] = [];
  for (const { name, get, request } of BOXES) {
    if (stopped()) return;
    try {
      const now = await get();
      if (now.granted) continue;
      // Refused a moment ago is not asked again before the next start.
      if (now.canAskAgain && !hasNoBox(name)) await request();
      else blocked.push(name);
    } catch (error) {
      if (__DEV__) console.log(`[permissions] ${name}:`, error);
    }
  }

  const settings = async (question: Question, open: () => unknown) => {
    if (stopped() || !(await explain(question))) return;
    await openAndWait(open);
    await usePermissionStore.getState().refresh();
  };

  if (blocked.length) await settings({ kind: 'blocked', names: blocked }, () => Linking.openSettings());

  // The rest is only about notifications: useless without them.
  await usePermissionStore.getState().refresh();
  const { permission, onTime, requestOnTime } = usePermissionStore.getState();
  if (permission !== 'granted') return;
  if (remindersOn && onTime === false) await settings({ kind: 'onTime' }, requestOnTime);
  if (!sosAlarm) return;
  const alarm = sosAlarm;
  if (sosAlarmNeeds(alarm) === 'lockScreen') await settings({ kind: 'lockScreen' }, () => alarm.openLockScreenSettings());
  // The patient gets calls too, but no SOS.
  if (getsSos && !alarm.canShowOverApps()) await settings({ kind: 'overApps' }, () => alarm.openOverAppsSettings());
}

let asked = false;

/** True only the first time after CareOS was started. Closing the app completely and opening it again starts over. */
export function firstTimeThisStart() {
  if (asked) return false;
  asked = true;
  return true;
}
