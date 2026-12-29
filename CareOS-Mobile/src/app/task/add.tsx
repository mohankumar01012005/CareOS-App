import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { getErrorMessageKey } from '@/api/errors';
import { emptyTask, TaskForm, toTaskInput } from '@/components/tasks/TaskForm';
import { Notice, Screen, TopBar } from '@/components/ui';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useAssignableMembers } from '@/features/tasks/use-assignable';
import { useSaveTask } from '@/features/tasks/use-tasks';

/** Add task (kit screen 5). */
export default function AddTaskScreen() {
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const save = useSaveTask(circleId);
  const members = useAssignableMembers(circleId);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/tasks'));

  const header = <TopBar title={t('taskForm.addTitle')} onBack={goBack} />;
  if (!can.addTask) {
    return (
      <Screen header={header}>
        <Notice tone="info" icon="lock" message={t('taskForm.noPermission')} />
      </Screen>
    );
  }
  return (
    <TaskForm
      header={header}
      problem={save.isError ? <Notice tone="danger" message={t(getErrorMessageKey(save.error))} /> : null}
      initial={emptyTask()}
      members={members}
      submitLabel={t('taskForm.save')}
      saving={save.isPending}
      onSubmit={(v) => save.mutate({ ...toTaskInput(v), repeat: v.repeatDays ? { days: v.repeatDays } : undefined }, { onSuccess: goBack })}
    />
  );
}
