import { router } from 'expo-router';
import { useState } from 'react';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import type { AppNotification, NotificationType } from '@/api/notifications.api';
import { NotificationFilters } from '@/components/notifications/NotificationFilters';
import { SoundPicker } from '@/components/notifications/SoundPicker';
import { SmsReminderCard } from '@/components/notifications/SmsReminderCard';
import { TurnOnCard } from '@/components/notifications/TurnOnCard';
import { WeeklyEmailCard } from '@/components/notifications/WeeklyEmailCard';
import { AppText, Button, Chip, EmptyState, ErrorState, Icon, type IconName, LoadingState, Screen, ShowMore, TopBar } from '@/components/ui';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget, type ColorName, cardSurface } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { rupees } from '@/features/expenses/money';
import { useActiveCircle } from '@/features/circles/use-circles';
import { notificationsSupported } from '@/features/notifications/device';
import { filterNotifications, isFiltered, type NotificationFilter } from '@/features/notifications/filters';
import { openTarget } from '@/features/notifications/open-target';
import { FEELING_ICON } from '@/features/checkin/checkin';
import { useRemindersOn } from '@/features/notifications/reminders';
import { useMarkRead, useNotificationHistory, useNotifications } from '@/features/notifications/use-notifications';
import { useShowMore } from '@/hooks/use-show-more';
import { useSettingsStore } from '@/store/settings-store';
import { dayTime } from '@/utils/date-labels';
import { formatClock } from '@/utils/time';
import { visitWhen } from '@/features/visits/visits';

const LOOK: Record<NotificationType, { icon: IconName; fg: ColorName; bg: ColorName }> = {
  TASK_ASSIGNED: { icon: 'tasks', fg: 'onPrimarySoft', bg: 'primarySoft' },
  NOTE_URGENT: { icon: 'notes', fg: 'onDangerSoft', bg: 'dangerSoft' },
  VITAL_ABNORMAL: { icon: 'health', fg: 'onWarningSoft', bg: 'warningSoft' },
  MEMBER_JOINED: { icon: 'groupAdd', fg: 'onSuccessSoft', bg: 'successSoft' },
  DOSE_MISSED: { icon: 'medicine', fg: 'onDangerSoft', bg: 'dangerSoft' },
  STOCK_LOW: { icon: 'errand', fg: 'onWarningSoft', bg: 'warningSoft' },
  VISIT_SOON: { icon: 'doctor', fg: 'onPrimarySoft', bg: 'primarySoft' },
  SOS: { icon: 'emergency', fg: 'onDangerSoft', bg: 'dangerSoft' },
  SOS_OVER: { icon: 'check', fg: 'onSuccessSoft', bg: 'successSoft' },
  VISIT_REQUEST: { icon: 'appointment', fg: 'onWarningSoft', bg: 'warningSoft' },
  VISIT_REPLY: { icon: 'doctor', fg: 'onPrimarySoft', bg: 'primarySoft' },
  WITH_PATIENT_ASK: { icon: 'groupAdd', fg: 'onWarningSoft', bg: 'warningSoft' },
  CHECK_IN: { icon: 'thumbUp', fg: 'onSuccessSoft', bg: 'successSoft' },
  CHECK_IN_MISSED: { icon: 'warning', fg: 'onDangerSoft', bg: 'dangerSoft' },
  CHECK_IN_REMINDER: { icon: 'thumbUp', fg: 'onPrimarySoft', bg: 'primarySoft' },
  WITH_PATIENT_ANSWER: { icon: 'heart', fg: 'onPrimarySoft', bg: 'primarySoft' },
  EXPENSE_ADDED: { icon: 'rupee', fg: 'onPrimarySoft', bg: 'primarySoft' },
  CALL_MISSED: { icon: 'callMissed', fg: 'onDangerSoft', bg: 'dangerSoft' },
  MEDICINE_CHANGED: { icon: 'medicine', fg: 'onWarningSoft', bg: 'warningSoft' },
};

const TABS = ['alerts', 'settings'] as const;

