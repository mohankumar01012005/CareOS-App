import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { HOW, type RoutineEntry } from '@/api/routine.api';
import { TimeSheet } from '@/components/form/TimeSheet';
import { RoutineCard } from '@/components/routine/RoutineButtons';
import { WithPatientCard } from '@/components/routine/WithPatient';
import { AppText, BottomSheet, Button, Chip, EmptyState, ErrorState, Icon, LoadingState, Notice, Screen, TopBar, useConfirm } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { howLabel, mealsOf, planIsOff, routineIcon, routineLabel, sleepOf } from '@/features/routine/routine';
import { canMark } from '@/features/routine/with-patient';
import { useChangeRoutine, useDeleteRoutine, useMark, useRoutineDay } from '@/features/routine/use-routine';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useSessionStore } from '@/store/session-store';
import { dayLabel } from '@/utils/date-labels';
import { addDays, formatClock, formatTimeOfDay, localDateString, toLocalDate } from '@/utils/time';

/** Food, water and daily routine of one day: mark with one tap, and see or correct what was marked. */
export default function RoutineScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const today = localDateString();
  const [date, setDate] = useState(today);
  const [opened, setOpened] = useState<RoutineEntry | null>(null);
  const query = useRoutineDay(circleId, date);
  const day = query.data;
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/more'));
  const move = (days: number) => setDate(addDays(days, toLocalDate(date)));
  const sleep = sleepOf(day, 0);
  const isToday = date === today;
  const mayMark = canMark(circle);

  return (
    <Screen
      header={<TopBar title={t('routine.title')} onBack={goBack} />}
      refreshControl={<PullRefresh refreshing={query.isRefetching} onRefresh={() => void query.refetch()} colors={[colors.primary]} />}
      footer={<Button title={t('routine.reminders')} icon="bell" variant="secondary" onPress={() => router.push('/routine-plan')} />}>
      <View style={styles.line}>
        <Arrow icon="back" label={t('routine.prevDay')} onPress={() => move(-1)} />
        <AppText variant="heading" align="center" style={styles.flex}>
          {dayLabel(t, date)}
        </AppText>
        <Arrow icon="forward" label={t('routine.nextDay')} disabled={date >= today} onPress={() => move(1)} />
      </View>

      {isToday && mayMark ? <RoutineCard circleId={circleId} page /> : null}
      {isToday && mayMark ? <Others circleId={circleId} /> : null}
      {isToday ? <WithPatientCard /> : null}

      {day ? (
        <>
          <AppText variant="titleMd">{t('routine.list')}</AppText>
          {!isToday && sleep.minutes ? (
            <AppText color="textSecondary">{t('routine.slept', { h: Math.floor(sleep.minutes / 60), m: sleep.minutes % 60 })}</AppText>
          ) : null}
          {day.entries.length ? (
            <View style={styles.list}>
              {[...day.entries].reverse().map((e, i) => (
                <EntryRow key={e.id} entry={e} divider={i > 0} onPress={() => (e.waiting ? router.push('/waiting') : setOpened(e))} />
              ))}
            </View>
          ) : (
            <EmptyState icon="meals" title={t('routine.emptyTitle')} message={t(isToday && mayMark ? 'routine.emptyToday' : 'routine.emptyDay')} />
          )}
          {isToday && can.planRoutine && planIsOff(day.plan) ? <Notice tone="info" icon="bell" message={t('routine.noReminders')} /> : null}
        </>
      ) : query.isPending ? (
        <LoadingState />
      ) : (
        <ErrorState message={t(getErrorMessageKey(query.error))} onRetry={() => query.refetch()} retrying={query.isFetching} />
      )}

      {opened ? <EntrySheet key={opened.id} circleId={circleId} entry={day?.entries.find((e) => e.id === opened.id) ?? opened} onClose={() => setOpened(null)} /> : null}
    </Screen>
  );
}

