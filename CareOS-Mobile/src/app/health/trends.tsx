import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import type { Measurements, TrendPoint } from '@/api/health.api';
import { useEntryMenu } from '@/components/entries/EntryMenu';
import { TrendChart } from '@/components/health/TrendChart';
import { AppText, Button, EmptyState, ErrorState, LoadingState, Pill, Screen, TopBar } from '@/components/ui';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import {
  UNITS,
  VITAL_TABS,
  directionFromReasons,
  formatReading,
  isVitalTab,
  mainValue,
  normalBand,
  severityStyle,
  type VitalTab,
} from '@/features/health/labels';
import { useMyEntries } from '@/features/outbox/store';
import { useBaseline, useRecentVitals, useTrends } from '@/features/health/use-health';
import { dayLabel, dayTime, shortDate } from '@/utils/date-labels';
import { formatTimeOfDay, localDateString } from '@/utils/time';

const RANGES = [7, 30] as const;

/** Trend chart with the patient's normal range, min / average / max and recent readings (kit screen 9). */
export default function HealthTrendsScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ type?: string }>();
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';

  const [type, setType] = useState<VitalTab>(isVitalTab(params.type) ? params.type : 'BLOOD_PRESSURE');
  const [days, setDays] = useState<(typeof RANGES)[number]>(7);
  const trends = useTrends(circleId, type, days);
  const recent = useRecentVitals(circleId, type);
  const baseline = useBaseline(circleId);
  const { hold, entryMenu } = useEntryMenu(96);
  const waiting = new Set(useMyEntries(circleId).map((e) => e.id));

  const points = (trends.data?.points ?? []).filter((p) => mainValue(type, p.measurements) !== null);
  const band = normalBand(type, baseline.data);
  const unit = UNITS[type];

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'));
  const header = (
    <TopBar
      title={t('health.trendsTitle')}
      onBack={goBack}
      right={
        <Pressable onPress={() => router.push('/health/brief')} accessibilityRole="link" hitSlop={8} style={styles.headerLink}>
          <AppText variant="labelMd" color="primary">
            {t('health.briefLink')}
          </AppText>
        </Pressable>
      }
    />
  );

  let chart;
  if (trends.isPending) {
    chart = <LoadingState />;
  } else if (trends.isError && !trends.data) {
    chart = <ErrorState message={t(getErrorMessageKey(trends.error))} onRetry={() => trends.refetch()} retrying={trends.isFetching} />;
  } else if (!points.length) {
    chart = <EmptyState icon="trend" title={t('health.empty.title')} message={t('health.empty.message', { days })} />;
  } else {
    const stats = statsFor(type, points);
    chart = (
      <Appear style={styles.card}>
        <View style={styles.cardHead}>
          <AppText variant="titleMd" style={styles.flex}>
            {t(`health.chartTitle.${type}`)}
          </AppText>
          {band ? <Pill tone="success" icon="verified" label={t('health.normalRange', { range: `${band[0]}–${band[1]}` })} iconSize={14} /> : null}
        </View>
        <TrendChart
          key={`${circleId}-${type}-${days}`}
          points={points.map((p) => {
            const value = mainValue(type, p.measurements)!;
            const status = severityStyle(p.alertSeverity, band && value < band[0] ? 'low' : 'high');
            const reading = formatReading(type, p.measurements);
            return {
              at: new Date(p.recordedAt).getTime(),
              value,
              value2: type === 'BLOOD_PRESSURE' ? (p.measurements.diastolic ?? null) : null,
              abnormal: p.isAbnormal,
              reading: unit ? `${reading} ${unit}` : reading,
              when: dayTime(t, p.recordedAt),
              status: { tone: status.tone, icon: status.icon, label: t(`health.status.${status.key}`) },
            };
          })}
          band={band}
          xLabels={xLabels(t, points)}
          accessibilityLabel={t('health.chartA11y', {
            name: t(`health.typeName.${type}`),
            count: points.length,
            days,
            abnormal: trends.data?.abnormalCount ?? 0,
          })}
        />
        <AppText variant="small" color="textSecondary">
          {t(type === 'BLOOD_PRESSURE' ? 'health.bpLegend' : 'health.chartLegend')}
        </AppText>
        <View style={styles.stats}>
          <Stat label={t('health.min')} value={stats.min} />
          <Stat label={t('health.avg')} value={stats.avg} divider />
          <Stat label={t('health.max')} value={stats.max} danger={stats.maxAbnormal} />
        </View>
        {band && can.editBaseline ? (
          <Button title={t('ranges.change')} icon="edit" variant="secondary" onPress={() => router.push('/health/ranges')} />
        ) : null}
      </Appear>
    );
  }

  return (
    <View style={styles.flex}>
      <Screen
        header={header}
        gap={Spacing.lg}
        refreshControl={
          <PullRefresh
            refreshing={trends.isRefetching || recent.isRefetching}
            onRefresh={() => void Promise.all([trends.refetch(), recent.refetch()])}
            colors={[colors.primary]}
          />
        }
        footer={
          can.recordVitals ? (
            <Button
              title={t('health.recordButton')}
              icon="add"
              onPress={() => router.push({ pathname: '/health/record', params: { type } })}
            />
          ) : undefined
        }>
        <ScrollView horizontal style={{ flexGrow: 0 }} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs} accessibilityRole="tablist">
          {VITAL_TABS.map((v) => {
            const on = v === type;
            return (
              <Pressable
                key={v}
                onPress={() => setType(v)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[styles.tab, on && styles.tabOn]}>
                <AppText variant="labelMd" color={on ? 'onPrimary' : 'text'}>
                  {t(`health.typeName.${v}`)}
                </AppText>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.segment}>
          {RANGES.map((d) => {
            const on = d === days;
            return (
              <Pressable
                key={d}
                onPress={() => setDays(d)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[styles.segmentItem, on && styles.tabOn]}>
                <AppText variant="labelMd" color={on ? 'onPrimary' : 'textSecondary'}>
                  {t('health.lastDays', { count: d })}
                </AppText>
              </Pressable>
            );
          })}
        </View>

        {chart}

        {recent.data?.length ? (
          <View style={styles.section}>
            <AppText variant="titleMd" accessibilityRole="header">
              {t('health.recent')}
            </AppText>
            <View style={styles.list}>
              {recent.data.map((r, i) => {
                const style = severityStyle(r.alertSeverity, directionFromReasons(r.abnormalReasons));
                const by = r.recordedBy?.name?.split(' ')[0];
                const when = dayTime(t, r.recordedAt);
                return (
                  <Pressable
                    key={r.id}
                    quiet
                    disabled={waiting.has(r.id)}
                    onPress={() => router.push({ pathname: '/health/reading/[id]', params: { id: r.id } })}
                    accessibilityRole="button"
                    onLongPress={waiting.has(r.id) ? undefined : () => hold({ kind: 'READING', record: r })}
                    accessibilityHint={t('chat.hold')}
                    style={[styles.row, i > 0 && styles.rowDivider]}>
                    <View style={styles.flex}>
                      <AppText variant="titleMd" style={styles.num}>
                        {formatReading(r.vitalType, r.measurements)}
                        {unit ? <AppText variant="small" color="textSecondary">{` ${unit}`}</AppText> : null}
                      </AppText>
                      <AppText variant="small" color="textSecondary">
                        {by ? t('health.whenBy', { when, name: by }) : when}
                      </AppText>
                    </View>
                    <Pill tone={style.tone} icon={style.icon} label={t(`health.status.${style.key}`)} />
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : null}
      </Screen>
      {entryMenu}
    </View>
  );
}

function Stat({ label, value, divider, danger }: { label: string; value: string; divider?: boolean; danger?: boolean }) {
  const styles = useStyles();
  return (
    <View style={[styles.stat, divider && styles.statDivider]}>
      <AppText variant="small" color="textSecondary" align="center">
        {label}
      </AppText>
      <AppText variant="titleMd" color={danger ? 'danger' : 'text'} align="center" style={styles.num}>
        {value}
      </AppText>
    </View>
  );
}

/** Start, middle and end of the chart ("9 Dec … Today"), or clock times when it is all one day. */
function xLabels(t: Parameters<typeof dayLabel>[0], points: TrendPoint[]) {
  const times = points.map((p) => new Date(p.recordedAt).getTime());
  const first = Math.min(...times);
  const last = Math.max(...times);
  const day = (ms: number) => localDateString(new Date(ms));
  if (day(first) === day(last)) return [...new Set([first, last].map((ms) => formatTimeOfDay(new Date(ms).toISOString()) ?? ''))];
  const label = (ms: number) => (day(ms) === localDateString() ? t('dates.today') : shortDate(t, day(ms)));
  return [...new Set([first, (first + last) / 2, last].map(label))];
}

function statsFor(type: VitalTab, points: TrendPoint[]) {
  const pick = (key: keyof Measurements) => points.map((p) => p.measurements[key]).filter((v): v is number => typeof v === 'number');
  const fmt = (n: number) => (type === 'TEMPERATURE' || type === 'WEIGHT' ? (Math.round(n * 10) / 10).toString() : Math.round(n).toString());
  const agg = (vals: number[]) => ({
    min: Math.min(...vals),
    max: Math.max(...vals),
    avg: vals.reduce((a, b) => a + b, 0) / vals.length,
  });
  const maxAbnormal = points.some((p) => p.isAbnormal);
  if (type === 'BLOOD_PRESSURE') {
    const s = agg(pick('systolic'));
    const d = agg(pick('diastolic'));
    return { min: `${fmt(s.min)}/${fmt(d.min)}`, avg: `${fmt(s.avg)}/${fmt(d.avg)}`, max: `${fmt(s.max)}/${fmt(d.max)}`, maxAbnormal };
  }
  const key: keyof Measurements = { BLOOD_SUGAR: 'sugarLevel', OXYGEN_SATURATION: 'spO2', TEMPERATURE: 'temperature', WEIGHT: 'weight' }[type] as keyof Measurements;
  const a = agg(pick(key));
  const suffix = type === 'OXYGEN_SATURATION' ? '%' : '';
  return { min: fmt(a.min) + suffix, avg: fmt(a.avg) + suffix, max: fmt(a.max) + suffix, maxAbnormal };
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  headerLink: {
    minHeight: TouchTarget.min,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xs,
  },
  tabs: {
    gap: Spacing.sm,
  },
  tab: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  tabOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  segment: {
    flexDirection: 'row',
    gap: Spacing.xs,
    padding: Spacing.xs,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radius.md,
  },
  segmentItem: {
    flex: 1,
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
  },
  card: {
    ...cardSurface(colors),
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  stats: {
    flexDirection: 'row',
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  stat: {
    flex: 1,
    paddingHorizontal: Spacing.xs,
  },
  statDivider: {
    borderLeftWidth: 1,
    borderRightWidth: 1,
    borderColor: colors.border,
  },
  num: {
    fontVariant: ['tabular-nums'],
  },
  section: {
    gap: Spacing.sm,
  },
  list: {
    ...cardSurface(colors),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  rowDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
}));