/** Behind the bell: what family and helpers did, newest first, with filters. Reminders, SMS and email are in the second tab. */
export default function NotificationsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const bell = useNotifications();
  const list = useNotificationHistory();
  const data = list.data ?? bell.data;
  const [tab, setTab] = useState<(typeof TABS)[number]>('alerts');
  const [filter, setFilter] = useState<NotificationFilter>({});
  const markRead = useMarkRead();
  const { circles } = useActiveCircle();
  const circleIds = (circles.data ?? []).map((c) => c.id);
  const patients = (circles.data ?? []).map((c) => ({ id: c.id, name: c.careRecipient?.fullName ?? c.name }));
  const filtered = isFiltered(filter);
  const shown = filterNotifications(data?.notifications ?? [], filter);
  const newIds = shown.filter((n) => !n.readAt).map((n) => n.id);
  const page = useShowMore(shown.length, JSON.stringify(filter));
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  const open = (n: AppNotification) => {
    if (!n.readAt) markRead.mutate([n.id]);
    openTarget({ type: n.type, circleId: n.careCircle, taskId: n.data.taskId, sosId: n.data.sosId, visitId: n.data.visitId, medicineId: n.data.medicineId, expenseId: n.data.expenseId }, circleIds);
  };

  return (
    <Screen
      header={<TopBar title={t('notif.title')} onBack={goBack} />}
      refreshControl={
        <PullRefresh refreshing={list.isRefetching} onRefresh={() => void list.refetch()} colors={[colors.primary]} />
      }>
      <View style={styles.segment} accessibilityRole="tablist">
        {TABS.map((key) => {
          const selected = key === tab;
          return (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              style={[styles.segmentItem, selected && styles.segmentOn]}>
              <Icon name={key === 'alerts' ? 'bell' : 'settings'} size={22} color={selected ? 'onPrimary' : 'textSecondary'} />
              <AppText variant="label" color={selected ? 'onPrimary' : 'textSecondary'}>
                {t(`notif.tabs.${key}`)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      {notificationsSupported ? <TurnOnCard /> : null}

      {tab === 'settings' ? (
        <>
          {notificationsSupported ? <ReminderSwitch /> : null}
          <SmsReminderCard />
          <WeeklyEmailCard />
        </>
      ) : data ? (
        <>
          {data.notifications.length ? (
            <NotificationFilters list={data.notifications} patients={patients} filter={filter} onChange={setFilter} />
          ) : null}
          {(filtered ? newIds.length : data.unreadCount) > 0 ? (
            <Button
              title={t(filtered ? 'notif.filters.markRead' : 'notif.markAllRead')}
              icon="doneAll"
              variant="secondary"
              onPress={() => markRead.mutate(filtered ? newIds : undefined)}
            />
          ) : null}
          {shown.length ? (
            <>
              <View style={styles.list}>
                {shown.slice(0, page.count).map((n) => (
                  <Row key={n.id} item={n} onPress={() => open(n)} />
                ))}
              </View>
              <ShowMore remaining={page.remaining} onPress={page.more} />
            </>
          ) : filtered ? (
            <>
              <EmptyState icon="search" title={t('notif.filters.emptyTitle')} message={t('notif.filters.emptyMessage')} />
              <Button title={t('notif.filters.clear')} variant="secondary" onPress={() => setFilter({})} />
            </>
          ) : (
            <EmptyState icon="bell" title={t('notif.emptyTitle')} message={t('notif.emptyMessage')} />
          )}
        </>
      ) : list.isPending ? (
        <LoadingState />
      ) : (
        <ErrorState message={t(getErrorMessageKey(list.error))} onRetry={() => list.refetch()} retrying={list.isFetching} />
      )}
    </Screen>
  );
}

/** Medicine reminders on this phone: on / off. */
function ReminderSwitch() {
  const styles = useStyles();
  const { t } = useTranslation();
  const on = useRemindersOn();
  const setSetting = useSettingsStore((s) => s.setMedicineReminders);

  return (
    <Appear style={styles.card}>
      <View style={styles.cardHead}>
        <Icon name="medicine" size={24} color="primary" />
        <AppText variant="label" style={styles.flex}>
          {t('notif.reminders')}
        </AppText>
      </View>
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={t('notif.reminders')}>
        <Chip label={t('more.on')} selected={on} onPress={() => setSetting(true)} />
        <Chip label={t('more.off')} selected={!on} onPress={() => setSetting(false)} />
      </View>
      <AppText variant="small" color="textSecondary">
        {t('notif.remindersHelp')}
      </AppText>
      {on ? <SoundPicker /> : null}
      <Button title={`${t('routine.title')}: ${t('routine.reminders')}`} icon="meals" variant="secondary" onPress={() => router.push('/routine-plan')} />
    </Appear>
  );
}

/** "Tomorrow, 10:30 AM" */
function visitDay(t: TFunction, data: AppNotification['data']) {
  return data.date ? visitWhen(t, { date: data.date, time: data.time ?? null }) : formatClock(data.time);
}

function describe(t: TFunction, { type, data }: AppNotification) {
  const names = { actor: data.actorName ?? '', patient: data.patientName ?? '' };
  switch (type) {
    case 'TASK_ASSIGNED':
      return { title: t('notif.task', names), detail: data.taskTitle };
    case 'NOTE_URGENT':
      return { title: t('notif.note', names), detail: t('notif.tapToRead') };
    case 'VITAL_ABNORMAL':
      return {
        title: t('notif.vital', names),
        detail: data.vitalType ? t(`vitals.${data.vitalType}`) : null,
      };
    case 'MEMBER_JOINED':
      return { title: t('notif.joined', names), detail: data.role ? t(`roles.${data.role}`) : null };
    case 'SOS':
      return { title: t('notif.sos', names), detail: data.patientName };
    case 'SOS_OVER':
      return { title: t('notif.sosOver', names), detail: data.patientName };
    case 'VISIT_SOON':
      return {
        title: t(`notif.visit${data.when ?? 'TODAY'}`, names),
        detail: [formatClock(data.time), data.actorName].filter(Boolean).join(' • '),
      };
    case 'VISIT_REQUEST':
      return {
        title: t(data.answer === 'CANCELLED' ? 'notif.visitRequestCancelled' : 'notif.visitRequest', names),
        detail: visitDay(t, data),
      };
    case 'VISIT_REPLY':
      return { title: t(`notif.visitReply.${data.answer ?? 'ACCEPTED'}`, names), detail: visitDay(t, data) };
    case 'MEDICINE_CHANGED':
      return { title: t(`notif.medicineChange.${data.change ?? 'CHANGED'}`, names), detail: data.medicines };
    case 'CALL_MISSED':
      return { title: t(data.everyone ? 'calls.notifEveryone' : 'calls.notif', { name: names.actor, patient: names.patient }), detail: t(data.video ? 'calls.video' : 'calls.voice') };
    case 'CHECK_IN':
      return { title: t(`checkin.said.${data.feeling ?? 'OK'}`, { name: names.patient }), detail: null };
    case 'CHECK_IN_MISSED':
      return { title: t('checkin.late', { name: names.patient, time: formatClock(data.time) ?? '' }), detail: t('checkin.pleaseCall') };
    case 'CHECK_IN_REMINDER':
      return { title: t('checkin.ask'), detail: t('checkin.help') };
    case 'WITH_PATIENT_ASK':
      return { title: t('with.notifAsk', { name: names.actor, patient: names.patient }), detail: t('with.notifTap') };
    case 'WITH_PATIENT_ANSWER':
      return { title: t(`with.notifAnswer.${data.mode ?? 'OFF'}`), detail: data.patientName };
    case 'EXPENSE_ADDED': {
      const money = { ...names, amount: rupees(data.amount ?? 0) };
      if (data.receiverName) return { title: t('notif.payment', money), detail: `${data.payerName ?? ''} → ${data.receiverName}` };
      return {
        title: t('notif.expense', money),
        detail: [t(`expenses.categories.${data.category ?? 'OTHER'}`), t('expenses.paidByName', { name: data.payerName ?? '' })].join(' • '),
      };
    }
    case 'STOCK_LOW':
      return { title: t('notif.stock', names), detail: data.medicines };
    case 'DOSE_MISSED':
      return { title: t('notif.missed', { ...names, time: formatClock(data.time) ?? '' }), detail: data.medicines };
  }
}

function Row({ item, onPress }: { item: AppNotification; onPress: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const look = item.data.feeling && item.data.feeling !== 'OK' ? { icon: FEELING_ICON[item.data.feeling], fg: 'onWarningSoft' as const, bg: 'warningSoft' as const } : LOOK[item.type];
  const { title, detail } = describe(t, item);
  const unread = !item.readAt;
  const when = dayTime(t, item.createdAt);

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[unread ? t('notif.new') : null, title, detail, when].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.row, unread && styles.unread, pressed && styles.pressed]}>
      <View style={[styles.iconBox, { backgroundColor: colors[look.bg] }]}>
        <Icon name={look.icon} size={26} color={look.fg} />
      </View>
      <View style={styles.flex}>
        <AppText variant={unread ? 'label' : 'body'}>{title}</AppText>
        {detail ? <AppText>{detail}</AppText> : null}
        <AppText variant="small" color="textSecondary">
          {when}
        </AppText>
      </View>
      {unread ? <View style={styles.dot} /> : null}
      <Icon name="chevronRight" size={22} color="textSecondary" />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  segment: {
    flexDirection: 'row',
    gap: Spacing.xs,
    padding: Spacing.xs,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radius.md,
  },
  segmentItem: {
    flex: 1,
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    borderRadius: Radius.sm,
  },
  segmentOn: {
    backgroundColor: colors.primary,
  },
  card: {
    ...cardSurface(colors),
    gap: Spacing.sm,
    padding: Spacing.md,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  list: {
    gap: Spacing.sm,
  },
  row: {
    ...cardSurface(colors),
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
  },
  unread: {
    borderColor: colors.primary,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: Radius.pill,
    backgroundColor: colors.danger,
  },
}));
