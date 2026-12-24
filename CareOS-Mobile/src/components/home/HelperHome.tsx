import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, ScrollView, View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import type { CareTask, PersonRef } from '@/api/today.api';
import {
  AlertBanner,
  formKey,
  HandoverCard,
  isDueNow,
  PatientSummary,
  pendingTasks,
  QuickActions,
  type QuickAction,
} from '@/components/home/TodayCards';
import { AppTopBar } from '@/components/navigation/AppTopBar';
import { MedicineThumb } from '@/components/medicines/MedicinePhoto';
import { SosBanner, SosButton } from '@/components/sos/SosParts';
import { TurnOnCard } from '@/components/notifications/TurnOnCard';
import { AppText, Button, Icon, Pill, Toast } from '@/components/ui';
import { useTabBarSpace } from '@/components/navigation/TabBar';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { SafeArea } from '@/components/ui/SafeArea';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { VisitReminder } from '@/components/visits/VisitCard';
import { MaxContentWidth, Radius, Spacing, cardSurface } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useCircleMembers } from '@/features/circles/use-members';
import { TASK_ICONS } from '@/features/tasks/labels';
import { useSetTaskStatus } from '@/features/tasks/use-tasks';
import { pendingDoses, useGiveDose, useToday, type DueDose } from '@/features/today/use-today';
import { useSessionStore } from '@/store/session-store';
import { clockToMinutes, formatClock, nowMinutes } from '@/utils/time';

/** How many medicines / tasks Home lists before "See all". */
const MAX_ROWS = 4;
const ALERT_FRESH_MS = 24 * 60 * 60 * 1000;

const personId = (p: PersonRef) => p?._id ?? p?.id ?? null;

/** A dose is "due now" from an hour before its time; doses without a time are always due. */
function doseDueNow(dose: DueDose) {
  const at = clockToMinutes(dose.scheduledTime);
  return at === undefined || at === null || at <= nowMinutes() + 60;
}

/**
 * Home for a paid helper / attendant (plan §4 "My duty today"): only what they do on a shift —
 * medicines to give, the work given to them, write a note, record BP / sugar, call the family.
 */
