import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { Button, Notice } from '@/components/ui';
import { usePermissionStore } from '@/features/notifications/device';
import { useActiveCircle } from '@/features/circles/use-circles';
import { sosAlarm } from '@/features/sos/alarm';
import { useRemindersOn } from '@/features/notifications/reminders';

/**
 * Step by step: allow notifications, then (Android) reminders exactly on time, then the SOS alarm on the full screen.
 * Explains why, then opens the phone's own screen, and stays until it is done. For the notifications pages;
 * at each start of the app `PermissionQuestions` asks.
 */
export function TurnOnCard() {
  const { t } = useTranslation();
  const permission = usePermissionStore((s) => s.permission);
  const request = usePermissionStore((s) => s.request);

  if (permission === 'unknown') return null;
  if (permission === 'granted') return <OnTimeCard />;

  return (
    <Notice
      icon="bell"
      title={t('notif.turnOnTitle')}
      message={t(permission === 'blocked' ? 'notif.blockedMessage' : 'notif.turnOnMessage')}>
      {permission === 'blocked' ? (
        <Button title={t('notif.openSettings')} onPress={() => void Linking.openSettings()} />
      ) : (
        <Button title={t('notif.turnOn')} icon="bell" onPress={() => void request()} />
      )}
    </Notice>
  );
}

function OnTimeCard() {
  const { t } = useTranslation();
  const onTime = usePermissionStore((s) => s.onTime);
  const request = usePermissionStore((s) => s.requestOnTime);
  const remindersOn = useRemindersOn();

  if (onTime !== false || !remindersOn) return <SosAlarmCard />;

  return (
    <Notice icon="time" title={t('notif.onTimeTitle')} message={t('notif.onTimeMessage')}>
      <Button title={t('notif.openSettings')} onPress={() => void request()} />
    </Notice>
  );
}

/** Without these the SOS still rings and vibrates, but over another app it is only a small box at the top. */
function SosAlarmCard() {
  const { t } = useTranslation();
  const needs = usePermissionStore((s) => s.sosNeeds);
  const { role } = useActiveCircle();

  // The patient sends the SOS and never gets one.
  if (!needs || !role || role === 'CARE_RECEIVER') return null;

  const lock = needs === 'lockScreen';
  return (
    <Notice icon="emergency" title={t('sos.alarm.allowTitle')} message={t(lock ? 'sos.alarm.allowLockScreen' : 'sos.alarm.allowOverApps')}>
      <Button
        title={t('notif.openSettings')}
        onPress={() => (lock ? sosAlarm?.openLockScreenSettings() : sosAlarm?.openOverAppsSettings())}
      />
    </Notice>
  );
}
