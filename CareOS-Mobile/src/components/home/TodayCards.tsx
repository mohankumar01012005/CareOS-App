import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import type { CircleSummary } from '@/api/circles.api';
import type { CareNote, CareTask, TodaySchedule, TodayTasks, VitalAlert } from '@/api/today.api';
import { AppText, Button, Icon, type IconName, Pill, ProgressBar } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { MedicineThumb } from '@/components/medicines/MedicinePhoto';
import { ROLE_ICONS } from '@/constants/roles';
import { Radius, Spacing, TouchTarget, type ColorName, cardSurface } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { ageFromDob } from '@/features/circles/use-circles';
import { TASK_ICONS } from '@/features/tasks/labels';
import type { DueDose } from '@/features/today/use-today';
import { photoUri } from '@/utils/photo';
import { clockToMinutes, formatClock, formatTimeOfDay, nowMinutes, timeAgo } from '@/utils/time';

// ---------------------------------------------------------------------------
// Shared bits
// ---------------------------------------------------------------------------

/** "Rameshwar Prasad" → "RP" */
export function initials(name?: string | null) {
  return (name ?? '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join('');
}

/** Round photo of a person. The initials stay underneath: seen while it loads, without internet, or without a photo. */
export function Avatar({ name, photo, size }: { name?: string | null; photo?: string | null; size: number }) {
  const styles = useStyles();
  const uri = photoUri(photo);
  return (
    <View style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }]}>
      <AppText variant={size >= 56 ? 'heading' : 'labelMd'} color="onPrimarySoft">
        {initials(name)}
      </AppText>
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} /> : null}
    </View>
  );
}

function CardShell({ children, onPress, label }: { children: ReactNode; onPress?: () => void; label?: string }) {
  const styles = useStyles();
  if (onPress) {
    return (
      <Pressable appear
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
        {children}
      </Pressable>
    );
  }
  return <Appear style={styles.card}>{children}</Appear>;
}

function CardMessage({ loading, error, text }: { loading?: boolean; error?: boolean; text?: string }) {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  if (loading) return <ActivityIndicator color={colors.primary} style={styles.spinner} />;
  return (
    <AppText variant="small" color="textSecondary">
      {error ? t('today.loadError') : text}
    </AppText>
  );
}

// ---------------------------------------------------------------------------
// Patient summary
// ---------------------------------------------------------------------------