export function HelperHome() {
  const colors = useColors();
  const styles = useStyles();
  const bar = useTabBarSpace();
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const me = useSessionStore((s) => s.user);
  const circleId = circle?.id ?? '';
  const today = useToday(circleId);
  const give = useGiveDose(circleId);
  const setStatus = useSetTaskStatus(circleId);
  const members = useCircleMembers(circleId);
  const [toast, setToast] = useState<string | null>(null);
  const closeToast = useCallback(() => setToast(null), []);

  // Re-render every minute so "Give now" / "At 8:00 PM" stays correct.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(timer);
  }, []);

  if (!circle) return null;

  const doses = pendingDoses(today.schedule.data);
  const totalDoses = today.schedule.data?.summary.totalScheduledCount ?? 0;
  // My work: given to me, or to "Anyone".
  const myTasks = pendingTasks(today.tasks.data).filter((task: CareTask) => {
    const who = personId(task.assignedTo ?? null);
    return !who || who === me?.id;
  })
    // Due now first (keeps time order inside each group).
    .sort((a, b) => Number(isDueNow(b)) - Number(isDueNow(a)));
  const alert = today.alert.data;
  const showAlert = !!alert && now - new Date(alert.recordedAt).getTime() < ALERT_FRESH_MS;

  // Main / second caretakers with a phone number, to call when something is wrong.
  const family = (members.data?.members ?? [])
    .filter((m) => (m.role === 'MAIN_CARETAKER' || m.role === 'SUB_CARETAKER') && m.user?.phone && m.user.id !== me?.id)
    .sort((a) => (a.role === 'MAIN_CARETAKER' ? -1 : 1))
    .slice(0, 2);

  const actions: QuickAction[] = [
    can.addNote && { key: 'note', icon: 'editNote', label: t('today.quick.addNote'), tone: 'accent', onPress: () => router.push('/note/add') },
    can.recordVitals && { key: 'vitals', icon: 'health', label: t('today.quick.vitals'), tone: 'primary', onPress: () => router.push('/health/record') },
    ...family.map((m) => ({
      key: `call-${m.user!.id}`,
      icon: 'call' as const,
      label: t('helper.call', { name: m.user!.name?.split(' ')[0] ?? '' }),
      tone: 'primary' as const,
      onPress: () => void Linking.openURL(`tel:${m.user!.phone}`),
    })),
  ].filter(Boolean) as QuickAction[];

  return (
    <SafeArea style={styles.safe} edges={['top', 'left', 'right']}>
      <AppTopBar />

      <ScrollView
        contentContainerStyle={[styles.scroll, { paddingBottom: bar + Spacing.xl }]}
        refreshControl={
          <PullRefresh
            refreshing={today.isRefetching}
            onRefresh={() => void today.refetchAll()}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }>
        <View style={styles.content}>
          <View>
            <AppText variant="title">{t('helper.title')}</AppText>
            <AppText color="textSecondary">{t('home.greeting', { name: me?.name?.split(' ')[0] ?? '' })}</AppText>
          </View>

          <PatientSummary circle={circle} />

          <SosBanner circleId={circleId} />
          <TurnOnCard />

          {showAlert && alert ? <AlertBanner alert={alert} onPress={() => router.push('/health/alerts')} /> : null}

          <SosButton />

          <VisitReminder circleId={circleId} />

          {/* Medicines to give */}
          <Appear style={styles.card}>
            <SectionHeader
              icon="medicine"
              title={t('helper.medsTitle')}
              subtitle={doses.length ? t('helper.medsLeft', { count: doses.length }) : undefined}
              onSeeAll={() => router.navigate('/medicines')}
            />
            {today.schedule.isPending && !today.schedule.data ? (
              <AppText color="textSecondary">{t('common.loading')}</AppText>
            ) : today.schedule.isError && !today.schedule.data ? (
              <AppText color="textSecondary">{t('today.loadError')}</AppText>
            ) : totalDoses === 0 ? (
              <AppText color="textSecondary">{t('today.meds.none')}</AppText>
            ) : doses.length === 0 ? (
              <AllDone text={t('today.meds.allGiven')} />
            ) : (
              doses.slice(0, MAX_ROWS).map((dose, i) => {
                const due = doseDueNow(dose);
                const time = formatClock(dose.scheduledTime) ?? t(`slots.${dose.slot}`);
                const busy = give.isPending && give.variables?.medicationId === dose.medicationId && give.variables.slot === dose.slot;
                return (
                  <View key={`${dose.medicationId}_${dose.slot}`} style={[styles.row, i > 0 && styles.divider]}>
                    <View style={styles.rowTop}>
                      <MedicineThumb name={dose.name} photo={dose.photo} size={56} zoom />
                      <View style={styles.flex}>
                        <AppText variant="label">{[dose.name, dose.dosage].filter(Boolean).join(' ')}</AppText>
                        <AppText variant="small" color="textSecondary">
                          {[
                            t(`forms.${formKey(dose.form)}`, { count: dose.doseQuantity ?? 1 }),
                            dose.foodTiming && dose.foodTiming !== 'no_restriction' ? t(`food.${dose.foodTiming}`) : null,
                          ]
                            .filter(Boolean)
                            .join(' • ')}
                        </AppText>
                      </View>
                      <Pill
                        tone={due ? 'warning' : 'muted'}
                        icon="time"
                        iconSize={14}
                        label={due ? t('helper.giveNow') : t('helper.at', { time })}
                      />
                    </View>
                    {can.recordDose ? (
                      <Button
                        title={t('today.meds.give')}
                        variant={due ? 'primary' : 'secondary'}
                        loading={busy}
                        disabled={give.isPending && !busy}
                        onPress={() =>
                          give.mutate(dose, {
                            onSuccess: ({ queued }) => setToast(t(queued ? 'outbox.doseSaved' : 'today.meds.givenToast', { name: dose.name })),
                            onError: (error) => setToast(t(getErrorMessageKey(error))),
                          })
                        }
                      />
                    ) : null}
                  </View>
                );
              })
            )}
          </Appear>

          {/* My work today */}
          <Appear style={styles.card}>
            <SectionHeader
              icon="tasks"
              title={t('helper.tasksTitle')}
              subtitle={myTasks.length ? t('helper.tasksLeft', { count: myTasks.length }) : undefined}
              onSeeAll={() => router.navigate('/tasks')}
            />
            {today.tasks.isPending && !today.tasks.data ? (
              <AppText color="textSecondary">{t('common.loading')}</AppText>
            ) : today.tasks.isError && !today.tasks.data ? (
              <AppText color="textSecondary">{t('today.loadError')}</AppText>
            ) : myTasks.length === 0 ? (
              (today.tasks.data?.summary.completedCount ?? 0) > 0 ? (
                <AllDone text={t('today.tasks.allDone')} />
              ) : (
                <AppText color="textSecondary">{t('helper.tasksNone')}</AppText>
              )
            ) : (
              myTasks.slice(0, MAX_ROWS).map((task, i) => {
                const due = isDueNow(task);
                const when = formatClock(task.exactTime) ?? t(`slots.${task.timeSlot ?? 'anytime'}`);
                const busy = setStatus.isPending && setStatus.variables?.id === task.id;
                return (
                  <View key={task.id} style={[styles.row, i > 0 && styles.divider]}>
                    <Pressable
                      onPress={() => router.push({ pathname: '/task/[id]', params: { id: task.id } })}
                      accessibilityRole="button"
                      accessibilityLabel={task.title}
                      style={styles.rowTop}>
                      <Icon name={TASK_ICONS[task.category] ?? 'tasks'} size={22} color="primary" />
                      <View style={styles.flex}>
                        <AppText variant="label">{task.title}</AppText>
                        <AppText variant="small" color="textSecondary">
                          {when}
                        </AppText>
                      </View>
                      <Pill
                        tone={due ? 'warning' : 'muted'}
                        icon="time"
                        iconSize={14}
                        label={due ? t('today.tasks.due') : t('today.tasks.later')}
                      />
                    </Pressable>
                    {can.completeTask ? (
                      <Button
                        title={t('tasks.markDone')}
                        icon="check"
                        variant={due ? 'primary' : 'secondary'}
                        loading={busy}
                        disabled={setStatus.isPending && !busy}
                        onPress={() =>
                          setStatus.mutate(
                            { id: task.id, title: task.title, status: 'COMPLETED' },
                            {
                              onSuccess: () => setToast(t('helper.taskDone', { title: task.title })),
                              onError: (error) => setToast(t(getErrorMessageKey(error))),
                            },
                          )
                        }
                      />
                    ) : null}
                  </View>
                );
              })
            )}
          </Appear>

          <QuickActions title={t('today.quick.title')} actions={actions} />

          {today.handover.data ? (
            <HandoverCard note={today.handover.data} onPress={() => router.navigate('/notes')} />
          ) : null}
        </View>
      </ScrollView>

      <Toast visible={!!toast} message={toast ?? ''} okLabel={t('common.ok')} onClose={closeToast} bottom={bar + Spacing.md} />
    </SafeArea>
  );
}

