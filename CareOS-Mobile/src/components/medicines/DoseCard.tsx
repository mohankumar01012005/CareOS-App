import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, BottomSheet, Button, Chip, Icon, Pill } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { MedicineThumb } from '@/components/medicines/MedicinePhoto';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { doseLine, SKIP_REASONS, skipReasonLabel, type SkipReasonKey } from '@/features/medicines/labels';
import type { DueDose } from '@/features/today/use-today';
import { formatTimeOfDay } from '@/utils/time';

export type DoseView =
  | { state: 'todo' }
  | { state: 'given'; by?: string | null; byMe?: boolean; at?: string | null }
  | { state: 'skipped'; reason?: string | null; doseLogId?: string }
  | { state: 'missed'; doseLogId?: string };

/** One medicine in today's schedule (kit screen 2). */
export function DoseCard({
  dose,
  view,
  canRecord,
  self = false,
  onOpen,
  onHold,
  onGive,
  onSkip,
  onGiveNow,
}: {
  dose: DueDose;
  view: DoseView;
  canRecord: boolean;
  /** The patient looks at their own medicine: "I took it" instead of "Given". */
  self?: boolean;
  onOpen: () => void;
  onHold?: () => void;
  onGive: () => void;
  onSkip: () => void;
  onGiveNow: () => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  // "Given" only pops in for a tap, not when the list opens.
  const [givenAtFirst] = useState(view.state === 'given');
  const given = t(self ? 'simple.taken' : 'meds.given');
  const title = [dose.name, dose.dosage].filter(Boolean).join(' ');

  return (
    <Appear style={[styles.card, view.state === 'skipped' || view.state === 'missed' ? styles.tight : null]}>
      <Pressable onPress={onOpen} onLongPress={onHold} quiet accessibilityHint={onHold && t('chat.hold')} accessibilityRole="button" accessibilityLabel={title} style={styles.header}>
        <MedicineThumb name={dose.name} photo={dose.photo} size={64} />
        <View style={styles.flex}>
          <AppText variant="titleMd">{title}</AppText>
          <AppText variant="small" color="textSecondary">
            {doseLine(t, dose)}
          </AppText>
        </View>
        <Icon name="chevronRight" size={24} color="textSecondary" />
      </Pressable>

      {view.state === 'given' ? (
        <>
          <Appear
            from={0}
            delay={0}
            duration={givenAtFirst ? 0 : 240}
            grow={!givenAtFirst}
            style={styles.givenButton}
            accessibilityRole="text"
            accessibilityLabel={given}>
            <Icon name="check" size={20} color="onSuccessSoft" />
            <AppText variant="label" color="onSuccessSoft">
              {given}
            </AppText>
          </Appear>
          {view.byMe && self ? (
            <AppText variant="small" color="textSecondary">
              {t('own.takenAt', { time: formatTimeOfDay(view.at) })}
            </AppText>
          ) : view.by ? (
            <AppText variant="small" color="textSecondary">
              {view.at
                ? t('meds.givenByAt', { name: view.by, time: formatTimeOfDay(view.at) })
                : t('meds.givenBy', { name: view.by })}
            </AppText>
          ) : null}
        </>
      ) : null}

      {view.state === 'todo' && canRecord ? (
        <View style={styles.row}>
          <Pressable
            onPress={onGive}
            accessibilityRole="button"
            accessibilityLabel={t(self ? 'simple.iTookIt' : 'meds.markGiven', { name: dose.name })}
            style={({ pressed }) => [styles.giveButton, pressed && styles.givePressed]}>
            <Icon name="check" size={20} color="primary" />
            <AppText variant="label" color="primary">
              {t(self ? 'simple.tookIt' : 'meds.given')}
            </AppText>
          </Pressable>
          <Pressable
            onPress={onSkip}
            accessibilityRole="button"
            accessibilityLabel={t('meds.skip.button')}
            style={({ pressed }) => [styles.skipButton, pressed && styles.skipPressed]}>
            <AppText variant="labelMd" color="textSecondary">
              {t('meds.skip.button')}
            </AppText>
          </Pressable>
        </View>
      ) : null}

      {view.state === 'todo' && !canRecord ? <Pill tone="muted" icon="time" label={t('meds.notYet')} /> : null}

      {view.state === 'skipped' || view.state === 'missed' ? (
        <View style={styles.row}>
          <View style={styles.flexShrink}>
            {view.state === 'skipped' ? (
              <Pill
                tone="warning"
                icon="cancel"
                iconSize={18}
                label={
                  view.reason
                    ? t('meds.skippedReason', { reason: skipReasonLabel(t, view.reason) })
                    : t('meds.skipped')
                }
              />
            ) : (
              <Pill tone="danger" icon="error" iconSize={18} label={t('meds.missed')} />
            )}
          </View>
          {canRecord && view.doseLogId ? (
            <Pressable onPress={onGiveNow} accessibilityRole="button" style={styles.giveNow}>
              <AppText variant="labelMd" color="primary">
                {t(self ? 'own.takeNow' : 'meds.giveNow')}
              </AppText>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </Appear>
  );
}

/** "Why was it skipped?" — quick reason chips, no typing. */
export function SkipSheet({
  dose,
  self = false,
  onClose,
  onConfirm,
}: {
  dose: DueDose | null;
  self?: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [reason, setReason] = useState<SkipReasonKey | null>(null);
  const close = () => {
    setReason(null);
    onClose();
  };

  return (
    <BottomSheet visible={!!dose} title={t('meds.skip.title', { name: dose?.name ?? '' })} onClose={close}>
      <AppText color="textSecondary">{t(self ? 'own.skipWhy' : 'meds.skip.why')}</AppText>
      <View style={styles.chips}>
        {(Object.keys(SKIP_REASONS) as SkipReasonKey[]).map((key) => (
          <Chip key={key} label={t(self && key === 'refused' ? 'own.skipRefused' : `meds.skip.reasons.${key}`)} selected={reason === key} onPress={() => setReason(key)} />
        ))}
      </View>
      <Button
        title={t('meds.skip.confirm')}
        icon="cancel"
        variant="secondary"
        disabled={!reason}
        onPress={() => {
          if (!reason) return;
          onConfirm(SKIP_REASONS[reason]);
          setReason(null);
        }}
      />
    </BottomSheet>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    ...cardSurface(colors),
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  tight: {
    gap: Spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.sm,
  },
  flex: {
    flex: 1,
  },
  flexShrink: {
    flexShrink: 1,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  givenButton: {
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    borderRadius: Radius.md,
    // Green = done. Orange is only for "due now".
    borderWidth: 1,
    borderColor: colors.successBorder,
    backgroundColor: colors.successSoft,
  },
  giveButton: {
    flex: 1,
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: colors.surface,
  },
  givePressed: {
    backgroundColor: colors.primarySoft,
  },
  skipButton: {
    minHeight: TouchTarget.min,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skipPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  giveNow: {
    minHeight: TouchTarget.min,
    paddingHorizontal: Spacing.md,
    justifyContent: 'center',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
}));
