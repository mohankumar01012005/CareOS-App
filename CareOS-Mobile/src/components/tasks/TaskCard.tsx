import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import type { TaskDetail } from '@/api/tasks.api';
import { Avatar } from '@/components/home/TodayCards';
import { AppText, Button, Icon, Pill } from '@/components/ui';
import { Colors, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { PRIORITY_STYLE, TASK_ICONS, taskWhen } from '@/features/tasks/labels';
import { dayTime } from '@/utils/date-labels';

/** One task (kit screen 4): type + priority pills, title, time, who, and a big "Mark done". */
export function TaskCard({
  task,
  done,
  withDay,
  canComplete,
  busy,
  onOpen,
  onDone,
  onReopen,
}: {
  task: TaskDetail;
  /** Shown as done (also while a tap is still being saved). */
  done: boolean;
  withDay?: boolean;
  canComplete: boolean;
  busy?: boolean;
  onOpen: () => void;
  onDone: () => void;
  onReopen: () => void;
}) {
  const { t } = useTranslation();
  const prio = PRIORITY_STYLE[task.priority] ?? PRIORITY_STYLE.MEDIUM;
  const who = task.assignedTo?.name;

  return (
    <View style={[styles.card, done && styles.cardDone]}>
      <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={task.title} style={styles.top}>
        <View style={styles.main}>
          <View style={styles.pills}>
            <Pill tone="primary" icon={TASK_ICONS[task.category] ?? 'tasks'} iconSize={14} label={t(`tasks.categories.${task.category}`)} />
            <Pill tone={prio.tone} icon={prio.icon} iconSize={14} label={t(`tasks.priorities.${task.priority}`)} />
          </View>
          <AppText variant="titleMd" style={done && styles.doneTitle}>
            {task.title}
          </AppText>
          <AppText variant="small" color="textSecondary">
            {taskWhen(t, task, withDay)}
            {task.location ? ` • ${task.location}` : ''}
          </AppText>
        </View>
        <View style={styles.who}>
          {who ? (
            <Avatar name={who} size={32} />
          ) : (
            <View style={styles.anyone}>
              <Icon name="group" size={18} color="onPrimarySoft" />
            </View>
          )}
          <AppText variant="labelSm" color="textSecondary" numberOfLines={1} style={styles.whoName}>
            {who?.split(' ')[0] ?? t('today.tasks.anyone')}
          </AppText>
        </View>
      </Pressable>

      {done ? (
        <View style={styles.doneRow}>
          <View style={styles.shrink}>
            <Pill
              tone="success"
              icon="check"
              iconSize={18}
              label={
                task.completedBy?.name && task.completedAt
                  ? t('tasks.doneByAt', { name: task.completedBy.name.split(' ')[0], when: dayTime(t, task.completedAt) })
                  : t('tasks.doneLabel')
              }
            />
          </View>
          {canComplete ? (
            <Pressable onPress={onReopen} accessibilityRole="button" style={styles.reopen} disabled={busy}>
              <AppText variant="labelMd" color="primary">
                {t('tasks.notDone')}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      ) : canComplete ? (
        <Button title={t('tasks.markDone')} icon="check" loading={busy} onPress={onDone} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  cardDone: {
    backgroundColor: Colors.surfaceMuted,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  main: {
    flex: 1,
    gap: Spacing.xs,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xs,
  },
  doneTitle: {
    textDecorationLine: 'line-through',
    color: Colors.textSecondary,
  },
  who: {
    alignItems: 'center',
    gap: Spacing.xs,
    maxWidth: 72,
  },
  whoName: {
    textAlign: 'center',
  },
  anyone: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.primarySoft,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  shrink: {
    flexShrink: 1,
  },
  reopen: {
    minHeight: TouchTarget.min,
    paddingHorizontal: Spacing.sm,
    justifyContent: 'center',
  },
});