function SectionHeader({
  icon,
  title,
  subtitle,
  onSeeAll,
}: {
  icon: 'medicine' | 'tasks';
  title: string;
  subtitle?: string;
  onSeeAll: () => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View style={styles.header}>
      <Icon name={icon} size={24} color="primary" />
      <View style={styles.flex}>
        <AppText variant="titleMd">{title}</AppText>
        {subtitle ? (
          <AppText variant="small" color="textSecondary">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <Pressable onPress={onSeeAll} accessibilityRole="link" style={styles.seeAll} hitSlop={8}>
        <AppText variant="labelMd" color="primary">
          {t('today.seeAll')}
        </AppText>
      </Pressable>
    </View>
  );
}

function AllDone({ text }: { text: string }) {
  const styles = useStyles();
  return (
    <View style={styles.allDone}>
      <Icon name="check" size={22} color="success" />
      <AppText variant="label" color="onSuccessSoft" style={styles.flex}>
        {text}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: { flex: 1, backgroundColor: colors.background },
  scroll: { flexGrow: 1 },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.lg,
  },
  card: {
    ...cardSurface(colors),
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  seeAll: { minHeight: 48, justifyContent: 'center', paddingHorizontal: Spacing.xs },
  flex: { flex: 1, flexShrink: 1 },
  row: { gap: Spacing.sm },
  divider: { borderTopWidth: 1, borderTopColor: colors.border, paddingTop: Spacing.md },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  allDone: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: colors.successSoft,
    borderRadius: Radius.sm,
    padding: Spacing.md,
  },
}));
