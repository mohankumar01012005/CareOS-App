import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import type { CareTask, PersonRef } from '@/api/today.api';
import { formKey, isDueNow, pendingTasks } from '@/components/home/TodayCards';
import { MedicineThumb } from '@/components/medicines/MedicinePhoto';
import { AppText, Button, Icon, Pill } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, cardSurface } from '@/constants/theme';
import { TASK_ICONS } from '@/features/tasks/labels';
import { useSetTaskStatus } from '@/features/tasks/use-tasks';
import { pendingDoses, useGiveDose, type DueDose, type useToday } from '@/features/today/use-today';
import { makeStyles } from '@/hooks/use-theme';
import { useSessionStore } from '@/store/session-store';
import { clockToMinutes, formatClock, nowMinutes } from '@/utils/time';

/** Home of a helper and of the patient: the medicines and the work of today, each with one big button. */

/** How many medicines / tasks Home lists before "See all". */
const MAX_ROWS = 4;

const personId = (p: PersonRef) => p?._id ?? p?.id ?? null;

/** A dose is "due now" from an hour before its time; doses without a time are always due. */
function doseDueNow(dose: DueDose) {
  const at = clockToMinutes(dose.scheduledTime);
  return at === undefined || at === null || at <= nowMinutes() + 60;
}

type Today = ReturnType<typeof useToday>;

/** `self`: the patient is looking at their own medicines ("I took it" instead of "Give"). */
export function DosesCard({
  circleId,
  schedule,
  canRecord,
  self = false,
  onToast,
}: {
  circleId: string;
  schedule: Today['schedule'];
  canRecord: boolean;
  self?: boolean;
  onToast: (message: string) => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const give = useGiveDose(circleId);
  const doses = pendingDoses(schedule.data);
  const totalDoses = schedule.data?.summary.totalScheduledCount ?? 0;

  return (
    <Appear style={styles.card}>
      <SectionHeader
        icon="medicine"
        title={t(self ? 'simple.medicines' : 'helper.medsTitle')}
        subtitle={doses.length ? t(self ? 'own.medsLeft' : 'helper.medsLeft', { count: doses.length }) : undefined}
        onSeeAll={() => router.navigate('/medicines')}
      />
      {schedule.isPending && !schedule.data ? (
        <AppText color="textSecondary">{t('common.loading')}</AppText>
      ) : schedule.isError && !schedule.data ? (
        <AppText color="textSecondary">{t('today.loadError')}</AppText>
      ) : totalDoses === 0 ? (
        <AppText color="textSecondary">{t('today.meds.none')}</AppText>
      ) : doses.length === 0 ? (
        <AllDone text={t(self ? 'own.noneLeft' : 'today.meds.allGiven')} />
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
                  label={due ? t(self ? 'own.takeNow' : 'helper.giveNow') : t('helper.at', { time })}
                />
              </View>
              {canRecord ? (
                <Button
                  title={t(self ? 'simple.tookIt' : 'today.meds.give')}
                  accessibilityLabel={self ? t('simple.iTookIt', { name: dose.name }) : undefined}
                  variant={due ? 'primary' : 'secondary'}
                  loading={busy}
                  disabled={give.isPending && !busy}
                  onPress={() =>
                    give.mutate(dose, {
                      onSuccess: ({ queued }) => onToast(t(queued ? 'outbox.doseSaved' : self ? 'simple.saved' : 'today.meds.givenToast', { name: dose.name })),
                      onError: (error) => onToast(t(getErrorMessageKey(error))),
                    })
                  }
                />
              ) : null}
            </View>
          );
        })
      )}
    </Appear>
  );
}

/** Work given to me, or to "Anyone". Due now first. */
export function MyTasksCard({
  circleId,
  tasks,
  canComplete,
  onToast,
}: {
  circleId: string;
  tasks: Today['tasks'];
  canComplete: boolean;
  onToast: (message: string) => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const me = useSessionStore((s) => s.user);
  const setStatus = useSetTaskStatus(circleId);
  const myTasks = pendingTasks(tasks.data)
    .filter((task: CareTask) => {
      const who = personId(task.assignedTo ?? null);
      return !who || who === me?.id;
    })
    // Keeps the time order inside each group.
    .sort((a, b) => Number(isDueNow(b)) - Number(isDueNow(a)));

  return (
    <Appear style={styles.card}>
      <SectionHeader
        icon="tasks"
        title={t('helper.tasksTitle')}
        subtitle={myTasks.length ? t('helper.tasksLeft', { count: myTasks.length }) : undefined}
        onSeeAll={() => router.navigate('/tasks')}
      />
      {tasks.isPending && !tasks.data ? (
        <AppText color="textSecondary">{t('common.loading')}</AppText>
      ) : tasks.isError && !tasks.data ? (
        <AppText color="textSecondary">{t('today.loadError')}</AppText>
      ) : myTasks.length === 0 ? (
        (tasks.data?.summary.completedCount ?? 0) > 0 ? (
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
              {canComplete ? (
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
                        onSuccess: () => onToast(t('helper.taskDone', { title: task.title })),
                        onError: (error) => onToast(t(getErrorMessageKey(error))),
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
