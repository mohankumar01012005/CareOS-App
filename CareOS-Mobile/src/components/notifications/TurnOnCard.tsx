import { useTranslation } from 'react-i18next';
import { Linking } from 'react-native';

import { Button, Notice } from '@/components/ui';
import { usePermissionStore } from '@/features/notifications/device';
import { useRemindersOn } from '@/features/notifications/reminders';
import { useSettingsStore } from '@/store/settings-store';

/**
 * Two steps: allow notifications, then (Android) allow reminders to ring exactly on time.
 * Explains why, then opens the phone's own screen. On Home each step can be put away with "Not now";
 * on the notifications screen (`always`) it stays until it is done.
 */
export function TurnOnCard({ always = false }: { always?: boolean }) {
  const { t } = useTranslation();
  const permission = usePermissionStore((s) => s.permission);
  const request = usePermissionStore((s) => s.request);
  const hidden = useSettingsStore((s) => s.hideTurnOnCard);
  const hide = useSettingsStore((s) => s.setHideTurnOnCard);

  if (permission === 'unknown') return null;
  if (permission === 'granted') return <OnTimeCard always={always} />;
  if (!always && (hidden || permission === 'blocked')) return null;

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
      {always ? null : <Button title={t('notif.notNow')} variant="secondary" onPress={hide} />}
    </Notice>
  );
}

function OnTimeCard({ always }: { always: boolean }) {
  const { t } = useTranslation();
  const onTime = usePermissionStore((s) => s.onTime);
  const request = usePermissionStore((s) => s.requestOnTime);
  const remindersOn = useRemindersOn();
  const hidden = useSettingsStore((s) => s.hideOnTimeCard);
  const hide = useSettingsStore((s) => s.setHideOnTimeCard);

  if (onTime !== false || !remindersOn || (hidden && !always)) return null;

  return (
    <Notice icon="time" title={t('notif.onTimeTitle')} message={t('notif.onTimeMessage')}>
      <Button title={t('notif.openSettings')} onPress={() => void request()} />
      {always ? null : <Button title={t('notif.notNow')} variant="secondary" onPress={hide} />}
    </Notice>
  );
}
