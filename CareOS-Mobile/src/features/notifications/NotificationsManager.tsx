import { useQueries, useQueryClient } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';
import { usePathname } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';

import { getTodaySchedule, listMedications } from '@/api/today.api';
import { useCircles } from '@/features/circles/use-circles';
import { withDoses } from '@/features/outbox/overlay';
import { useMyEntries } from '@/features/outbox/store';
import { todayKeys } from '@/features/today/use-today';
import { useSessionStore } from '@/store/session-store';
import { useSettingsStore } from '@/store/settings-store';
import { localDateString } from '@/utils/time';

import { clearAllNotifications, notificationsSupported, registerForPush, setupChannels, usePermissionStore } from './device';
import { openTarget, type NotificationTarget } from './open-target';
import { planReminders, remindsByDefault, syncReminders } from './reminders';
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
    if (status === 'signedOut') void syncReminders([], t).then(clearAllNotifications);
  }, [status, t]);

  useMedicineReminders(signedIn && permission === 'granted');
  useIncoming(signedIn);
  return null;
}

/** Keep the phone's reminders in step with the medicines of every patient. */
function useMedicineReminders(active: boolean) {
  const { t, i18n } = useTranslation();
  const setting = useSettingsStore((s) => s.medicineReminders);
  const onTime = usePermissionStore((s) => s.onTime);
  const circles = useCircles();
  const today = useToday();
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
        // A dose marked without internet must not ring either.
        today: schedules[i].data && withDoses(schedules[i].data, entries.filter((e) => e.circleId === c.id), null),
      }))
    : null;
  // Compare by content: the query hooks return new arrays on every render.
  const signature = sources ? JSON.stringify(sources) : null;

  useEffect(() => {
    if (signature && onTime !== null) void syncReminders(planReminders(JSON.parse(signature)), t, onTime);
  }, [signature, today, t, i18n.language, onTime]);
}

/** Today's date, updated when the app is opened again on another day. */
function useToday() {
  const [today, setToday] = useState(() => localDateString());
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') setToday(localDateString());
    });
    return () => sub.remove();
  }, []);
  return today;
}

/** A notification arrived while the app is open, or the user tapped one. */
function useIncoming(signedIn: boolean) {
  const queryClient = useQueryClient();
  const circles = useCircles();
  const circleIds = useMemo(() => circles.data?.map((c) => c.id), [circles.data]);
  const { mutate: markRead } = useMarkRead();
  const pathname = usePathname();
  const response = Notifications.useLastNotificationResponse();
  const handled = useRef<string | null>(null);

  useEffect(() => {
    const sub = Notifications.addNotificationReceivedListener((n) => {
      const { circleId, id } = n.request.content.data as NotificationTarget & { id?: string };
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
    const key = `${response.notification.request.identifier}|${response.notification.date}`;
    if (handled.current === key) return;
    handled.current = key;

    const data = response.notification.request.content.data as NotificationTarget & { id?: string };
    if (data.id) markRead([data.id]);
    if (data.circleId) {
      const { circleId } = data;
      void queryClient.invalidateQueries({ predicate: (q) => q.queryKey.includes(circleId) });
    }
    openTarget(data, circleIds);
    Notifications.clearLastNotificationResponse();
  }, [ready, circleIds, response, markRead, queryClient]);
}
