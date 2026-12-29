import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import type { MedicationDetail } from '@/api/medicines.api';
import type { DoseLog } from '@/api/today.api';
import { useShareInChat } from '@/components/chat/ShareInChat';
import { AppText, BottomSheet, Button, Chip, ErrorState, Icon, Input, LoadingState, Pill, Screen, Toast, TopBar, useConfirm } from '@/components/ui';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { Appear } from '@/components/ui/Appear';
import { MedicinePhotoSheet, MedicineThumb } from '@/components/medicines/MedicinePhoto';
import { Radius, Spacing, type ColorName, cardSurface } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { shareMedicine } from '@/features/chat/shared';
import { useActiveCircle } from '@/features/circles/use-circles';
import { doseAmount, foodLabel, skipReasonLabel } from '@/features/medicines/labels';
import { useMedicationDetail, useMedicationDoses, useRefill, useStopMedication } from '@/features/medicines/use-medicines';
import { dayTime, shortDate, weekdayLetter } from '@/utils/date-labels';
import { addDays, formatClockShort } from '@/utils/time';

/** Medicine detail (kit screen 3): overview, stock, 7-day adherence, dose history. */
export default function MedicineDetailScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const { id, photoFailed } = useLocalSearchParams<{ id: string; photoFailed?: string }>();
  const { circle, can, role } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const detail = useMedicationDetail(circleId, id ?? '');
  const doses = useMedicationDoses(circleId, id ?? '');
  const [refillOpen, setRefillOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(photoFailed ? t('medPhoto.notSaved') : null);
  const [photoOpen, setPhotoOpen] = useState(false);
  const stop = useStopMedication(circleId, id ?? '');
  const { ask, confirmDialog } = useConfirm();
  const { share, shareSheet } = useShareInChat();

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/medicines'));
  const header = <TopBar title={t('medDetail.title')} onBack={goBack} />;

  if (detail.isPending) {
    return (
      <Screen header={header}>
        <LoadingState />
      </Screen>
    );
  }
  if (!detail.data) {
    return (
      <Screen header={header}>
        <ErrorState message={t(getErrorMessageKey(detail.error))} onRetry={() => detail.refetch()} retrying={detail.isFetching} />
      </Screen>
    );
  }

  const { medication: med, recentDoses, telemetry } = detail.data;
  const canChange = can.manageMedicines && med.status !== 'DISCONTINUED';

  const confirmStop = () =>
    ask({
      icon: 'cancel',
      title: t('medDetail.stopTitle'),
      message: [t('medDetail.stopConfirm', { name: med.name }), role === 'CARE_RECEIVER' ? t('own.familyTold') : null].filter(Boolean).join('\n\n'),
      confirmLabel: t('medDetail.stop'),
      onConfirm: () =>
        stop.mutate(undefined, {
          onSuccess: goBack,
          onError: (e) => setToast(t(getErrorMessageKey(e))),
        }),
    });

  return (
    <View style={styles.flex}>
      <Screen
        header={header}
        refreshControl={
          <PullRefresh
            refreshing={detail.isRefetching}
            onRefresh={() => void Promise.all([detail.refetch(), doses.refetch()])}
            colors={[colors.primary]}
          />
        }>
        {!can.manageMedicines ? (
          <View style={styles.lockNote}>
            <Icon name="lock" size={20} color="textSecondary" />
            <AppText variant="small" color="textSecondary" style={styles.flex}>
              {t('medDetail.readOnly')}
            </AppText>
          </View>
        ) : null}

        <Overview med={med} onPhoto={canChange ? () => setPhotoOpen(true) : undefined} />

        <StockCard
          med={med}
          daysLeft={telemetry.daysRemaining}
          isLow={telemetry.isLowStock}
          canRefill={can.manageMedicines}
          onRefill={() => setRefillOpen(true)}
        />

        <AdherenceCard med={med} doses={doses.data} loading={doses.isPending} />

        <View style={styles.section}>
          <AppText variant="titleMd">{t('medDetail.history')}</AppText>
          {recentDoses.length ? (
            <View style={styles.list}>
              {recentDoses.map((d, i) => (
                <HistoryRow key={d.id} dose={d} divider={i > 0} />
              ))}
            </View>
          ) : (
            <Appear style={styles.card}>
              <AppText color="textSecondary">{t('medDetail.noHistory')}</AppText>
            </Appear>
          )}
        </View>

        <Button title={t('chat.share.button')} icon="forwardMessage" variant="secondary" onPress={() => share(shareMedicine(med))} />
        {canChange ? (
          <View style={styles.actions}>
            <Button
              title={t('medDetail.edit')}
              icon="edit"
              variant="secondary"
              onPress={() => router.push({ pathname: '/medicine/add', params: { id: med.id } })}
            />
            <Button title={t('medDetail.stop')} icon="close" variant="dangerSoft" loading={stop.isPending} onPress={confirmStop} />
          </View>
        ) : null}

        <MedicinePhotoSheet
          circleId={circleId}
          medicationId={med.id}
          hasPhoto={!!med.photo}
          visible={photoOpen}
          onClose={() => setPhotoOpen(false)}
          onSaved={setToast}
        />
        <RefillSheet
          visible={refillOpen}
          circleId={circleId}
          med={med}
          onClose={() => setRefillOpen(false)}
          onDone={(qty) => {
            setRefillOpen(false);
            setToast(t('medDetail.refillDone', { count: qty }));
          }}
        />
      </Screen>
      {/* Outside the scrolling page, so it always shows at the bottom of the screen. */}
      {confirmDialog}
      {shareSheet}
      <Toast visible={!!toast} message={toast ?? ''} icon="check" okLabel={t('common.ok')} onClose={() => setToast(null)} />
    </View>
  );
}