/** `onChangePhoto`: given only to people who may change the patient's photo; the photo then opens it. */
export function PatientSummary({ circle, onChangePhoto }: { circle: CircleSummary; onChangePhoto?: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const r = circle.careRecipient;
  const name = r?.fullName ?? circle.name;
  const age = ageFromDob(r?.dateOfBirth);
  const facts = [
    age !== null ? t('today.years', { count: age }) : null,
    r?.bloodGroup && r.bloodGroup !== 'unknown' ? t('today.bloodGroup', { group: r.bloodGroup }) : null,
  ].filter(Boolean);

  return (
    <Appear style={[styles.card, styles.patientRow]} accessibilityLabel={[name, ...facts].join(', ')}>
      {onChangePhoto ? (
        <Pressable
          onPress={onChangePhoto}
          accessibilityRole="button"
          accessibilityLabel={t(r?.profilePhoto ? 'patientPhoto.change' : 'patientPhoto.add')}
          hitSlop={8}
          style={({ pressed }) => pressed && styles.photoPressed}>
          <Avatar name={name} photo={r?.profilePhoto} size={64} />
          <View style={styles.photoBadge}>
            <Icon name="camera" size={16} color="onPrimary" />
          </View>
        </Pressable>
      ) : (
        <Avatar name={name} photo={r?.profilePhoto} size={64} />
      )}
      <View style={styles.flex}>
        <AppText variant="heading">{name}</AppText>
        {facts.length ? (
          <AppText variant="small" color="textSecondary">
            {facts.join(' • ')}
          </AppText>
        ) : null}
        {/* Under the name (not beside it) so long names and big text never break mid-word. */}
        <View style={styles.patientRole}>
          <Pill tone="primary" icon={ROLE_ICONS[circle.role]} label={t(`roles.${circle.role}`)} />
        </View>
      </View>
    </Appear>
  );
}

// ---------------------------------------------------------------------------
// Health alert banner
// ---------------------------------------------------------------------------

export function alertValue(a: VitalAlert) {
  const m = a.measurements ?? {};
  switch (a.vitalType) {
    case 'BLOOD_PRESSURE':
      return m.systolic != null && m.diastolic != null ? `${m.systolic}/${m.diastolic}` : '';
    case 'BLOOD_SUGAR':
      return m.sugarLevel != null ? `${m.sugarLevel} mg/dL` : '';
    case 'HEART_RATE':
      return m.bpm != null ? `${m.bpm} bpm` : '';
    case 'OXYGEN_SATURATION':
      return m.spO2 != null ? `${m.spO2}%` : '';
    case 'TEMPERATURE':
      return m.temperature != null ? `${m.temperature}°${m.temperatureUnit === 'C' ? 'C' : 'F'}` : '';
    case 'WEIGHT':
      return m.weight != null ? `${m.weight} ${m.weightUnit ?? 'kg'}` : '';
    case 'RESPIRATORY_RATE':
      return m.respiratoryRate != null ? `${m.respiratoryRate}/min` : '';
    default:
      return '';
  }
}

export function alertDirection(a: VitalAlert): 'high' | 'low' | 'check' {
  const text = (a.abnormalReasons ?? []).join(' ').toLowerCase();
  if (/exceed|above|high/.test(text)) return 'high';
  if (/below|low|under/.test(text)) return 'low';
  return 'check';
}

export function AlertBanner({ alert, onPress }: { alert: VitalAlert; onPress: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const critical = alert.alertSeverity === 'CRITICAL';
  const fg: ColorName = critical ? 'onDangerSoft' : 'onWarningSoft';
  const ago = timeAgo(alert.recordedAt);
  const title = t(`today.alert.${alertDirection(alert)}`, { vital: t(`vitals.${alert.vitalType}`) });
  const value = alertValue(alert);

  return (
    <Pressable
      appear
      onPress={onPress}
      accessibilityRole="alert"
      style={[
        styles.banner,
        critical
          ? { backgroundColor: colors.dangerSoft, borderColor: colors.dangerBorder }
          : { backgroundColor: colors.warningSoft, borderColor: colors.warningBorder },
      ]}>
      <View style={styles.bannerText}>
        <Icon name={critical ? 'error' : 'warning'} size={24} color={fg} />
        <View style={styles.flex}>
          <AppText variant="label" color={fg}>
            {value ? `${title} — ${value}` : title}
          </AppText>
          <AppText variant="small" color={fg}>
            {t('today.alert.recorded', { ago: t(`today.ago.${ago.unit}`, { count: ago.value }) })}
          </AppText>
        </View>
      </View>
      <Icon name="chevronRight" size={24} color={fg} />
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Low stock chip
// ---------------------------------------------------------------------------

export function LowStockChip({ name, daysLeft, onPress }: { name: string; daysLeft: number | null; onPress: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const text = daysLeft === null ? t('today.lowStock', { name }) : t('today.daysLeft', { name, count: daysLeft });
  return (
    <Pressable appear onPress={onPress} accessibilityRole="button" style={styles.stockChip}>
      <Icon name="warning" size={18} color="onWarningSoft" />
      <AppText variant="labelMd" color="onWarningSoft" style={styles.shrink}>
        {text}
      </AppText>
      <Icon name="chevronRight" size={18} color="onWarningSoft" />
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Quick actions
// ---------------------------------------------------------------------------

export type QuickAction = { key: string; icon: IconName; label: string; tone: 'primary' | 'accent'; onPress: () => void };

export function QuickActions({ title, actions }: { title: string; actions: QuickAction[] }) {
  const colors = useColors();
  const styles = useStyles();
  if (!actions.length) return null;
  return (
    <Appear style={styles.section}>
      <AppText variant="titleMd">{title}</AppText>
      <View style={styles.actionGrid}>
        {actions.map((a) => (
          <Pressable
            key={a.key}
            onPress={a.onPress}
            accessibilityRole="button"
            accessibilityLabel={a.label}
            style={({ pressed }) => [styles.actionTile, pressed && styles.pressed]}>
            <View
              style={[styles.actionIcon, { backgroundColor: a.tone === 'accent' ? colors.accentSoft : colors.primarySoft }]}>
              <Icon name={a.icon} size={22} color={a.tone === 'accent' ? 'onAccentSoft' : 'onPrimarySoft'} />
            </View>
            <AppText variant="labelSm" align="center" numberOfLines={2}>
              {a.label}
            </AppText>
          </Pressable>
        ))}
      </View>
    </Appear>
  );
}

const FORMS = ['tablet', 'capsule', 'syrup', 'injection', 'drops', 'ointment', 'inhaler', 'powder'] as const;
export function formKey(form?: string) {
  return (FORMS as readonly string[]).includes(form ?? '') ? (form as (typeof FORMS)[number]) : 'other';
}

// ---------------------------------------------------------------------------
// Medicines today
// ---------------------------------------------------------------------------

export function MedicinesCard({
  schedule,
  next,
  loading,
  error,
  canGive,
  giving,
  onGive,
  onOpen,
}: {
  schedule?: TodaySchedule;
  next?: DueDose;
  loading: boolean;
  error: boolean;
  canGive: boolean;
  giving: boolean;
  onGive: (dose: DueDose) => void;
  onOpen: () => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const total = schedule?.summary.totalScheduledCount ?? 0;
  const given = schedule?.summary.totalCompletedCount ?? 0;
  const nextTime = formatClock(next?.scheduledTime);

  let subtitle = '';
  if (schedule && total > 0) {
    subtitle = t('today.meds.given', { given, total });
    if (nextTime) subtitle += ` • ${t('today.meds.nextDue', { time: nextTime })}`;
  }

  return (
    <Appear style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.flex}>
          <AppText variant="titleMd">{t('today.meds.title')}</AppText>
          {subtitle ? (
            <AppText variant="small" color="textSecondary">
              {subtitle}
            </AppText>
          ) : null}
        </View>
        <Pressable onPress={onOpen} accessibilityRole="button" accessibilityLabel={t('today.seeAll')} hitSlop={8}>
          <Icon name="medicine" size={24} color="primary" />
        </Pressable>
      </View>

      {!schedule || total === 0 ? (
        <CardMessage loading={loading && !schedule} error={error && !schedule} text={t('today.meds.none')} />
      ) : (
        <>
          <ProgressBar value={given} max={total} color="primary" />
          {next ? (
            <View style={styles.innerRow}>
              <MedicineThumb name={next.name} photo={next.photo} size={56} zoom />
              <View style={styles.flex}>
                <AppText variant="label">{[next.name, next.dosage].filter(Boolean).join(' ')}</AppText>
                <AppText variant="small" color="textSecondary">
                  {[
                    t(`forms.${formKey(next.form)}`, { count: next.doseQuantity ?? 1 }),
                    next.foodTiming && next.foodTiming !== 'no_restriction'
                      ? t(`food.${next.foodTiming}`)
                      : t(`slots.${next.slot}`),
                  ].join(' • ')}
                </AppText>
              </View>
              {canGive ? (
                <Button
                  title={t('today.meds.give')}
                  fullWidth={false}
                  loading={giving}
                  onPress={() => onGive(next)}
                />
              ) : null}
            </View>
          ) : (
            <View style={styles.doneRow}>
              <Icon name="check" size={22} color="success" />
              <AppText variant="label" color="onSuccessSoft">
                {t('today.meds.allGiven')}
              </AppText>
            </View>
          )}
        </>
      )}
    </Appear>
  );
}

// ---------------------------------------------------------------------------
// Tasks today
// ---------------------------------------------------------------------------


/** Rough end of each part of the day, to decide if a task without an exact time is due yet. */
const SLOT_START: Record<string, number> = { morning: 6 * 60, afternoon: 12 * 60, evening: 17 * 60, night: 20 * 60 };

export function isDueNow(task: CareTask) {
  const at = clockToMinutes(task.exactTime) ?? (task.timeSlot ? SLOT_START[task.timeSlot] : undefined);
  if (at === undefined) return true; // "anytime"
  return at <= nowMinutes() + 60;
}

export function pendingTasks(tasks?: TodayTasks) {
  if (!tasks) return [];
  return Object.values(tasks.timeline)
    .flatMap((slot) => slot.items)
    .filter((task) => task.status === 'PENDING' || task.status === 'IN_PROGRESS')
    .sort((a, b) => (clockToMinutes(a.exactTime) ?? 9999) - (clockToMinutes(b.exactTime) ?? 9999));
}

export function TasksCard({
  tasks,
  loading,
  error,
  onSeeAll,
}: {
  tasks?: TodayTasks;
  loading: boolean;
  error: boolean;
  onSeeAll: () => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const total = (tasks?.summary.totalCount ?? 0) - (tasks?.summary.cancelledCount ?? 0);
  const done = tasks?.summary.completedCount ?? 0;
  const list = pendingTasks(tasks).slice(0, 3);

  return (
    <Appear style={styles.card}>
      <View style={styles.cardHeader}>
        <View style={styles.flex}>
          <AppText variant="titleMd">{t('today.tasks.title')}</AppText>
          {tasks && total > 0 ? (
            <AppText variant="small" color="textSecondary">
              {t('today.tasks.done', { done, total })}
            </AppText>
          ) : null}
        </View>
        <Pressable onPress={onSeeAll} accessibilityRole="link" style={styles.seeAll}>
          <AppText variant="labelMd" color="primary">
            {t('today.seeAll')}
          </AppText>
        </Pressable>
      </View>

      {!tasks || total === 0 ? (
        <CardMessage loading={loading && !tasks} error={error && !tasks} text={t('today.tasks.none')} />
      ) : (
        <>
          <ProgressBar value={done} max={total} color="success" />
          {list.length ? (
            <View>
              {list.map((task, i) => {
                const due = isDueNow(task);
                const when = formatClock(task.exactTime) ?? t(`slots.${task.timeSlot ?? 'anytime'}`);
                const who = task.assignedTo?.name ?? t('today.tasks.anyone');
                return (
                  <View key={task.id} style={[styles.taskRow, i > 0 && styles.taskDivider]}>
                    <Icon name={TASK_ICONS[task.category] ?? 'tasks'} size={20} color="primary" />
                    <View style={styles.flex}>
                      <AppText>{task.title}</AppText>
                      <AppText variant="small" color="textSecondary">
                        {when} • {who}
                      </AppText>
                    </View>
                    <Pill
                      tone={due ? 'warning' : 'muted'}
                      icon="time"
                      iconSize={14}
                      label={due ? t('today.tasks.due') : t('today.tasks.later')}
                    />
                  </View>
                );
              })}
            </View>
          ) : (
            <View style={styles.doneRow}>
              <Icon name="check" size={22} color="success" />
              <AppText variant="label" color="onSuccessSoft">
                {t('today.tasks.allDone')}
              </AppText>
            </View>
          )}
        </>
      )}
    </Appear>
  );
}

// ---------------------------------------------------------------------------
// Latest duty note / handover
// ---------------------------------------------------------------------------

export function HandoverCard({ note, onPress }: { note: CareNote; onPress: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const shift = note.shift && note.shift !== 'none' ? t(`today.note.shift.${note.shift}`) : t('today.note.latest');
  const time = formatTimeOfDay(note.createdAt);
  const author = note.author?.name;

  return (
    <CardShell onPress={onPress} label={shift}>
      <View style={styles.cardHeader}>
        <Pill tone="accent" icon="pin" label={time ? `${shift} • ${time}` : shift} />
        <Icon name="chevronRight" size={24} color="textSecondary" />
      </View>
      <AppText numberOfLines={3}>{author ? `${author}: ${note.content}` : note.content}</AppText>
    </CardShell>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    ...cardSurface(colors),
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  flex: {
    flex: 1,
  },
  shrink: {
    flexShrink: 1,
  },
  spinner: {
    alignSelf: 'flex-start',
  },
  avatar: {
    backgroundColor: colors.primarySoft,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photoPressed: {
    opacity: 0.7,
  },
  photoBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primary,
    borderWidth: 2,
    borderColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  patientRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  patientRole: {
    flexDirection: 'row',
    marginTop: Spacing.xs,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    padding: Spacing.md,
    borderRadius: Radius.md,
    borderWidth: 1,
  },
  bannerText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  stockChip: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: Spacing.xs,
    minHeight: TouchTarget.min,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.pill,
    backgroundColor: colors.warningSoft,
    borderWidth: 1,
    borderColor: colors.warningBorder,
  },
  section: {
    gap: Spacing.sm,
  },
  actionGrid: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  actionTile: {
    ...cardSurface(colors),
    flex: 1,
    minHeight: 84,
    padding: Spacing.sm,
    gap: Spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  seeAll: {
    minHeight: 36,
    justifyContent: 'center',
  },
  innerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    backgroundColor: colors.background,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radius.sm,
  },
  doneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    minHeight: TouchTarget.min,
    backgroundColor: colors.successSoft,
    borderRadius: Radius.sm,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
  },
  taskDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
}));
