import { useQueries, useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { usePathname } from 'expo-router';
import { useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AppState } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { getRoutineDay } from '@/api/routine.api';
import { getTodaySchedule, listMedications } from '@/api/today.api';
import { useCircles } from '@/features/circles/use-circles';
import { withDoses } from '@/features/outbox/overlay';
import { useMyEntries } from '@/features/outbox/store';
import { planRoutine, withRoutine } from '@/features/routine/routine';
import { canMark } from '@/features/routine/with-patient';
import { routineKeys } from '@/features/routine/use-routine';
import { todayKeys } from '@/features/today/use-today';
import { useLocalDay } from '@/hooks/use-local-day';
import { useSessionStore } from '@/store/session-store';
import { useSettingsStore } from '@/store/settings-store';

import { ADD_NOTE, GIVEN } from './actions';
import { clearAllNotifications, notificationsSupported, registerForPush, setupChannels, setupQuickActions, usePermissionStore } from './device';
import { openTarget, type NotificationTarget } from './open-target';
import { canStillMark, markGiven, markRoutine, type ReminderData, type RoutineReminderData } from './quick-actions';
import { MAX_ROUTINE, planReminders, remindsByDefault, syncReminders, syncRoutineReminders, useRoutineRemindersOn } from './reminders';
import { notificationKeys, useMarkRead } from './use-notifications';

/** Runs once for the whole app, shows nothing: channels, push registration, reminders and taps. */
export function NotificationsManager() {
  return notificationsSupported ? <Manager /> : null;
}

function Manager() {
  const { t, i18n } = useTranslation();
  const status = useSessionStore((s) => s.status);
  const userId = useSessionStore((s) => s.user?.id);
  const language = useSettingsStore((s) => s.language) ?? 'en';
  const permission = usePermissionStore((s) => s.permission);
  const refreshPermission = usePermissionStore((s) => s.refresh);
  const signedIn = status === 'signedIn';

  useEffect(() => {
    // Without our channels Android uses a default one, so a failure here must not stop anything else.
    setupChannels(t).catch((error) => {
      if (__DEV__) console.log('[notifications] channels not created:', error);
    });
    setupQuickActions(t).catch((error) => {
      if (__DEV__) console.log('[notifications] buttons not created:', error);
    });
  }, [t, i18n.language]);

  // The permission can be changed in the phone's settings while the app is in the background.
  useEffect(() => {
    void refreshPermission();
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void refreshPermission();
    });
    return () => sub.remove();
  }, [refreshPermission]);

  useEffect(() => {
    if (signedIn && userId && permission === 'granted') void registerForPush(language);
  }, [signedIn, userId, permission, language]);

  // Logged out (by the user or because the login ended): no more reminders on this phone.
  useEffect(() => {
    if (status === 'signedOut') void Promise.all([syncReminders([], t), syncRoutineReminders([], t)]).then(clearAllNotifications);
  }, [status, t]);

  useMedicineReminders(signedIn && permission === 'granted');
  useGentleReminders(signedIn && permission === 'granted');
  useIncoming(signedIn);
  return null;
}

/** Keep the phone's reminders in step with the medicines of every patient. */
function useMedicineReminders(active: boolean) {
  const { t, i18n } = useTranslation();
  const setting = useSettingsStore((s) => s.medicineReminders);
  const sound = useSettingsStore((s) => s.reminderSound);
  const onTime = usePermissionStore((s) => s.onTime);
  const circles = useCircles();
  const today = useLocalDay();
  const entries = useMyEntries();

  const mine = (circles.data ?? []).filter((c) => active && (setting ?? remindsByDefault(c.role)));
  const medications = useQueries({
    queries: mine.map((c) => ({ queryKey: todayKeys.medications(c.id), queryFn: () => listMedications(c.id) })),
  });
  const schedules = useQueries({
    queries: mine.map((c) => ({ queryKey: todayKeys.schedule(c.id, today), queryFn: () => getTodaySchedule(c.id, today) })),
  });

  // Wait until every patient's medicines are known, so a slow load never removes good reminders.
  const ready = active && circles.isSuccess && medications.every((q) => q.data) && schedules.every((q) => q.data);
  const sources = ready
    ? mine.map((c, i) => ({
        circleId: c.id,
        patientName: c.careRecipient?.fullName ?? c.name,
        medications: medications[i].data ?? [],
        role: c.role,
        // A dose marked without internet must not ring either.
        today: schedules[i].data && withDoses(schedules[i].data, entries.filter((e) => e.circleId === c.id), null),
      }))
    : null;
  // Compare by content: the query hooks return new arrays on every render.
  const signature = sources ? JSON.stringify(sources) : null;

  useEffect(() => {
    if (signature && onTime !== null) void syncReminders(planReminders(JSON.parse(signature)), t, onTime, sound);
  }, [signature, today, t, i18n.language, onTime, sound]);
}

