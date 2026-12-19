import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, View } from 'react-native';

import { TASK_CATEGORIES, TASK_PRIORITIES, type TaskInput, type TaskPriority } from '@/api/tasks.api';
import type { TaskCategory, TaskSlot } from '@/api/today.api';
import { Avatar } from '@/components/home/TodayCards';
import { AppText, BottomSheet, Button, FieldError, Icon, Input } from '@/components/ui';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { slotForTime, TASK_ICONS } from '@/features/tasks/labels';
import { dayLabel } from '@/utils/date-labels';
import { addDays, formatClock } from '@/utils/time';

export type TaskFormValues = {
  title: string;
  category: TaskCategory;
  priority: TaskPriority;
  dueDate: string;
  exactTime: string | null;
  timeSlot: TaskSlot;
  location: string;
  assignedTo: string | null;
  /** The version this form was filled from. */
  editVersion?: number;
};

export const emptyTask = (): TaskFormValues => ({
  title: '',
  category: 'GENERAL',
  priority: 'MEDIUM',
  dueDate: addDays(0),
  exactTime: null,
  timeSlot: 'morning',
  location: '',
  assignedTo: null,
});

export function toTaskInput(v: TaskFormValues): TaskInput {
  return {
    title: v.title.trim(),
    category: v.category,
    priority: v.priority,
    dueDate: v.dueDate,
    exactTime: v.exactTime,
    timeSlot: v.timeSlot,
    location: v.location.trim() || null,
    assignedTo: v.assignedTo,
    editVersion: v.editVersion,
  };
}

/** Kit types in kit order; "Other" (GENERAL) last. */
const TYPES: TaskCategory[] = [...TASK_CATEGORIES.filter((c) => c !== 'GENERAL'), 'GENERAL'];
const SLOTS: TaskSlot[] = ['morning', 'afternoon', 'evening', 'night', 'anytime'];
const HOURS = Array.from({ length: 18 }, (_, i) => i + 5); // 5 AM … 10 PM
const MINUTES = ['00', '15', '30', '45'];

