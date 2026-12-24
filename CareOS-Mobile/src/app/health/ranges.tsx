import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import type { Baseline } from '@/api/health.api';
import { AppText, Button, ErrorState, Input, LoadingState, Notice, SaveError, Screen, TopBar, useFormReload } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Spacing, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { RANGE_GROUPS, rangeTexts, readRanges, type RangeError, type RangeKey } from '@/features/health/ranges';
import { useBaseline, useSaveBaseline } from '@/features/health/use-health';

const goBack = () => (router.canGoBack() ? router.back() : router.replace('/health/trends'));

/** The patient's own normal ranges. A reading outside them alerts the family. */
export default function NormalRangesScreen() {
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const baseline = useBaseline(circle?.id ?? '');
  const { formKey, reload } = useFormReload(baseline.refetch);

  if (can.editBaseline && baseline.data) 
    return <RangesForm key={formKey} circleId={circle!.id} baseline={baseline.data} onReload={reload} />;
  return (
    <Screen header={<TopBar title={t('ranges.title')} onBack={goBack} />}>
      {!can.editBaseline ? (
        <Notice tone="info" icon="lock" message={t('ranges.readOnly')} />
      ) : baseline.isError ? (
        <ErrorState message={t(getErrorMessageKey(baseline.error))} onRetry={() => baseline.refetch()} retrying={baseline.isFetching} />
      ) : (
        <LoadingState />
      )}
    </Screen>
  );
}

function RangesForm({ circleId, baseline, onReload }: { circleId: string; baseline: Baseline; onReload: () => Promise<void> }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const save = useSaveBaseline(circleId);
  const [editVersion] = useState(baseline.editVersion);
  const [typed, setTyped] = useState(() => rangeTexts(baseline));
  const [errors, setErrors] = useState<Partial<Record<RangeKey, RangeError>>>({});

  const submit = () => {
    const result = readRanges(typed);
    setErrors(result.errors);
    if (result.ok) save.mutate({ ...result.ranges, editVersion }, { onSuccess: goBack });
  };

  const box = (key: RangeKey, side: 'lowest' | 'highest', name: string, decimals: boolean) => {
    const error = errors[key];
    return (
      <View style={styles.flex}>
        <Input
          label={t(`ranges.${side}`)}
          accessibilityLabel={`${name}: ${t(`ranges.${side}`)}`}
          value={typed[key]}
          onChangeText={(v) => setTyped((prev) => ({ ...prev, [key]: v }))}
          keyboardType={decimals ? 'decimal-pad' : 'number-pad'}
          maxLength={5}
          selectTextOnFocus
          style={styles.number}
          error={error && (error.kind === 'order' ? t('ranges.order') : t('ranges.limits', { from: error.from, to: error.to }))}
        />
      </View>
    );
  };

  return (
    <Screen
      header={<TopBar title={t('ranges.title')} onBack={goBack} />}
      footer={<Button title={t('ranges.save')} icon="check" loading={save.isPending} onPress={submit} />}>
      <Notice tone="warning" icon="doctor" message={t('ranges.askDoctor')} />
      <AppText color="textSecondary">{t('ranges.intro')}</AppText>
      {baseline.configuredBy?.name ? (
        <AppText variant="small" color="textSecondary">
          {t('ranges.setBy', { name: baseline.configuredBy.name })}
        </AppText>
      ) : null}

      {RANGE_GROUPS.map((g) => {
        const name = t(`ranges.groups.${g.name}`);
        const decimals = 'decimals' in g;
        return (
          <Appear key={g.name} style={styles.card}>
            <AppText variant="label">{g.unit ? `${name} (${g.unit})` : name}</AppText>
            <View style={styles.row}>
              {box(g.min[0], 'lowest', name, decimals)}
              {g.max ? box(g.max[0], 'highest', name, decimals) : <View style={styles.flex} />}
            </View>
          </Appear>
        );
      })}

      <Button
        title={t('ranges.useStandard')}
        icon="undo"
        variant="secondary"
        onPress={() => {
          setErrors({});
          setTyped(rangeTexts());
        }}
      />
      {Object.keys(errors).length ? <Notice tone="warning" message={t('ranges.check')} /> : null}
      <SaveError error={save.error} onReload={onReload} />
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  card: {
    ...cardSurface(colors),
    gap: Spacing.sm,
    padding: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  number: {
    fontVariant: ['tabular-nums'],
  },
}));
