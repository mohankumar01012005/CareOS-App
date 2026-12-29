import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import type { VitalReading } from '@/api/health.api';
import { EntryButtons } from '@/components/entries/EntryButtons';
import { AppText, Button, ErrorState, LoadingState, Pill, Screen, TopBar } from '@/components/ui';
import { Spacing, cardSurface } from '@/constants/theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { directionFromReasons, formatReading, isVitalTab, normalBand, severityStyle, SUGAR_CONTEXTS, UNITS } from '@/features/health/labels';
import { useBaseline, useReading } from '@/features/health/use-health';
import { makeStyles } from '@/hooks/use-theme';
import { dayTime } from '@/utils/date-labels';

/** One health reading on its own page: the numbers, whether they are normal, when and by whom. */
export default function ReadingScreen() {
  const { t } = useTranslation();
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const circleId = useActiveCircle().circle?.id ?? '';
  const reading = useReading(circleId, id);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/health/trends'));

  let body;
  if (reading.data) {
    const { data } = reading;
    body = (
      <>
        <Details circleId={circleId} reading={data} />
        {isVitalTab(data.vitalType) ? (
          <Button
            title={t('health.trendsTitle')}
            icon="trend"
            onPress={() => router.push({ pathname: '/health/trends', params: { type: data.vitalType } })}
          />
        ) : null}
        <EntryButtons entry={{ kind: 'READING', record: data }} onRemoved={goBack} />
      </>
    );
  } else if (reading.isError) {
    body = <ErrorState message={t(getErrorMessageKey(reading.error))} onRetry={() => reading.refetch()} retrying={reading.isFetching} />;
  } else {
    body = <LoadingState />;
  }
  return <Screen header={<TopBar title={t('chat.share.kinds.READING')} onBack={goBack} />}>{body}</Screen>;
}

function Details({ circleId, reading }: { circleId: string; reading: VitalReading }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const baseline = useBaseline(circleId).data;
  const { vitalType: type, measurements: m, recordedBy, notes } = reading;
  const { tone, icon, key } = severityStyle(reading.alertSeverity, directionFromReasons(reading.abnormalReasons));
  const band = isVitalTab(type) ? normalBand(type, baseline) : null;
  const when = dayTime(t, reading.recordedAt);
  const unit = UNITS[type];
  const meal = SUGAR_CONTEXTS.find((c) => c === m.mealContext);

  return (
    <View style={styles.card}>
      <AppText variant="titleMd">{t(`vitals.${type}`)}</AppText>
      <View style={styles.value}>
        <AppText variant="display">{formatReading(type, m)}</AppText>
        {unit ? <AppText color="textSecondary">{unit}</AppText> : null}
        <Pill tone={tone} icon={icon} label={t(`health.status.${key}`)} />
      </View>
      {band ? <AppText color="textSecondary">{t('health.normalRange', { range: `${band[0]}–${band[1]}` })}</AppText> : null}
      {type === 'BLOOD_PRESSURE' && m.pulse ? <AppText>{`${t('health.fields.pulse')}: ${m.pulse}`}</AppText> : null}
      {type === 'BLOOD_SUGAR' && meal ? <AppText>{t(`health.meal.${meal}`)}</AppText> : null}
      {notes ? <AppText>{notes}</AppText> : null}
      <AppText color="textSecondary">{recordedBy?.name ? t('health.whenBy', { when, name: recordedBy.name }) : when}</AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: { ...cardSurface(colors), gap: Spacing.md, padding: Spacing.lg },
  value: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
}));
