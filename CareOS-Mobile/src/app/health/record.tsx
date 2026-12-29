import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, ScrollView, View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { SYMPTOM_CATEGORIES, type MealContext, type Measurements, type SymptomCategory, type SymptomSeverity } from '@/api/health.api';
import { NumberPad } from '@/components/health/NumberPad';
import { usePadInput, ValueBoxes, type PadField } from '@/components/health/PadInput';
import { AppText, Button, Chip, Icon, type IconName, Notice, Screen, Toast, TopBar } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget, type ColorName, cardSurface } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import {
  FIELDS,
  SEVERITIES,
  SINCE_OPTIONS,
  SUGAR_CONTEXTS,
  VITAL_TABS,
  classify,
  directionFromReasons,
  formatReading,
  isVitalTab,
  severityStyle,
  type Level,
  type SinceKey,
  type VitalTab,
} from '@/features/health/labels';
import { useBaseline, useRecordHealth, useUpdateReading } from '@/features/health/use-health';

function readValues(values?: string): Measurements | undefined {
  try {
    return values ? (JSON.parse(values) as Measurements) : undefined;
  } catch {
    return undefined;
  }
}

/** Record BP / sugar / oxygen / temperature / weight with a big number pad, plus symptoms (kit screen 8). With `id` and `values` it changes that reading. */
export default function RecordReadingScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ type?: string; id?: string; values?: string }>();
  const [start] = useState(() => readValues(params.values));
  const changing = params.id && start ? params.id : null;
  const { circle, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const patient = (circle?.careRecipient?.fullName ?? circle?.name ?? '').split(' ')[0];
  const baseline = useBaseline(circleId);
  const record = useRecordHealth(circleId);
  const update = useUpdateReading(circleId);

  const [type, setType] = useState<VitalTab>(isVitalTab(params.type) ? params.type : 'BLOOD_PRESSURE');
  const [mealContext, setMealContext] = useState<MealContext>(start?.mealContext ?? 'FASTING');
  const [symptoms, setSymptoms] = useState<SymptomCategory[]>([]);
  const [severity, setSeverity] = useState<SymptomSeverity>('MILD');
  const [since, setSince] = useState<SinceKey>('now');
  const [toast, setToast] = useState<{ message: string; icon: IconName; trends?: boolean } | null>(null);
  const closeToast = useCallback(() => setToast(null), []);

  const fields: PadField[] = useMemo(
    () => FIELDS[type].map((f) => ({ ...f, label: t(`health.fields.${f.key}`) })),
    [type, t],
  );
  const pad = usePadInput(fields, start);
  const m = type === 'BLOOD_SUGAR' ? { ...pad.measurements, mealContext } : pad.measurements;
  const required = type === 'BLOOD_PRESSURE' ? (['systolic', 'diastolic'] as const) : [fields[0].key];
  const complete = required.every((k) => (pad.measurements as Record<string, number | undefined>)[k] !== undefined);
  const hasAny = Object.keys(pad.measurements).length > 0;
  const result = complete && !pad.invalid.length ? classify(type, m, baseline.data) : { level: 'none' as Level, direction: null };

  const switchType = (next: VitalTab) => {
    if (next === type) return;
    setType(next);
    pad.reset();
  };

  const toggleSymptom = (s: SymptomCategory) =>
    setSymptoms((cur) => (cur.includes(s) ? cur.filter((x) => x !== s) : [...cur, s]));

  const canSave = (complete && !pad.invalid.length) || (!hasAny && symptoms.length > 0);

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/home'));
  const save = () => {
    if (!canSave) return;
    if (changing) {
      // An emptied pulse is taken away; the server keeps what is not sent.
      const measurements = type === 'BLOOD_PRESSURE' ? { ...m, pulse: m.pulse ?? null } : m;
      update.mutate(
        { id: changing, measurements },
        { onSuccess: goBack, onError: (error) => setToast({ message: t(getErrorMessageKey(error)), icon: 'error' }) },
      );
      return;
    }
    const hours = SINCE_OPTIONS.find((o) => o.key === since)?.hours ?? 0;
    record.mutate(
      {
        vital: complete
          ? {
              vitalType: type,
              measurements: {
                ...m,
                ...(type === 'TEMPERATURE' ? { temperatureUnit: 'F' as const } : {}),
                ...(type === 'WEIGHT' ? { weightUnit: 'kg' as const } : {}),
              },
            }
          : undefined,
        symptoms: symptoms.map((s) => ({
          symptomCategory: s,
          symptomName: t(`health.symptoms.${s}`, { lng: 'en' }), // saved in English so doctors/web can read it
          severity,
          onsetTime: hours ? new Date(Date.now() - hours * 3600_000).toISOString() : undefined,
          durationHours: hours || undefined,
          isOngoing: true,
        })),
      },
      {
        onSuccess: ({ queued, reading }) => {
          if (queued) {
            setToast({ message: t('outbox.saved'), icon: 'check' });
            if (result.level === 'critical') Alert.alert(t('outbox.notToldTitle'), t('outbox.notToldReading'));
          } else if (reading) {
            const style = severityStyle(reading.alertSeverity, directionFromReasons(reading.abnormalReasons));
            setToast({
              message: t('health.savedReading', {
                value: formatReading(reading.vitalType, reading.measurements),
                status: t(`health.status.${style.key}`),
              }),
              icon: style.icon,
              trends: true,
            });
          } else {
            setToast({ message: t('health.savedSymptoms', { count: symptoms.length }), icon: 'check' });
          }
          pad.reset();
          setSymptoms([]);
        },
        onError: (error) => setToast({ message: t(getErrorMessageKey(error)), icon: 'error' }),
      },
    );
  };

  const header = (
    <TopBar
      title={t(changing ? 'health.change' : 'health.recordTitle')}
      onBack={goBack}
      right={
        <Pressable
          onPress={() => router.push({ pathname: '/health/trends', params: { type } })}
          accessibilityRole="link"
          hitSlop={8}
          style={styles.headerLink}>
          <AppText variant="labelMd" color="primary">
            {t('health.trendsLink')}
          </AppText>
        </Pressable>
      }
    />
  );

  if (!can.recordVitals) {
    return (
      <Screen header={header}>
        <Notice tone="info" icon="lock" message={t('health.readOnly')} />
      </Screen>
    );
  }

  const alertColor: 'danger' | 'warning' = result.level === 'critical' ? 'danger' : 'warning';
  const alertKeys = result.level === 'critical' || result.level === 'warning' ? required.map(String) : [];

  return (
    <View style={styles.root}>
      <Screen
        header={header}
        gap={Spacing.md}
        footer={
          <Button title={t('health.save')} icon="check" loading={record.isPending || update.isPending} disabled={!canSave} onPress={save} />
        }>
        {changing ? (
          <AppText variant="titleMd">{t(`health.typeName.${type}`)}</AppText>
        ) : (
          <ScrollView horizontal style={{ flexGrow: 0 }} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.typeRow}>
            {VITAL_TABS.map((v) => (
              <Chip key={v} label={t(`health.types.${v}`)} selected={v === type} onPress={() => switchType(v)} />
            ))}
          </ScrollView>
        )}

        {type === 'BLOOD_SUGAR' ? (
          <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={t('health.mealContext')}>
            {SUGAR_CONTEXTS.map((c) => (
              <Chip key={c} label={t(`health.meal.${c}`)} selected={c === mealContext} onPress={() => setMealContext(c)} />
            ))}
          </View>
        ) : null}

        <ValueBoxes
          fields={fields}
          values={pad.values}
          active={pad.active}
          onSelect={pad.setActive}
          alertKeys={alertKeys}
          alertColor={alertColor}
        />
        <NumberPad onKey={pad.onKey} special={type === 'BLOOD_PRESSURE' ? '/' : type === 'TEMPERATURE' || type === 'WEIGHT' ? '.' : null} />

        {/* Result sits below the pad so the keys never move while typing */}
        <ResultBanner level={result.level} direction={result.direction} type={type} patient={patient} />
        {pad.invalid.length ? <Notice tone="warning" message={t('health.outOfRange')} /> : null}

        {/* Symptoms */}
        {changing ? null : (
          <Appear style={styles.card}>
            <AppText variant="titleMd">{t('health.symptomsTitle')}</AppText>
            <View style={styles.chips}>
              {SYMPTOM_CATEGORIES.map((s) => {
                const on = symptoms.includes(s);
                return <Chip key={s} label={t(`health.symptoms.${s}`)} selected={on} onPress={() => toggleSymptom(s)} />;
              })}
            </View>
            {symptoms.length ? (
              <View style={styles.symptomMore}>
                <AppText variant="labelSm" color="textSecondary">
                  {t('health.severity')}
                </AppText>
                <View style={styles.chips}>
                  {SEVERITIES.map((s) => (
                    <Chip key={s} label={t(`health.severities.${s}`)} selected={s === severity} onPress={() => setSeverity(s)} />
                  ))}
                </View>
                <AppText variant="labelSm" color="textSecondary">
                  {t('health.since')}
                </AppText>
                <View style={styles.chips}>
                  {SINCE_OPTIONS.map((o) => (
                    <Chip key={o.key} label={t(`health.sinceOptions.${o.key}`)} selected={o.key === since} onPress={() => setSince(o.key)} />
                  ))}
                </View>
              </View>
            ) : null}
          </Appear>
        )}
      </Screen>
      <Toast
        visible={!!toast}
        message={toast?.message ?? ''}
        icon={toast?.icon}
        okLabel={t('common.ok')}
        actionLabel={toast?.trends ? t('health.trendsShort') : undefined}
        onAction={
          toast?.trends
            ? () => {
                setToast(null);
                router.push({ pathname: '/health/trends', params: { type } });
              }
            : undefined
        }
        duration={6000}
        onClose={closeToast}
        bottom={96}
      />
    </View>
  );
}