// ---------------------------------------------------------------------------

function Overview({ med, onPhoto }: { med: MedicationDetail; onPhoto?: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const schedule = med.schedule ?? [];
  const qty = schedule[0]?.doseQuantity ?? 1;
  const times = schedule
    .map((s) => (s.slot === 'as_needed' ? t('slots.as_needed') : formatClockShort(s.time) ?? t(`slots.${s.slot}`)))
    .join(', ');
  const start = med.startDate ? shortDate(t, med.startDate) : null;
  const end = med.endDate ? shortDate(t, med.endDate) : t('medDetail.ongoing');
  const doctor = med.prescribedBy?.doctorName
    ? [med.prescribedBy.doctorName, med.prescribedBy.hospital ? `(${med.prescribedBy.hospital})` : null].filter(Boolean).join(' ')
    : null;
  const subtitle = [t(`medForms.${med.form ?? 'tablet'}`), med.instructions || med.formDetails].filter(Boolean).join(' • ');
  const status = med.status ?? 'ACTIVE';

  return (
    <Appear style={styles.card}>
      <View style={styles.headRow}>
        <MedicineThumb name={med.name} photo={med.photo} size={88} zoom />
        <View style={styles.flex}>
          <AppText variant="title">{[med.name, med.dosage].filter(Boolean).join(' ')}</AppText>
          <AppText variant="small" color="textSecondary">
            {subtitle}
          </AppText>
        </View>
        <Pill
          tone={status === 'ACTIVE' ? 'primary' : status === 'PAUSED' ? 'warning' : 'muted'}
          icon="medicine"
          label={t(`medDetail.status.${status}`)}
        />
      </View>
      {onPhoto ? (
        <Button title={t(med.photo ? 'medPhoto.change' : 'medPhoto.add')} icon="camera" variant="secondary" onPress={onPhoto} />
      ) : null}
      <View style={styles.grid}>
        <Fact label={t('medDetail.dosage')} value={doseAmount(t, med.form, qty)} />
        <Fact label={t('medDetail.food')} value={foodLabel(t, med.foodTiming) ?? t('medDetail.anyTime')} />
        <Fact label={t('medDetail.times')} value={times || '—'} />
        <Fact label={t('medDetail.startEnd')} value={start ? `${start} – ${end}` : end} plain />
        {doctor ? <Fact label={t('medDetail.prescribedBy')} value={doctor} plain full /> : null}
      </View>
    </Appear>
  );
}

function Fact({ label, value, plain, full }: { label: string; value: string; plain?: boolean; full?: boolean }) {
  const styles = useStyles();
  return (
    <View style={[styles.fact, full && styles.factFull]}>
      <AppText variant="small" color="textSecondary">
        {label}
      </AppText>
      <AppText variant={plain ? 'body' : 'label'}>{value}</AppText>
    </View>
  );
}

function StockCard({
  med,
  daysLeft,
  isLow,
  canRefill,
  onRefill,
}: {
  med: MedicationDetail;
  daysLeft: number;
  isLow: boolean;
  canRefill: boolean;
  onRefill: () => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const tracked = med.stock?.tracked !== false && med.stock?.currentQuantity != null;
  const qty = med.stock?.currentQuantity ?? 0;

  return (
    <Appear style={styles.card}>
      <View style={styles.headRow}>
        <AppText variant="titleMd" style={styles.flex}>
          {t('medDetail.stock')}
        </AppText>
        {tracked && isLow ? <Pill tone="warning" icon="warning" label={t('medDetail.lowStock')} /> : null}
        {tracked && !isLow ? <Pill tone="success" icon="check" label={t('medDetail.stockOk')} /> : null}
      </View>
      <AppText variant="title">
        {tracked ? t('medDetail.stockLeft', { count: qty, days: daysLeft }) : t('medDetail.notTracked')}
      </AppText>
      {canRefill ? (
        <View style={styles.divided}>
          <Button title={t('medDetail.addStock')} icon="inventory" variant="secondary" onPress={onRefill} />
        </View>
      ) : null}
    </Appear>
  );
}

/** Per-medicine adherence for the last 7 days, worked out from its dose log. */
function useWeek(med: MedicationDetail, doses?: DoseLog[]) {
  return useMemo(() => {
    const perDay = (med.schedule ?? []).filter((s) => s.slot !== 'as_needed').length;
    const start = med.startDate ? med.startDate.slice(0, 10) : null;
    const days = Array.from({ length: 7 }, (_, i) => addDays(i - 6));
    const week = days.map((date) => {
      const expected = start && date < start ? 0 : perDay;
      const taken = (doses ?? []).filter((d) => d.scheduledDate === date && d.status === 'TAKEN' && d.slot !== 'as_needed').length;
      return { date, expected, taken: Math.min(taken, expected), pct: expected ? Math.min(100, Math.round((taken / expected) * 100)) : null };
    });
    const exp = week.reduce((s, d) => s + d.expected, 0);
    const got = week.reduce((s, d) => s + d.taken, 0);
    // Streak: full days in a row, counting back from today (today only counts once it is complete).
    let streak = 0;
    for (let i = week.length - 1; i >= 0; i--) {
      const d = week[i];
      if (d.expected === 0) continue;
      if (d.pct === 100) streak++;
      else if (i === week.length - 1) continue;
      else break;
    }
    return { week, percent: exp ? Math.round((got / exp) * 100) : null, streak };
  }, [med, doses]);
}

function AdherenceCard({ med, doses, loading }: { med: MedicationDetail; doses?: DoseLog[]; loading: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const { week, percent, streak } = useWeek(med, doses);

  return (
    <Appear style={styles.card}>
      <AppText variant="titleMd">{t('medDetail.adherence')}</AppText>
      <View style={styles.tiles}>
        <View style={[styles.tile, { backgroundColor: colors.successSoft }]}>
          <AppText variant="title" color="onSuccessSoft">
            {loading || percent === null ? '—' : `${percent}%`}
          </AppText>
          <AppText variant="small" color="onSuccessSoft">
            {t('medDetail.dosesGiven')}
          </AppText>
        </View>
        <View style={[styles.tile, { backgroundColor: colors.accentSoft }]}>
          <AppText variant="title" color="onAccentSoft">
            {loading ? '—' : t('medDetail.days', { count: streak })}
          </AppText>
          <AppText variant="small" color="onAccentSoft">
            {t('medDetail.streak')}
          </AppText>
        </View>
      </View>
      <View style={styles.chart} accessibilityLabel={t('medDetail.chartLabel')}>
        {week.map((d) => {
          const color: ColorName = d.pct === null ? 'border' : d.pct === 100 ? 'primary' : d.pct > 0 ? 'warning' : 'danger';
          const height = d.pct === null ? 6 : Math.max(6, (d.pct / 100) * 72);
          return (
            <View key={d.date} style={styles.barCol}>
              <View style={styles.barTrack}>
                <View style={[styles.bar, { height, backgroundColor: colors[color] }]} />
              </View>
              <AppText variant="labelSm" color="textSecondary">
                {weekdayLetter(t, d.date)}
              </AppText>
            </View>
          );
        })}
      </View>
    </Appear>
  );
}

function HistoryRow({ dose, divider }: { dose: DoseLog; divider: boolean }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const name = dose.administeredBy?.name ?? t('today.tasks.anyone');
  const when = dayTime(t, dose.administeredAt ?? dose.createdAt);
  const label =
    dose.status === 'TAKEN'
      ? t('medDetail.givenBy', { name })
      : dose.status === 'SKIPPED'
        ? t('medDetail.skippedBy', { name })
        : t('medDetail.markedBy', { name });
  const reason = dose.status === 'SKIPPED' ? skipReasonLabel(t, dose.skipReason) : null;

  return (
    <View style={[styles.historyRow, divider && styles.historyDivider]}>
      <View style={styles.flex}>
        <AppText variant="bodyStrong">{label}</AppText>
        <AppText variant="small" color="textSecondary">
          {reason ? `${when} • ${reason}` : when}
        </AppText>
      </View>
      {dose.status === 'TAKEN' ? (
        <Pill tone="success" icon="check" label={t('medDetail.given')} />
      ) : dose.status === 'SKIPPED' ? (
        <Pill tone="warning" icon="cancel" label={t('meds.skipped')} />
      ) : (
        <Pill tone="danger" icon="error" label={t('meds.missed')} />
      )}
    </View>
  );
}

const REFILL_CHIPS = [10, 15, 30, 60];

function RefillSheet({
  visible,
  circleId,
  med,
  onClose,
  onDone,
}: {
  visible: boolean;
  circleId: string;
  med: MedicationDetail;
  onClose: () => void;
  onDone: (qty: number) => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const refill = useRefill(circleId, med.id);
  const [qty, setQty] = useState('');
  const n = Number.parseInt(qty, 10);
  const valid = Number.isFinite(n) && n > 0 && n <= 1000;

  return (
    <BottomSheet
      visible={visible}
      title={t('medDetail.addStockTitle', { name: med.name })}
      onClose={onClose}
      footer={
        <Button
          title={valid ? t('medDetail.addCount', { count: n }) : t('medDetail.addStock')}
          icon="add"
          disabled={!valid}
          loading={refill.isPending}
          onPress={() =>
            refill.mutate(n, {
              onSuccess: () => {
                setQty('');
                onDone(n);
              },
            })
          }
        />
      }>
      <View style={styles.chips}>
        {REFILL_CHIPS.map((c) => (
          <Chip key={c} label={`+${c}`} selected={n === c} onPress={() => setQty(String(c))} />
        ))}
      </View>
      <Input
        label={t('medDetail.howMany')}
        value={qty}
        onChangeText={(v) => setQty(v.replace(/[^0-9]/g, ''))}
        keyboardType="number-pad"
        maxLength={4}
        placeholder="30"
        error={refill.isError ? t(getErrorMessageKey(refill.error)) : undefined}
      />
    </BottomSheet>
  );
}

const useStyles = makeStyles((colors) => ({
  actions: {
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
  lockNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radius.md,
  },
  card: {
    ...cardSurface(colors),
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: Spacing.md,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  fact: {
    width: '50%',
    paddingRight: Spacing.sm,
    gap: 2,
  },
  factFull: {
    width: '100%',
  },
  divided: {
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  tiles: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  tile: {
    flex: 1,
    padding: Spacing.md,
    borderRadius: Radius.md,
  },
  chart: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingTop: Spacing.sm,
  },
  barCol: {
    flex: 1,
    alignItems: 'center',
    gap: Spacing.xs,
  },
  barTrack: {
    height: 72,
    width: '100%',
    justifyContent: 'flex-end',
  },
  bar: {
    width: '100%',
    borderRadius: Radius.sm / 2,
  },
  section: {
    gap: Spacing.sm,
  },
  list: {
    ...cardSurface(colors),
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
  },
  historyDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
}));
