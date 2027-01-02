import { usePathname } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { openedInHurry } from '@/components/brand/LogoIntro';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import type { IconName } from '@/components/ui/Icon';
import { useActiveCircle } from '@/features/circles/use-circles';
import { notificationsSupported } from '@/features/notifications/device';
import { useRemindersOn } from '@/features/notifications/reminders';
import { askForAll, firstTimeThisStart, type Question } from '@/features/permissions/ask';
import { useSessionStore } from '@/store/session-store';

/** Home has to come in first, so that the person sees who is asking. */
const WAIT_MS = 900;

const ICONS: Record<Question['kind'], IconName> = { blocked: 'settings', onTime: 'time', lockScreen: 'call', overApps: 'emergency' };

/**
 * Every time CareOS is started: after the logo, on Home, the phone asks for each permission that is still missing.
 * `ready`: the logo animation is over.
 */
export function PermissionQuestions({ ready }: { ready: boolean }) {
  const { t } = useTranslation();
  const pathname = usePathname();
  const signedIn = useSessionStore((s) => s.status === 'signedIn');
  const { role } = useActiveCircle();
  const remindersOn = useRemindersOn();
  const [question, setQuestion] = useState<Question | null>(null);
  const [visible, setVisible] = useState(false);
  const answer = useRef<((yes: boolean) => void) | null>(null);

  // Nothing may cover an SOS or a call.
  const onSos = pathname.startsWith('/sos') || pathname === '/call';
  const sosShown = useRef(onSos);
  const reply = useCallback((yes: boolean) => {
    setVisible(false);
    answer.current?.(yes);
    answer.current = null;
  }, []);

  useEffect(() => {
    sosShown.current = onSos;
    if (onSos) answer.current?.(false);
  }, [onSos]);

  // Without a patient there is nothing to remind of or to take photos for yet.
  const start = notificationsSupported && ready && signedIn && !!role && (pathname === '/home' || pathname === '/simple');
  const getsSos = role !== 'CARE_RECEIVER';
  useEffect(() => {
    if (!start) return;
    const timer = setTimeout(() => {
      if (openedInHurry() || !firstTimeThisStart()) return;
      const explain = (next: Question) =>
        new Promise<boolean>((resolve) => {
          answer.current = resolve;
          setQuestion(next);
          setVisible(true);
        });
      void askForAll({ remindersOn, getsSos, explain, stopped: () => sosShown.current });
    }, WAIT_MS);
    return () => clearTimeout(timer);
  }, [start, remindersOn, getsSos]);

  if (!question) return null;
  const names = question.kind === 'blocked' ? question.names.map((name) => t(`permissions.${name}`)).join(', ') : '';
  const text = {
    blocked: [t('permissions.title'), t('permissions.message', { names })],
    onTime: [t('notif.onTimeTitle'), t('notif.onTimeMessage')],
    lockScreen: [t(getsSos ? 'sos.alarm.allowTitle' : 'calls.allowTitle'), t(getsSos ? 'sos.alarm.allowLockScreen' : 'calls.allowLockScreen')],
    overApps: [t('sos.alarm.allowTitle'), t('sos.alarm.allowOverApps')],
  }[question.kind];
  return (
    <ConfirmDialog
      visible={visible && !onSos}
      friendly
      icon={ICONS[question.kind]}
      title={text[0]}
      message={text[1]}
      confirmLabel={t('notif.openSettings')}
      cancelLabel={t('notif.notNow')}
      onConfirm={() => reply(true)}
      onCancel={() => reply(false)}
    />
  );
}
