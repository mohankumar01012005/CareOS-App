import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { CheckIns } from '@/api/checkin.api';
import { getErrorMessageKey } from '@/api/errors';
import { CheckInCard } from '@/components/checkin/CheckInCard';
import { CheckInStatus, usePatientName } from '@/components/checkin/CheckInStatus';
import { AppText, Card, Chip, EmptyState, ErrorState, Icon, LoadingState, Notice, SaveError, Screen, TopBar } from '@/components/ui';
import { Spacing, TouchTarget } from '@/constants/theme';
import { FEELING_ICON, statusTone } from '@/features/checkin/checkin';
import { useCheckIns, useSaveCheckInPlan } from '@/features/checkin/use-checkin';
import { useActiveCircle } from '@/features/circles/use-circles';
import { makeStyles } from '@/hooks/use-theme';
import { dayTime } from '@/utils/date-labels';
import { formatClock } from '@/utils/time';

const TIMES = ['08:00', '09:00', '10:00', '11:00', '12:00'];

/** "I am OK today": the last 7 days, and until when the family wants to hear something. The patient taps here too. */
export default function CheckInScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const name = usePatientName();
  const list = useCheckIns(circleId);
  const { data } = list;
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  return (
    <Screen header={<TopBar title={t('checkin.title')} onBack={goBack} />}>
      {can.tellFamily ? <CheckInCard circleId={circleId} page /> : <CheckInStatus circleId={circleId} page />}
      {!data ? (
        list.isPending ? (
          <LoadingState />
        ) : (
          <ErrorState message={t(getErrorMessageKey(list.error))} onRetry={() => list.refetch()} retrying={list.isFetching} />
        )
      ) : (
        <>
          {data.hasPatient ? null : <Notice tone="info" message={t('checkin.noPatient', { name })} />}
          <PlanCard circleId={circleId} plan={data.plan} canEdit={can.planCheckIn} self={can.tellFamily} name={name} onReload={list.refetch} />
          <AppText variant="heading" accessibilityRole="header">
            {t('checkin.history')}
          </AppText>
          {data.entries.length ? (
            <Card style={styles.card}>
              {data.entries.map((entry) => (
                <View key={entry.id} style={styles.row} accessible>
                  <Icon name={FEELING_ICON[entry.feeling]} size={26} color={statusTone({ kind: 'said', entry }).fg} />
                  <View style={styles.flex}>
                    <AppText variant="label">{t(can.tellFamily ? `checkin.feelings.${entry.feeling}` : `checkin.said.${entry.feeling}`, { name })}</AppText>
                    <AppText variant="small" color="textSecondary">
                      {[dayTime(t, entry.at), entry.waiting ? t('outbox.waiting') : null].filter(Boolean).join(' • ')}
                    </AppText>
                  </View>
                </View>
              ))}
            </Card>
          ) : (
            <EmptyState icon="thumbUp" title={t('checkin.empty')} message={t('checkin.emptyHelp', { name })} />
          )}
        </>
      )}
    </Screen>
  );
}

/** One tap saves: on or off, and the time. */
function PlanCard({ circleId, plan, canEdit, self, name, onReload }: { circleId: string; plan: CheckIns['plan']; canEdit: boolean; self: boolean; name: string; onReload: () => Promise<unknown> }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const save = useSaveCheckInPlan(circleId);
  // Shows the choice at once, also while it is being saved.
  const { on, time } = save.isPending ? save.variables : plan;
  const times = TIMES.includes(time) ? TIMES : [...TIMES, time].sort();
  const change = (next: Partial<CheckIns['plan']>) => {
    if (!save.isPending) save.mutate({ ...plan, ...next });
  };

  return (
    <Card style={styles.card}>
      <AppText variant="label">{t('checkin.alert')}</AppText>
      <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel={t('checkin.alert')}>
        {canEdit ? (
          <>
            <Chip label={t('more.on')} selected={on} onPress={() => change({ on: true })} />
            <Chip label={t('more.off')} selected={!on} onPress={() => change({ on: false })} />
          </>
        ) : (
          <Chip label={on ? (formatClock(time) ?? '') : t('more.off')} selected />
        )}
      </View>
      {on && canEdit ? (
        <>
          <AppText variant="label">{t('checkin.byTime')}</AppText>
          <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel={t('checkin.byTime')}>
            {times.map((value) => (
              <Chip key={value} label={formatClock(value) ?? value} selected={value === time} onPress={() => change({ time: value })} />
            ))}
          </View>
        </>
      ) : null}
      <SaveError error={save.error} onReload={async () => {
        await onReload();
        save.reset();
      }} />
      <AppText variant="small" color="textSecondary">
        {t(self ? 'checkin.alertHelpSelf' : 'checkin.alertHelp', { name })}
      </AppText>
    </Card>
  );
}

const useStyles = makeStyles(() => ({
  flex: { flex: 1 },
  card: { gap: Spacing.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: Spacing.md, minHeight: TouchTarget.min },
}));
