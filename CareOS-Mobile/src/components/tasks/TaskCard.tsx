import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { TaskDetail } from '@/api/tasks.api';
import { Avatar } from '@/components/home/TodayCards';
import { AppText, Button, Icon, Pill } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { PRIORITY_STYLE, repeatLabel, TASK_ICONS, taskWhen } from '@/features/tasks/labels';
import { dayTime } from '@/utils/date-labels';

/** One task (kit screen 4): type + priority pills, title, time, who, and a big "Mark done". */
export function TaskCard({
  task,
  done,
  withDay,
  canComplete,
  busy,
  onOpen,
  onHold,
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
  onHold?: () => void;
  onDone: () => void;
  onReopen: () => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const prio = PRIORITY_STYLE[task.priority] ?? PRIORITY_STYLE.MEDIUM;
  const who = task.assignedTo?.name;
  // The green "done" row only pops in for a tap, not when the list opens.
  const [doneAtFirst] = useState(done);

  return (
    <Appear style={[styles.card, done && styles.cardDone]}>
      <Pressable onPress={onOpen} onLongPress={onHold} quiet accessibilityHint={onHold && t('chat.hold')} accessibilityRole="button" accessibilityLabel={task.title} style={styles.top}>
        <View style={styles.main}>
          <View style={styles.pills}>
            <Pill tone="primary" icon={TASK_ICONS[task.category] ?? 'tasks'} iconSize={14} label={t(`tasks.categories.${task.category}`)} />
            <Pill tone={prio.tone} icon={prio.icon} iconSize={14} label={t(`tasks.priorities.${task.priority}`)} />
            {task.repeat?.active ? <Pill tone="muted" icon="repeat" iconSize={14} label={repeatLabel(t, task.repeat.days)} /> : null}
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
        <Appear from={0} delay={0} duration={doneAtFirst ? 0 : 240} grow={!doneAtFirst} style={styles.doneRow}>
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
        </Appear>
      ) : canComplete ? (
        <Button title={t('tasks.markDone')} icon="check" loading={busy} onPress={onDone} />
      ) : null}
    </Appear>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    ...cardSurface(colors),
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  cardDone: {
    backgroundColor: colors.surfaceMuted,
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
    color: colors.textSecondary,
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
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.border,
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
}));
