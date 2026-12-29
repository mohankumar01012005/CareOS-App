import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import type { TaskDetail, TaskInput } from '@/api/tasks.api';
import { useShareInChat } from '@/components/chat/ShareInChat';
import { TaskForm, toTaskInput, type TaskFormValues } from '@/components/tasks/TaskForm';
import { AppText, Button, ErrorState, LoadingState, Pill, SaveError, Screen, TopBar, useFormReload, useConfirm } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Radius, Spacing, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { shareTask } from '@/features/chat/shared';
import { useActiveCircle } from '@/features/circles/use-circles';
import { deleteTaskQuestion } from '@/features/tasks/delete-question';
import { PRIORITY_STYLE, repeatLabel, TASK_ICONS, taskWhen } from '@/features/tasks/labels';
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
    repeatDays: task.repeat?.active ? task.repeat.days : null,
    editVersion: task.editVersion,
  };
}

/** Everything about a task, with Mark done, Share and Delete. "Edit task" (caretakers / creator) opens the same page as a form. */
export default function TaskDetailScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { id, edit } = useLocalSearchParams<{ id: string; edit?: string }>();
  const me = useSessionStore((s) => s.user);
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const task = useTask(circleId, id ?? '');
  const save = useSaveTask(circleId, id);
  const { formKey, reload } = useFormReload(task.refetch);
  const status = useSetTaskStatus(circleId);
  const remove = useDeleteTask(circleId);
  const { ask, confirmDialog } = useConfirm();
  // Of a repeating task: what the form is for.
  const [which, setWhich] = useState<'one' | 'following' | null>(null);
  const { share, shareSheet } = useShareInChat();
  const members = useAssignableMembers(circleId);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/tasks'));

  const header = <TopBar title={t(edit ? 'entry.editTask' : 'taskForm.detailTitle')} onBack={goBack} />;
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
    ask(deleteTaskQuestion(t, data, (following) => remove.mutate({ id: data.id, following }, { onSuccess: goBack })));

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
      <Button title={t('chat.share.button')} icon="forwardMessage" variant="secondary" onPress={() => share(shareTask(data))} />
      {canEdit ? (
        <Button
          title={t('entry.editTask')}
          icon="edit"
          variant="secondary"
          onPress={() => router.push({ pathname: '/task/[id]', params: { id: data.id, edit: '1' } })}
        />
      ) : null}
      {canDelete ? (
        <Button title={t('taskForm.delete')} icon="delete" variant="danger" loading={remove.isPending} onPress={confirmDelete} />
      ) : null}
      {confirmDialog}
      {shareSheet}
    </>
  );

  if (!canEdit || !edit) {
    return (
      <Screen header={header}>
        {statusBlock}
        {problem}
        <Details task={data} />
        {after}
      </Screen>
    );
  }
  const repeating = !!data.repeat?.active;
  if (repeating && !which) {
    return (
      <Screen header={header}>
        <Details task={data} />
        <AppText variant="titleMd">{t('repeat.changeWhich')}</AppText>
        <Button title={t('repeat.onlyThis')} icon="today" variant="secondary" onPress={() => setWhich('one')} />
        <Button title={t('repeat.following')} icon="repeat" variant="secondary" onPress={() => setWhich('following')} />
      </Screen>
    );
  }
  const submit = (v: TaskFormValues) => {
    const days = v.repeatDays ? { days: v.repeatDays } : null;
    // Only this day; all coming days; or a normal task that may start to repeat.
    const more: Partial<TaskInput> = which === 'one' || (!repeating && !days) ? {} : { scope: 'following', repeat: days };
    save.mutate(
      { ...toTaskInput(v), ...more },
      {
        // This day is not among the chosen days any more, so its page is gone too.
        onSuccess: (saved) => (saved && saved.id !== data.id ? router.dismissTo('/tasks') : goBack()),
      },
    );
  };
  return (
    <TaskForm
      key={`${data.id}-${formKey}`}
      header={header}
      problem={problem}
      initial={toForm(data)}
      members={members}
      submitLabel={t('taskForm.saveChanges')}
      saving={save.isPending}
      hideDate={repeating && which === 'following'}
      hideRepeat={repeating && which === 'one'}
      onSubmit={submit}
    />
  );
}

function Details({ task }: { task: TaskDetail }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const prio = PRIORITY_STYLE[task.priority] ?? PRIORITY_STYLE.MEDIUM;
  const rows: [string, string][] = [
    [t('taskForm.when'), taskWhen(t, task, true)],
    ...(task.repeat?.active ? ([[t('repeat.title'), repeatLabel(t, task.repeat.days)]] as [string, string][]) : []),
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
      {task.description ? <AppText>{task.description}</AppText> : null}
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
