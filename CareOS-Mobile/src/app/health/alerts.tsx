import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import type { VitalReading } from '@/api/health.api';
import type { VitalAlert } from '@/api/today.api';
import { useEntryMenu } from '@/components/entries/EntryMenu';
import { alertDirection, alertValue } from '@/components/home/TodayCards';
import { AppText, Button, Chip, EmptyState, ErrorState, Icon, LoadingState, Pill, Screen, ShowMore, TopBar } from '@/components/ui';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, cardSurface } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useAlerts } from '@/features/health/use-health';
import { useShowMore } from '@/hooks/use-show-more';
import { dayTime } from '@/utils/date-labels';

type Filter = 'all' | 'CRITICAL';

/** Health alerts: every abnormal reading, newest first. Tap one to see its trend. */
export default function HealthAlertsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const alerts = useAlerts(circle?.id ?? '');
  const [filter, setFilter] = useState<Filter>('all');
  const { hold, entryMenu } = useEntryMenu(96);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'));
  const header = <TopBar title={t('alerts.title')} onBack={goBack} />;
  const shownCount = (alerts.data ?? []).filter((a) => filter === 'all' || a.alertSeverity === 'CRITICAL').length;
  const page = useShowMore(shownCount, filter);

  if (alerts.isPending) {
    return (
      <Screen header={header}>
        <LoadingState />
      </Screen>
    );
  }
  if (!alerts.data) {
    return (
      <Screen header={header}>
        <ErrorState message={t(getErrorMessageKey(alerts.error))} onRetry={() => alerts.refetch()} retrying={alerts.isFetching} />
      </Screen>
    );
  }

  const all = alerts.data;
  const criticalCount = all.filter((a) => a.alertSeverity === 'CRITICAL').length;
  const shown = filter === 'all' ? all : all.filter((a) => a.alertSeverity === 'CRITICAL');

  return (
    <View style={styles.flex}>
      <Screen
        header={header}
        footer={can.recordVitals ? <Button title={t('alerts.record')} icon="add" onPress={() => router.push('/health/record')} /> : undefined}
        refreshControl={<PullRefresh refreshing={alerts.isRefetching} onRefresh={() => void alerts.refetch()} colors={[colors.primary]} />}>
        <AppText color="textSecondary">{t('alerts.intro')}</AppText>

        {all.length ? (
          <View style={styles.chips} accessibilityRole="radiogroup">
            <Chip label={t('alerts.all', { count: all.length })} selected={filter === 'all'} onPress={() => setFilter('all')} />
            <Chip
              label={t('alerts.critical', { count: criticalCount })}
              selected={filter === 'CRITICAL'}
              onPress={() => setFilter('CRITICAL')}
            />
          </View>
        ) : null}

        {shown.length ? (
          <View style={styles.list}>
            {shown.slice(0, page.count).map((a) => (
              <AlertRow key={a.id} alert={a} onHold={() => hold({ kind: 'READING', record: { ...a, isAbnormal: true } as VitalReading })} />
            ))}
          </View>
        ) : null}
        {shown.length ? (
          <ShowMore remaining={page.remaining} onPress={page.more} />
        ) : (
          <EmptyState icon="check" title={t('alerts.emptyTitle')} message={t('alerts.emptyMessage')} />
        )}
      </Screen>
      {entryMenu}
    </View>
  );
}

function AlertRow({ alert, onHold }: { alert: VitalAlert; onHold: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const critical = alert.alertSeverity === 'CRITICAL';
  const title = t(`today.alert.${alertDirection(alert)}`, { vital: t(`vitals.${alert.vitalType}`) });
  const value = alertValue(alert);

  return (
    <Pressable appear
      onPress={() => router.push({ pathname: '/health/trends', params: { type: alert.vitalType } })}
      onLongPress={onHold}
      quiet
      accessibilityHint={t('chat.hold')}
      accessibilityRole="button"
      accessibilityLabel={[title, value, dayTime(t, alert.recordedAt)].filter(Boolean).join(', ')}
      style={({ pressed }) => [styles.card, critical ? styles.critical : styles.warning, pressed && styles.pressed]}>
      <View style={[styles.iconBox, { backgroundColor: critical ? colors.dangerSoft : colors.warningSoft }]}>
        <Icon name={critical ? 'error' : 'warning'} size={26} color={critical ? 'onDangerSoft' : 'onWarningSoft'} />
      </View>
      <View style={styles.flex}>
        <AppText variant="label">{title}</AppText>
        {value ? <AppText variant="titleMd">{value}</AppText> : null}
        <AppText variant="small" color="textSecondary">
          {dayTime(t, alert.recordedAt)}
        </AppText>
      </View>
      <View style={styles.side}>
        <Pill tone={critical ? 'danger' : 'warning'} label={critical ? t('alerts.levelCritical') : t('alerts.levelHigh')} />
        <Icon name="chevronRight" size={22} color="textSecondary" />
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  list: {
    gap: Spacing.sm,
  },
  card: {
    ...cardSurface(colors),
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.md,
    borderLeftWidth: 5,
  },
  critical: {
    borderLeftColor: colors.danger,
  },
  warning: {
    borderLeftColor: colors.warning,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  side: {
    alignItems: 'flex-end',
    gap: Spacing.xs,
  },
  flex: {
    flex: 1,
  },
}));