/** Meals, water, sleep… as the family planned them, only for who is with the patient. Off for this phone = all taken away. */
function useGentleReminders(active: boolean) {
  const { t, i18n } = useTranslation();
  const on = useRoutineRemindersOn();
  const circles = useCircles();
  const today = useLocalDay();
  const entries = useMyEntries();
  const mine = (circles.data ?? []).filter((c) => active && on && canMark(c));
  const days = useQueries({
    queries: mine.map((c) => ({ queryKey: routineKeys.day(c.id, today), queryFn: () => getRoutineDay(c.id, today) })),
  });
  const ready = active && circles.isSuccess && days.every((q) => q.data);
  const signature = ready
    ? JSON.stringify(
        mine.map((c, i) => ({
          circleId: c.id,
          patientName: c.careRecipient?.fullName ?? c.name,
          until: c.withPatient?.until ?? null,
          day: days[i].data && withRoutine(days[i].data, entries.filter((e) => e.circleId === c.id), null),
        })),
      )
    : null;

  useEffect(() => {
    if (signature) void syncRoutineReminders(planRoutine(JSON.parse(signature), new Date(), MAX_ROUTINE), t);
  }, [signature, today, t, i18n.language]);
}

/** A notification arrived while the app is open, or the user tapped one. */
function useIncoming(signedIn: boolean) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const circles = useCircles();
  const circleIds = useMemo(() => circles.data?.map((c) => c.id), [circles.data]);
  const { mutate: markRead } = useMarkRead();
  const pathname = usePathname();
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener((n) => {
      const { circleId, id, type } = n.request.content.data as NotificationTarget & { id?: string };
      if (type === 'CHAT_MESSAGE') return void queryClient.invalidateQueries({ queryKey: ['chat', circleId] });
      if (!id) return; // a reminder from this phone, not news from the family
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
      if (circleId) void queryClient.invalidateQueries({ predicate: (q) => q.queryKey.includes(circleId) });
    });
    return () => sub.remove();
  }, [queryClient]);

  // When a tap starts the app, wait for the login, the patients and the start screen's own redirect.
  const ready = signedIn && !!circleIds && pathname !== '/';
  useEffect(() => {
    if (!ready || !circleIds || !response) return;
    const { identifier } = response.notification.request;
    const key = `${identifier}|${response.notification.date}|${response.actionIdentifier}`;
    if (handled.current === key) return;
    handled.current = key;

    const data = response.notification.request.content.data as NotificationTarget & { id?: string };
    if (data.id) markRead([data.id]);
    if (data.circleId) {
      const { circleId } = data;
      void queryClient.invalidateQueries({ predicate: (q) => q.queryKey.includes(circleId) });
    }
    Notifications.clearLastNotificationResponse();

    // The buttons under a medicine reminder. Unlike a tap on the text, they do not remove it.
    const action = response.actionIdentifier;
    if (action === GIVEN || action === ADD_NOTE) void Notifications.dismissNotificationAsync(identifier);
    if (action === ADD_NOTE) {
      openTarget({ ...data, type: 'MEDICINE_NOTE' }, circleIds);
      return;
    }
    openTarget(data, circleIds);
    if (action !== GIVEN) return;
    const reminder = data as unknown as ReminderData | RoutineReminderData;
    if (!canStillMark(reminder.at)) {
      Alert.alert(t('notif.tooOldTitle'), t('notif.tooOld'));
      return;
    }
    void (reminder.type === 'ROUTINE' ? markRoutine(reminder) : markGiven(reminder)).then((error) => {
      if (error) Alert.alert(t('notif.notSavedTitle'), t(getErrorMessageKey(error)));
    });
  }, [ready, circleIds, response, markRead, queryClient, t]);
}
