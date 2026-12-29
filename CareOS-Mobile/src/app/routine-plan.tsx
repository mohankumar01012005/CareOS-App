import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { PLAN_TIMES, type PlanTime, type RoutinePlan } from '@/api/routine.api';
import { TimeSheet } from '@/components/form/TimeSheet';
import { TurnOnCard } from '@/components/notifications/TurnOnCard';
import { AppText, Button, Card, Chip, ErrorState, Icon, LoadingState, Notice, SaveError, Screen, TopBar, useFormReload } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, TouchTarget } from '@/constants/theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useRoutineRemindersOn } from '@/features/notifications/reminders';
import { routineIcon, USUAL_PLAN } from '@/features/routine/routine';
import { canMark } from '@/features/routine/with-patient';
import { useRoutineDay, useSaveRoutinePlan } from '@/features/routine/use-routine';
import { makeStyles } from '@/hooks/use-theme';
import { useSettingsStore } from '@/store/settings-store';
import { formatClock } from '@/utils/time';

const HOURS = [0, 2, 3, 4];
const GLASSES = [0, 4, 6, 8, 10, 12];

/** When the phones of the family remind softly, and whether this phone does. */
export default function RoutinePlanScreen() {
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const day = useRoutineDay(circleId);
  const { formKey, reload } = useFormReload(day.refetch);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/routine'));
  const header = <TopBar title={t('routine.reminders')} onBack={goBack} />;

  if (day.data) return <PlanForm key={formKey} header={header} circleId={circleId} plan={day.data.plan} canEdit={can.planRoutine} onReload={reload} onSaved={goBack} />;
  return (
    <Screen header={header}>
      {day.isPending ? <LoadingState /> : <ErrorState message={t(getErrorMessageKey(day.error))} onRetry={() => day.refetch()} retrying={day.isFetching} />}
    </Screen>
  );
}

function PlanForm({ header, circleId, plan: saved, canEdit, onReload, onSaved }: { header: ReactNode; circleId: string; plan: RoutinePlan; canEdit: boolean; onReload: () => Promise<unknown>; onSaved: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle } = useActiveCircle();
  const save = useSaveRoutinePlan(circleId);
  const on = useRoutineRemindersOn();
  const setOn = useSettingsStore((s) => s.setRoutineReminders);
  // Kept from when the form opened: a live update must not change what is being chosen.
  const [draft, setPlan] = useState(saved);
  const plan = canEdit ? draft : saved;
  const [picking, setPicking] = useState<PlanTime | null>(null);

  const label = (key: PlanTime) => (key === 'WALK' ? t('routine.kinds.WALK') : key === 'SLEEP' ? t('routine.bedtime') : t(`routine.meals.${key}`));
  const icon = (key: PlanTime) => (key === 'WALK' ? 'walk' : key === 'SLEEP' ? 'night' : routineIcon({ kind: 'MEAL', what: key }));
  const chips = (values: number[], value: number, text: (n: number) => string, onPick: (n: number) => void) => (
    <View style={styles.wrap}>
      {(canEdit ? values : [value]).map((n) => (
        <Chip key={n} label={text(n)} selected={value === n} onPress={canEdit ? () => onPick(n) : undefined} />
      ))}
    </View>
  );
  const hours = (n: number) => (n ? t('routine.every', { n }) : t('more.off'));

  return (
    <Screen
      header={header}
      footer={
        canEdit ? (
          <>
            <SaveError error={save.error} onReload={onReload} />
            <Button title={t('common.save')} icon="check" loading={save.isPending} onPress={() => save.mutate(plan, { onSuccess: onSaved })} />
          </>
        ) : undefined
      }>
      <AppText color="textSecondary">{t('routine.remindersHelp')}</AppText>
      <TurnOnCard always />
      <Card style={styles.card}>
        <AppText variant="label">{t('routine.onPhone')}</AppText>
        {canMark(circle) ? (
          <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel={t('routine.onPhone')}>
            <Chip label={t('more.on')} selected={on} onPress={() => setOn(true)} />
            <Chip label={t('more.off')} selected={!on} onPress={() => setOn(false)} />
          </View>
        ) : null}
        <AppText variant="small" color="textSecondary">
          {t('with.ringOnly')}
        </AppText>
      </Card>

      {canEdit ? (
        <Button title={t('routine.usual')} icon="time" variant="secondary" onPress={() => setPlan((p) => ({ ...p, ...USUAL_PLAN }))} />
      ) : (
        <Notice tone="info" icon="lock" message={t('routine.readOnly')} />
      )}

      <Card style={styles.card}>
        {PLAN_TIMES.map((key) => {
          const time = formatClock(plan.times[key]) ?? t('more.off');
          return (
            <Pressable key={key} disabled={!canEdit} onPress={() => setPicking(key)} accessibilityRole="button" accessibilityLabel={`${label(key)}, ${time}`} style={styles.row}>
              <Icon name={icon(key)} size={24} color="primary" />
              <AppText style={styles.flex}>{label(key)}</AppText>
              <AppText variant="label" color={plan.times[key] ? 'primary' : 'textSecondary'}>
                {time}
              </AppText>
              {canEdit ? <Icon name="chevronRight" size={22} color="textSecondary" /> : null}
            </Pressable>
          );
        })}
      </Card>

      <Card style={styles.card}>
        <AppText variant="label">{t('routine.waterEvery')}</AppText>
        {chips(HOURS, plan.waterEvery, hours, (waterEvery) => setPlan((p) => ({ ...p, waterEvery })))}
        <AppText variant="label">{t('routine.toiletEvery')}</AppText>
        {chips(HOURS, plan.toiletEvery, hours, (toiletEvery) => setPlan((p) => ({ ...p, toiletEvery })))}
        <AppText variant="small" color="textSecondary">
          {t('routine.dayOnly')}
        </AppText>
      </Card>

      <Card style={styles.card}>
        <AppText variant="label">{t('routine.goal')}</AppText>
        {chips(GLASSES, plan.waterGoal, (n) => (n ? String(n) : t('routine.noGoal')), (waterGoal) => setPlan((p) => ({ ...p, waterGoal })))}
        <AppText variant="small" color="textSecondary">
          {t('routine.goalHelp')}
        </AppText>
      </Card>

      <TimeSheet
        key={picking ?? 'none'}
        visible={!!picking}
        value={picking ? plan.times[picking] : null}
        clearLabel={t('routine.noReminder')}
        onClose={() => setPicking(null)}
        onPick={(time) => {
          if (picking) setPlan((p) => ({ ...p, times: { ...p.times, [picking]: time } }));
          setPicking(null);
        }}
      />
    </Screen>
  );
}

const useStyles = makeStyles(() => ({
  flex: { flex: 1 },
  card: { gap: Spacing.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: TouchTarget.min },
}));
