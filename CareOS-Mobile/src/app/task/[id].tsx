import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import type { TaskDetail } from '@/api/tasks.api';
import { TaskForm, toTaskInput, type TaskFormValues } from '@/components/tasks/TaskForm';
import { AppText, Button, ErrorState, LoadingState, Pill, SaveError, Screen, TopBar, useFormReload, useConfirm } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Radius, Spacing, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { PRIORITY_STYLE, TASK_ICONS, taskWhen } from '@/features/tasks/labels';
import { useAssignableMembers } from '@/features/tasks/use-assignable';
import { useDeleteTask, useSaveTask, useSetTaskStatus, useTask } from '@/features/tasks/use-tasks';
import { useSessionStore } from '@/store/session-store';
import { dayTime } from '@/utils/date-labels';

const idOf = (p?: { id?: string; _id?: string } | null) => p?.id ?? p?._id ?? null;

function toForm(task: TaskDetail): TaskFormValues {
  return {
    title: task.title,
    category: task.category,
    priority: task.priority,
    dueDate: task.dueDate,
    exactTime: task.exactTime ?? null,
    timeSlot: task.timeSlot ?? 'anytime',
    location: task.location ?? '',
    assignedTo: idOf(task.assignedTo),
    editVersion: task.editVersion,
  };
}

/** Task detail: edit (caretakers / creator) or read-only view, plus Mark done and Delete. */
export default function TaskDetailScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const me = useSessionStore((s) => s.user);
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const task = useTask(circleId, id ?? '');
  const save = useSaveTask(circleId, id);
  const { formKey, reload } = useFormReload(task.refetch);
  const status = useSetTaskStatus(circleId);
  const remove = useDeleteTask(circleId);
  const { ask, confirmDialog } = useConfirm();
  const members = useAssignableMembers(circleId);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/tasks'));

  const header = <TopBar title={t('taskForm.detailTitle')} onBack={goBack} />;
  if (task.isPending) {
    return (
      <Screen header={header}>
        <LoadingState />
      </Screen>
    );
  }
  if (!task.data) {
    return (
      <Screen header={header}>
        <ErrorState message={t(getErrorMessageKey(task.error))} onRetry={() => task.refetch()} retrying={task.isFetching} />
      </Screen>
    );
  }

  const data = task.data;
  const mine = !!me && idOf(data.createdBy) === me.id;
  const canEdit = can.addTask || mine;
  const canDelete = can.deleteAnyTask || mine;
  const done = data.status === 'COMPLETED';

  const confirmDelete = () =>
    ask({
      icon: 'delete',
      title: t('taskForm.deleteTitle'),
      message: t('taskForm.deleteConfirm'),
      confirmLabel: t('taskForm.delete'),
      onConfirm: () => remove.mutate(data.id, { onSuccess: goBack }),
    });

  const statusBlock = (
    <View style={[styles.status, done ? styles.statusDone : styles.statusOpen]}>
      <View style={styles.flex}>
        <AppText variant="label" color={done ? 'onSuccessSoft' : 'text'}>
          {done ? t('tasks.doneLabel') : t('taskForm.notDoneYet')}
        </AppText>
        {done && data.completedBy?.name ? (
          <AppText variant="small" color="onSuccessSoft">
            {t('taskForm.doneBy', { name: data.completedBy.name, when: dayTime(t, data.completedAt) })}
          </AppText>
        ) : null}
      </View>
      {can.completeTask ? (
        <Button
          title={done ? t('tasks.notDone') : t('tasks.markDone')}
          icon={done ? 'undo' : 'check'}
          variant={done ? 'secondary' : 'primary'}
          fullWidth={false}
          loading={status.isPending}
          onPress={() => status.mutate({ id: data.id, title: data.title, status: done ? 'PENDING' : 'COMPLETED' })}
        />
      ) : null}
    </View>
  );

  const problem = (
    <SaveError
      error={save.error ?? remove.error ?? status.error}
      onReload={async () => {
        await reload();
        save.reset();
      }}
    />
  );
  const after = (
    <>
      {canDelete ? (
        <Button title={t('taskForm.delete')} icon="delete" variant="danger" loading={remove.isPending} onPress={confirmDelete} />
      ) : null}
      {confirmDialog}
    </>
  );

  if (!canEdit) {
    return (
      <Screen header={header}>
        {statusBlock}
        {problem}
        <ReadOnly task={data} />
        {after}
      </Screen>
    );
  }
  return (
    <TaskForm
      key={`${data.id}-${formKey}`}
      header={header}
      before={statusBlock}
      after={after}
      problem={problem}
      initial={toForm(data)}
      members={members}
      submitLabel={t('taskForm.saveChanges')}
      saving={save.isPending}
      onSubmit={(v) => save.mutate(toTaskInput(v), { onSuccess: goBack })}
    />
  );
}

function ReadOnly({ task }: { task: TaskDetail }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const prio = PRIORITY_STYLE[task.priority] ?? PRIORITY_STYLE.MEDIUM;
  const rows: [string, string][] = [
    [t('taskForm.when'), taskWhen(t, task, true)],
    [t('taskForm.assign'), task.assignedTo?.name ?? t('today.tasks.anyone')],
    ...(task.location ? ([[t('taskForm.place'), task.location]] as [string, string][]) : []),
    ...(task.createdBy?.name ? ([[t('taskForm.addedBy'), task.createdBy.name]] as [string, string][]) : []),
  ];
  return (
    <Appear style={styles.card}>
      <View style={styles.pills}>
        <Pill tone="primary" icon={TASK_ICONS[task.category]} label={t(`tasks.categories.${task.category}`)} />
        <Pill tone={prio.tone} icon={prio.icon} label={t(`tasks.priorities.${task.priority}`)} />
      </View>
      <AppText variant="title">{task.title}</AppText>
      {rows.map(([label, value]) => (
        <View key={label}>
          <AppText variant="small" color="textSecondary">
            {label}
          </AppText>
          <AppText variant="label">{value}</AppText>
        </View>
      ))}
    </Appear>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  statusDone: {
    backgroundColor: colors.successSoft,
    borderColor: colors.successBorder,
  },
  statusOpen: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  card: {
    ...cardSurface(colors),
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
}));
