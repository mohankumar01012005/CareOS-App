import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { AppText, Button, EmptyState, ErrorState, Icon, LoadingState, Pill, Screen, TopBar } from '@/components/ui';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { Pressable } from '@/components/ui/Pressable';
import { useEntryMenu } from '@/components/entries/EntryMenu';
import { MedicineThumb } from '@/components/medicines/MedicinePhoto';
import { Spacing, cardSurface } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { doseAmount } from '@/features/medicines/labels';
import { useMedicationList } from '@/features/medicines/use-medicines';
import { lowStockMedicines } from '@/features/today/use-today';
import { formatClockShort } from '@/utils/time';

/** Every active medicine for this patient, with stock warnings. */
export default function AllMedicinesScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle, can } = useActiveCircle();
  const list = useMedicationList(circle?.id ?? '');
  const low = new Map(lowStockMedicines(list.data).map((x) => [x.medication.id ?? x.medication._id, x.daysLeft]));
  const { hold, entryMenu } = useEntryMenu(96);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/medicines'));

  return (
    <View style={styles.flex}>
      <Screen
        header={<TopBar title={t('meds.allTitle')} onBack={goBack} />}
        refreshControl={<PullRefresh refreshing={list.isRefetching} onRefresh={() => void list.refetch()} colors={[colors.primary]} />}
        footer={
          can.manageMedicines ? <Button title={t('meds.add')} icon="add" onPress={() => router.push('/medicine/add')} /> : undefined
        }>
        {list.isPending ? (
          <LoadingState />
        ) : list.isError && !list.data ? (
          <ErrorState message={t(getErrorMessageKey(list.error))} onRetry={() => list.refetch()} retrying={list.isFetching} />
        ) : !list.data?.length ? (
          <EmptyState icon="medicine" title={t('meds.emptyTitle')} message={t('meds.emptyMessageReadOnly')} />
        ) : (
          <>
            <Button
              title={low.size ? t('shopping.openCount', { count: low.size }) : t('shopping.title')}
              icon="errand"
              variant="secondary"
              onPress={() => router.push('/medicine/shopping')}
            />
            {list.data.map((m) => {
              const id = (m.id ?? m._id) as string;
              const times = (m.schedule ?? [])
                .map((s) => (s.slot === 'as_needed' ? t('slots.as_needed') : formatClockShort(s.time) ?? t(`slots.${s.slot}`)))
                .join(', ');
              const qty = m.schedule?.[0]?.doseQuantity ?? 1;
              const lowDays = low.get(id);
              const isLow = low.has(id);
              return (
                <Pressable appear
                  key={id}
                  onPress={() => router.push({ pathname: '/medicine/[id]', params: { id } })}
                  onLongPress={() => hold({ kind: 'MEDICINE', record: m })}
                  quiet
                  accessibilityHint={t('chat.hold')}
                  accessibilityRole="button"
                  style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
                  <View style={styles.row}>
                    <MedicineThumb name={m.name} photo={m.photo} size={56} />
                    <View style={styles.flex}>
                      <AppText variant="titleMd">{[m.name, m.dosage].filter(Boolean).join(' ')}</AppText>
                      <AppText variant="small" color="textSecondary">
                        {[doseAmount(t, m.form, qty), times].filter(Boolean).join(' • ')}
                      </AppText>
                    </View>
                    <Icon name="chevronRight" size={24} color="textSecondary" />
                  </View>
                  {isLow ? (
                    <Pill
                      tone="warning"
                      icon="warning"
                      label={lowDays == null ? t('medDetail.lowStock') : t('meds.daysLeftShort', { count: lowDays })}
                    />
                  ) : null}
                </Pressable>
              );
            })}
          </>
        )}
      </Screen>
      {entryMenu}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    ...cardSurface(colors),
    padding: Spacing.lg,
    gap: Spacing.sm,
    alignItems: 'flex-start',
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
    alignSelf: 'stretch',
  },
  flex: {
    flex: 1,
  },
}));