/** Instant colour feedback while typing — green normal, orange high/low, red critical. */
function ResultBanner({ level, direction, type, patient }: { level: Level; direction: 'high' | 'low' | null; type: VitalTab; patient: string }) {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  if (level === 'none') {
    return (
      <View style={[styles.banner, { backgroundColor: colors.surfaceMuted }]} accessibilityLiveRegion="polite">
        <Icon name="info" size={22} color="textSecondary" />
        <AppText variant="small" color="textSecondary" style={styles.flex}>
          {t('health.typeHint')}
        </AppText>
      </View>
    );
  }
  const name = t(`health.typeName.${type}`);
  const look: Record<Exclude<Level, 'none'>, { bg: ColorName; fg: ColorName; icon: IconName; title: string; tip: string }> = {
    normal: { bg: 'successSoft', fg: 'onSuccessSoft', icon: 'check', title: t('health.banner.normal', { name }), tip: t('health.banner.normalTip') },
    warning: {
      bg: 'warningSoft',
      fg: 'onWarningSoft',
      icon: 'warning',
      title: t(direction === 'low' ? 'health.banner.low' : 'health.banner.high', { name }),
      tip: t('health.banner.warningTip', { name: patient }),
    },
    critical: {
      bg: 'dangerSoft',
      fg: 'onDangerSoft',
      icon: 'error',
      title: t(direction === 'low' ? 'health.banner.criticalLow' : 'health.banner.criticalHigh', { name }),
      tip: t('health.banner.criticalTip', { name: patient }),
    },
  };
  const l = look[level];
  return (
    <View style={[styles.banner, { backgroundColor: colors[l.bg] }]} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Icon name={l.icon} size={24} color={l.fg} />
      <View style={styles.flex}>
        <AppText variant="label" color={l.fg}>
          {l.title}
        </AppText>
        <AppText variant="small" color={l.fg}>
          {l.tip}
        </AppText>
      </View>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  headerLink: {
    minHeight: TouchTarget.min,
    justifyContent: 'center',
    paddingHorizontal: Spacing.xs,
  },
  typeRow: {
    gap: Spacing.sm,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  card: {
    ...cardSurface(colors),
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  symptomMore: {
    gap: Spacing.sm,
    paddingTop: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
}));
