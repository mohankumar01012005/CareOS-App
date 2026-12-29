import { useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View, type TextInputInstance } from 'react-native';

import { TASK_CATEGORIES, TASK_PRIORITIES, type TaskInput, type TaskPriority } from '@/api/tasks.api';
import type { TaskCategory, TaskSlot } from '@/api/today.api';
import { Avatar } from '@/components/home/TodayCards';
import { TimeSheet } from '@/components/form/TimeSheet';
import { AppText, Button, FieldError, Icon, Input, Screen } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { slotForTime, TASK_ICONS, WEEKDAYS } from '@/features/tasks/labels';
import { dayLabel } from '@/utils/date-labels';
import { addDays, formatClock, toLocalDate } from '@/utils/time';

export type TaskFormValues = {
  title: string;
  category: TaskCategory;
  priority: TaskPriority;
  dueDate: string;
  exactTime: string | null;
  timeSlot: TaskSlot;
  location: string;
  assignedTo: string | null;
  /** Weekdays, 0 = Sunday; null = only once. */
  repeatDays: number[] | null;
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
  repeatDays: null,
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
const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const SLOTS: TaskSlot[] = ['morning', 'afternoon', 'evening', 'night', 'anytime'];

/** Add / edit task page (kit screen 5): chips for everything, typing only for the title and place. Save stays at the bottom. */
export function TaskForm({
  header,
  before,
  after,
  problem,
  initial,
  members,
  submitLabel,
  saving,
  hideDate = false,
  hideRepeat = false,
  onSubmit,
}: {
  header: ReactNode;
  /** Above and below the form. */
  before?: ReactNode;
  after?: ReactNode;
  /** Why it was not saved, beside the button. */
  problem?: ReactNode;
  initial: TaskFormValues;
  members: { id: string; name: string; fullName: string; photo?: string | null }[];
  submitLabel: string;
  saving: boolean;
  /** For changing all coming days, or only one day, of a repeating task. */
  hideDate?: boolean;
  hideRepeat?: boolean;
  onSubmit: (values: TaskFormValues) => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [v, setV] = useState(initial);
  const [tried, setTried] = useState(false);
  const titleBox = useRef<TextInputInstance>(null);
  const [timeOpen, setTimeOpen] = useState(false);
  const set = <K extends keyof TaskFormValues>(key: K, value: TaskFormValues[K]) => setV((cur) => ({ ...cur, [key]: value }));

  const titleError = v.title.trim().length < 2 ? t('taskForm.titleRequired') : undefined;
  const repeatError = !hideRepeat && v.repeatDays?.length === 0 ? t('repeat.pickDay') : undefined;
  const [someDays, setSomeDays] = useState(!!initial.repeatDays && initial.repeatDays.length < 7);
  const repeatChoice = !v.repeatDays ? 'once' : someDays ? 'someDays' : 'everyDay';
  const chooseRepeat = (choice: 'once' | 'everyDay' | 'someDays') => {
    if (choice === repeatChoice) return;
    setSomeDays(choice === 'someDays');
    set('repeatDays', choice === 'once' ? null : choice === 'everyDay' ? EVERY_DAY : [toLocalDate(v.dueDate).getDay()]);
  };
  const toggleDay = (day: number) => {
    const days = v.repeatDays ?? [];
    set('repeatDays', days.includes(day) ? days.filter((d) => d !== day) : [...days, day]);
  };
  const dates = Array.from({ length: 7 }, (_, i) => addDays(i));
  if (!dates.includes(v.dueDate)) dates.unshift(v.dueDate);

  const submit = () => {
    setTried(true);
    if (titleError) titleBox.current?.focus(); // also brings it back into view
    else if (!repeatError) onSubmit(v);
  };

  return (
    <Screen
      header={header}
      footer={
        <>
          {tried && titleError ? <FieldError message={t('taskForm.fixErrors')} /> : tried && repeatError ? <FieldError message={repeatError} /> : null}
          {problem}
          <Button title={submitLabel} icon="check" loading={saving} onPress={submit} />
        </>
      }>
      {before}
      <Input
        ref={titleBox}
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

      {hideRepeat ? null : (
        <Field label={t('repeat.title')}>
          <View style={styles.wrap} accessibilityRole="radiogroup">
            {(['once', 'everyDay', 'someDays'] as const).map((choice) => (
              <SmallChip key={choice} label={t(`repeat.${choice}`)} selected={repeatChoice === choice} onPress={() => chooseRepeat(choice)} />
            ))}
          </View>
          {repeatChoice === 'someDays' ? (
            <View style={styles.wrap}>
              {WEEKDAYS.map((day) => (
                <SmallChip key={day} many label={t(`dates.weekday.${day}`)} selected={!!v.repeatDays?.includes(day)} onPress={() => toggleDay(day)} />
              ))}
            </View>
          ) : null}
        </Field>
      )}

      {hideDate ? null : (
        <Field label={t(v.repeatDays && !hideRepeat ? 'repeat.from' : 'taskForm.date')}>
          <ScrollView horizontal style={{ flexGrow: 0 }} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
            {dates.map((d) => (
              <SmallChip key={d} label={dayLabel(t, d)} selected={v.dueDate === d} onPress={() => set('dueDate', d)} />
            ))}
          </ScrollView>
        </Field>
      )}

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

      {after}

      <TimeSheet
        visible={timeOpen}
        value={v.exactTime}
        onClose={() => setTimeOpen(false)}
        onPick={(time) => {
          setV((cur) => ({ ...cur, exactTime: time, timeSlot: time ? slotForTime(time) : cur.timeSlot }));
          setTimeOpen(false);
        }}
      />
    </Screen>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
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

/** `many`: more than one can be chosen. */
function SmallChip({ label, selected, many = false, onPress }: { label: string; selected: boolean; many?: boolean; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole={many ? 'checkbox' : 'radio'}
      accessibilityState={many ? { checked: selected } : { selected }}
      style={[styles.smallChip, selected ? styles.on : styles.off]}>
      <AppText variant="labelMd" color={selected ? 'onPrimary' : 'text'}>
        {label}
      </AppText>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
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
    minHeight: TouchTarget.min,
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
}));