/** Add / edit task form (kit screen 5): chips for everything, typing only for the title and place. */
export function TaskForm({
  initial,
  members,
  submitLabel,
  saving,
  onSubmit,
}: {
  initial: TaskFormValues;
  members: { id: string; name: string; fullName: string; photo?: string | null }[];
  submitLabel: string;
  saving: boolean;
  onSubmit: (values: TaskFormValues) => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [v, setV] = useState(initial);
  const [tried, setTried] = useState(false);
  const [timeOpen, setTimeOpen] = useState(false);
  const set = <K extends keyof TaskFormValues>(key: K, value: TaskFormValues[K]) => setV((cur) => ({ ...cur, [key]: value }));

  const titleError = v.title.trim().length < 2 ? t('taskForm.titleRequired') : undefined;
  const dates = Array.from({ length: 7 }, (_, i) => addDays(i));
  if (!dates.includes(v.dueDate)) dates.unshift(v.dueDate);

  return (
    <View style={styles.form}>
      <Input
        label={t('taskForm.title')}
        value={v.title}
        onChangeText={(x) => set('title', x)}
        placeholder={t('taskForm.titlePlaceholder')}
        maxLength={200}
        error={tried ? titleError : undefined}
      />

      <Field label={t('taskForm.type')}>
        <View style={styles.wrap}>
          {TYPES.map((c) => (
            <TypeChip key={c} icon={TASK_ICONS[c]} label={t(`tasks.categories.${c}`)} selected={v.category === c} onPress={() => set('category', c)} />
          ))}
        </View>
      </Field>

      <Field label={t('taskForm.priority')}>
        <View style={styles.grid4}>
          {TASK_PRIORITIES.map((p) => {
            const selected = v.priority === p;
            const urgent = p === 'URGENT';
            return (
              <Pressable
                key={p}
                onPress={() => set('priority', p)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={[
                  styles.prio,
                  selected ? styles.on : urgent ? styles.urgent : styles.off,
                ]}>
                <AppText variant="labelMd" color={selected ? 'onPrimary' : urgent ? 'onDangerSoft' : 'text'}>
                  {t(`tasks.priorities.${p}`)}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </Field>

      <Field label={t('taskForm.date')}>
        <ScrollView horizontal style={{ flexGrow: 0 }} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
          {dates.map((d) => (
            <SmallChip key={d} label={dayLabel(t, d)} selected={v.dueDate === d} onPress={() => set('dueDate', d)} />
          ))}
        </ScrollView>
      </Field>

      <Field label={t('taskForm.exactTime')}>
        <Pressable
          onPress={() => setTimeOpen(true)}
          accessibilityRole="button"
          style={({ pressed }) => [styles.timeField, pressed && styles.pressed]}>
          <Icon name="time" size={22} color={v.exactTime ? 'primary' : 'textSecondary'} />
          <AppText color={v.exactTime ? 'text' : 'textSecondary'} style={styles.flex}>
            {formatClock(v.exactTime) ?? t('taskForm.noTime')}
          </AppText>
          <Icon name="expand" size={22} color="textSecondary" />
        </Pressable>
      </Field>

      <Field label={t('taskForm.slot')}>
        <View style={styles.wrap}>
          {SLOTS.map((s) => (
            <SmallChip
              key={s}
              label={t(`slots.${s}`)}
              selected={v.timeSlot === s}
              onPress={() => setV((cur) => ({ ...cur, timeSlot: s, exactTime: cur.exactTime && slotForTime(cur.exactTime) !== s ? null : cur.exactTime }))}
            />
          ))}
        </View>
      </Field>

      <Input
        label={t('taskForm.place')}
        value={v.location}
        onChangeText={(x) => set('location', x)}
        placeholder={t('taskForm.placePlaceholder')}
        maxLength={100}
      />

      <Field label={t('taskForm.assign')}>
        <View style={styles.wrap}>
          <Pressable
            onPress={() => set('assignedTo', null)}
            accessibilityRole="radio"
            accessibilityState={{ selected: !v.assignedTo }}
            style={[styles.person, !v.assignedTo ? styles.on : styles.off]}>
            <Icon name="group" size={20} color={!v.assignedTo ? 'onPrimary' : 'textSecondary'} />
            <AppText variant="labelMd" color={!v.assignedTo ? 'onPrimary' : 'text'}>
              {t('today.tasks.anyone')}
            </AppText>
          </Pressable>
          {members.map((m) => {
            const selected = v.assignedTo === m.id;
            return (
              <Pressable
                key={m.id}
                onPress={() => set('assignedTo', m.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected }}
                style={[styles.person, styles.personWithAvatar, selected ? styles.on : styles.off]}>
                <Avatar name={m.fullName} photo={m.photo} size={32} />
                <AppText variant="labelMd" color={selected ? 'onPrimary' : 'text'}>
                  {m.name}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      </Field>

      {tried && titleError ? <FieldError message={t('taskForm.fixErrors')} /> : null}
      <Button
        title={submitLabel}
        icon="check"
        loading={saving}
        onPress={() => {
          setTried(true);
          if (!titleError) onSubmit(v);
        }}
      />

      <TimeSheet
        visible={timeOpen}
        value={v.exactTime}
        onClose={() => setTimeOpen(false)}
        onPick={(time) => {
          setV((cur) => ({ ...cur, exactTime: time, timeSlot: time ? slotForTime(time) : cur.timeSlot }));
          setTimeOpen(false);
        }}
      />
    </View>
  );
}

function TimeSheet({
  visible,
  value,
  onClose,
  onPick,
}: {
  visible: boolean;
  value: string | null;
  onClose: () => void;
  onPick: (time: string | null) => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [hour, setHour] = useState<number | null>(value ? Number(value.split(':')[0]) : null);
  const [minute, setMinute] = useState(value ? value.split(':')[1] : '00');
  const time = hour === null ? null : `${String(hour).padStart(2, '0')}:${minute}`;

  return (
    <BottomSheet visible={visible} title={t('taskForm.pickTime')} onClose={onClose}>
      <AppText variant="labelMd">{t('taskForm.hour')}</AppText>
      <View style={styles.hours}>
        {HOURS.map((h) => {
          const label = formatClock(`${h}:00`)?.replace(':00', '') ?? '';
          const selected = hour === h;
          return (
            <Pressable
              key={h}
              onPress={() => setHour(h)}
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              style={[styles.hour, selected ? styles.on : styles.off]}>
              <AppText variant="labelMd" color={selected ? 'onPrimary' : 'text'}>
                {label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <AppText variant="labelMd">{t('taskForm.minute')}</AppText>
      <View style={styles.grid4}>
        {MINUTES.map((m) => (
          <Pressable
            key={m}
            onPress={() => setMinute(m)}
            accessibilityRole="radio"
            accessibilityState={{ selected: minute === m }}
            style={[styles.prio, minute === m ? styles.on : styles.off]}>
            <AppText variant="labelMd" color={minute === m ? 'onPrimary' : 'text'}>
              :{m}
            </AppText>
          </Pressable>
        ))}
      </View>
      <Button
        title={time ? t('taskForm.setTime', { time: formatClock(time) }) : t('taskForm.pickHour')}
        icon="check"
        disabled={!time}
        onPress={() => onPick(time)}
      />
      <Button title={t('taskForm.clearTime')} variant="ghost" onPress={() => onPick(null)} />
    </BottomSheet>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.field}>
      <AppText variant="labelMd">{label}</AppText>
      {children}
    </View>
  );
}

function TypeChip({ icon, label, selected, onPress }: { icon: Parameters<typeof Icon>[0]['name']; label: string; selected: boolean; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={[styles.typeChip, selected ? styles.on : styles.off]}>
      <Icon name={icon} size={20} color={selected ? 'onPrimary' : 'textSecondary'} />
      <AppText variant="labelMd" color={selected ? 'onPrimary' : 'text'}>
        {label}
      </AppText>
    </Pressable>
  );
}

function SmallChip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      style={[styles.smallChip, selected ? styles.on : styles.off]}>
      <AppText variant="labelMd" color={selected ? 'onPrimary' : 'text'}>
        {label}
      </AppText>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  form: {
    gap: Spacing.lg,
  },
  field: {
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  row: {
    gap: Spacing.sm,
  },
  grid4: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  on: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  off: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  urgent: {
    backgroundColor: colors.dangerSoft,
    borderColor: colors.dangerBorder,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  typeChip: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  prio: {
    flex: 1,
    minHeight: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  smallChip: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  timeField: {
    ...cardSurface(colors),
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  person: {
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  personWithAvatar: {
    paddingLeft: Spacing.xs,
  },
  hours: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  hour: {
    width: '22%',
    flexGrow: 1,
    minHeight: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    borderWidth: 1,
  },
}));