/** A meal or sleep that is not of this time of the day: lunch marked at 5 PM. */
function Others({ circleId }: { circleId: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { data: day } = useRoutineDay(circleId);
  const { mark, message, failed, undo } = useMark(circleId);
  return (
    <View style={styles.others}>
      <AppText variant="labelMd">{t('routine.others')}</AppText>
      <View style={styles.wrap}>
        {mealsOf(day).map(({ meal, entry }) => {
          const done = !!entry && meal !== 'SNACK';
          return <Chip key={meal} label={t(`routine.meals.${meal}`)} icon={routineIcon({ kind: 'MEAL', what: meal })} selected={done} onPress={() => (done ? undefined : void mark({ kind: 'MEAL', what: meal }))} />;
        })}
        {(['START', 'END'] as const).map((what) => (
          <Chip key={what} label={routineLabel(t, { kind: 'SLEEP', what })} icon={routineIcon({ kind: 'SLEEP', what })} onPress={() => void mark({ kind: 'SLEEP', what })} />
        ))}
      </View>
      {message ? (
        <View style={styles.line} accessibilityLiveRegion="polite">
          <AppText variant="label" color={failed ? 'danger' : 'success'} style={styles.flex}>
            {message}
          </AppText>
          {undo ? <Button title={t('common.undo')} variant="ghost" onPress={() => void undo()} /> : null}
        </View>
      ) : null}
    </View>
  );
}

function EntryRow({ entry, divider, onPress }: { entry: RoutineEntry; divider: boolean; onPress: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const me = useSessionStore((s) => s.user?.id);
  const label = [routineLabel(t, entry), entry.how && howLabel(t, entry.how)].filter(Boolean).join(' • ');
  const line = [formatTimeOfDay(entry.at), entry.by?.id === me ? t('tasks.me') : entry.by?.name, entry.waiting && t('outbox.waiting')].filter(Boolean).join(' • ');
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`${label}, ${line}`} style={[styles.entry, divider && styles.divider]}>
      <Icon name={routineIcon(entry)} size={24} color="primary" />
      <View style={styles.flex}>
        <AppText variant="label">{label}</AppText>
        <AppText variant="small" color="textSecondary">
          {line}
        </AppText>
      </View>
      <Icon name={entry.waiting ? 'time' : 'chevronRight'} size={22} color={entry.waiting ? 'warning' : 'textSecondary'} />
    </Pressable>
  );
}

/** How much, how long…, another time, or delete. Only for who is with the patient: caretakers, and who marked it. */
function EntrySheet({ circleId, entry, onClose }: { circleId: string; entry: RoutineEntry; onClose: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle, role } = useActiveCircle();
  const me = useSessionStore((s) => s.user?.id);
  const change = useChangeRoutine(circleId);
  const remove = useDeleteRoutine(circleId);
  const { ask, confirmDialog } = useConfirm();
  const [picking, setPicking] = useState(false);
  const mayChange = canMark(circle) && (role === 'MAIN_CARETAKER' || role === 'SUB_CARETAKER' || entry.by?.id === me);
  const choices = entry.kind === 'SLEEP' && entry.what === 'START' ? [] : HOW[entry.kind];
  const shownHow = change.isPending && change.variables.how !== undefined ? change.variables.how : entry.how;
  const at = new Date(entry.at);
  const clock = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
  const error = change.error ?? remove.error;

  const setTime = (time: string | null) => {
    setPicking(false);
    if (!time) return;
    const [hour, minute] = time.split(':').map(Number);
    const day = toLocalDate(entry.date);
    change.mutate({ id: entry.id, at: new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute).toISOString() });
  };

  return (
    <>
      <BottomSheet visible={!picking} title={routineLabel(t, entry)} onClose={onClose}>
        <AppText color="textSecondary">{[formatClock(clock), entry.by?.name].filter(Boolean).join(' • ')}</AppText>
        {choices.length && mayChange ? (
          <>
            <AppText variant="labelMd">{t(`routine.ask.${entry.kind as 'MEAL'}`)}</AppText>
            <View style={styles.wrap}>
              {choices.map((how) => (
                <Chip key={how} label={howLabel(t, how)} selected={shownHow === how} onPress={() => change.mutate({ id: entry.id, how: shownHow === how ? null : how })} />
              ))}
            </View>
          </>
        ) : null}
        {error ? <Notice tone="danger" message={t(getErrorMessageKey(error))} /> : null}
        {mayChange ? (
          <>
            <Button title={t('routine.changeTime')} icon="time" variant="secondary" onPress={() => setPicking(true)} />
            <Button
              title={t('expenses.deletePayment')}
              icon="delete"
              variant="dangerSoft"
              loading={remove.isPending}
              onPress={() =>
                ask({
                  icon: 'delete',
                  title: t('expenses.deleteTitle'),
                  message: t('routine.deleteConfirm'),
                  confirmLabel: t('expenses.deletePayment'),
                  onConfirm: () => remove.mutate(entry.id, { onSuccess: onClose }),
                })
              }
            />
          </>
        ) : null}
        <Button title={t('common.done')} icon="check" onPress={onClose} />
        {confirmDialog}
      </BottomSheet>
      <TimeSheet key={clock} visible={picking} value={clock} allDay onClose={() => setPicking(false)} onPick={setTime} />
    </>
  );
}

function Arrow({ icon, label, disabled = false, onPress }: { icon: 'back' | 'forward'; label: string; disabled?: boolean; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityState={{ disabled }} accessibilityLabel={label} style={[styles.arrow, disabled && styles.off]}>
      <Icon name={icon} size={24} color="primary" />
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  line: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  arrow: { width: TouchTarget.min, height: TouchTarget.min, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.35 },
  others: { gap: Spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  list: { ...cardSurface(colors), overflow: 'hidden' },
  entry: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: 64, paddingHorizontal: Spacing.lg, paddingVertical: Spacing.sm },
  divider: { borderTopWidth: 1, borderTopColor: colors.border },
}));
