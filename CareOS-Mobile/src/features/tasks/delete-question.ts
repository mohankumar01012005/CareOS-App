import type { TFunction } from 'i18next';

import type { TaskDetail } from '@/api/tasks.api';

/** "Delete this task?", for `useConfirm`. A repeating one asks whether the coming days go too. */
export function deleteTaskQuestion(t: TFunction, task: Pick<TaskDetail, 'repeat'>, onDelete: (following: boolean) => void) {
  const question = { icon: 'delete' as const, title: t('taskForm.deleteTitle'), onConfirm: () => onDelete(false) };
  if (!task.repeat?.active) return { ...question, message: t('taskForm.deleteConfirm'), confirmLabel: t('taskForm.delete') };
  return {
    ...question,
    message: t('repeat.deleteConfirm'),
    confirmLabel: t('repeat.onlyThis'),
    more: { label: t('repeat.following'), onPress: () => onDelete(true) },
  };
}
