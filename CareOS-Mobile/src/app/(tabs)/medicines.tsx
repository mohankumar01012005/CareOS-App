import { router } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import type { MedSlot, ScheduleItem } from '@/api/today.api';
import { useEntryMenu } from '@/components/entries/EntryMenu';
import { DoseCard, SkipSheet, type DoseView } from '@/components/medicines/DoseCard';
import { useTabBarSpace } from '@/components/navigation/TabBar';
import { TabScreen } from '@/components/navigation/TabScreen';
import { AppText, Button, EmptyState, ErrorState, Icon, LoadingState, Toast } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { SpeakButton } from '@/components/speech/SpeakButton';
import { medicinesSpeech } from '@/features/speech/scripts';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { SLOT_ICONS } from '@/features/medicines/labels';
import { doseKey, useInvalidateToday, useMedicationList, useUndoableDose, type DoseAction } from '@/features/medicines/use-medicines';
import { useSchedule, type DueDose } from '@/features/today/use-today';
import { personId } from '@/features/visits/visits';
import { useSessionStore } from '@/store/session-store';

const SLOTS: MedSlot[] = ['morning', 'afternoon', 'evening', 'night', 'as_needed'];

/** The part of the day right now, to open the right tab. */
function currentSlot(): MedSlot {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  if (h < 20) return 'evening';
  return 'night';
}

type ToastState = { message: string; icon: 'check' | 'cancel' | 'error'; undo: boolean } | null;

/** Medicines tab: today's schedule by time of day (kit screen 2). */
export default function MedicinesTab() {
  const styles = useStyles();
  const bar = useTabBarSpace();
  const { t } = useTranslation();
  const me = useSessionStore((s) => s.user);
  const { circle, can, role } = useActiveCircle();
  const self = role === 'CARE_RECEIVER';
  const circleId = circle?.id ?? '';
  const schedule = useSchedule(circleId);
  const refreshAll = useInvalidateToday(circleId);
  const all = useMedicationList(circleId).data;
  const { hold, entryMenu } = useEntryMenu(bar + Spacing.md);
  const holdDose = (dose: DueDose) => {
    const { medicationId: id, name, dosage, form, foodTiming, slot: at, scheduledTime: time, doseQuantity } = dose;
    // The whole medicine; before its list has loaded, what this dose says about it.
    const record = all?.find((m) => (m.id ?? m._id) === id);
    hold({ kind: 'MEDICINE', record: record ?? { id, name, dosage, form, foodTiming, status: 'ACTIVE', schedule: [{ slot: at, time, doseQuantity }] } });
  };
  const [picked, setPicked] = useState<MedSlot | null>(null);
  const [skipping, setSkipping] = useState<DueDose | null>(null);
  const [toast, setToast] = useState<ToastState>(null);
  const closeToast = useCallback(() => setToast(null), []);

  const onResult = useCallback(
    ({ ok, action, queued, error }: { ok: boolean; action: DoseAction; queued?: boolean; error?: unknown }) => {
      if (!ok) setToast({ message: t(getErrorMessageKey(error)), icon: 'error', undo: false });
      else if (queued) setToast({ message: t('outbox.doseSaved', { name: action.dose.name }), icon: 'check', undo: false });
    },
    [t],
  );
  const doses = useUndoableDose(circleId, onResult);

  const slots = useMemo(
    () => SLOTS.filter((s) => (schedule.data?.timeline[s]?.items.length ?? 0) > 0),
    [schedule.data],
  );

  // Open on the part of the day that needs attention: now, or the first slot with a dose left to give.
  const autoSlot = useMemo(() => {
    if (!slots.length) return null;
    const now = currentSlot();
    const hasTodo = (s: MedSlot) => schedule.data?.timeline[s]?.items.some((i) => !i.isLogged);
    if (slots.includes(now) && hasTodo(now)) return now;
    return slots.find(hasTodo) ?? (slots.includes(now) ? now : slots[0]);
  }, [slots, schedule.data]);
  // Pick the starting tab once, then stay there — the tab must not jump when the last dose is given.
  if (picked === null && autoSlot) setPicked(autoSlot);
  const slot = picked && slots.includes(picked) ? picked : autoSlot;

  /** What the card should show, including a tap that is still inside its UNDO window. */
  const viewFor = (item: ScheduleItem, s: MedSlot): DoseView => {
    const p = doses.pending;
    if (p && doseKey(p.dose) === doseKey({ medicationId: item.medicationId, slot: s })) {
      if (p.kind === 'skip') return { state: 'skipped', reason: p.reason };
      return { state: 'given', by: me?.name, byMe: true, at: new Date().toISOString() };
    }
    const log = item.doseLog;
    switch (item.logStatus) {
      case 'TAKEN':
        return { state: 'given', by: log?.administeredBy?.name, byMe: !!me && personId(log?.administeredBy) === me.id, at: log?.administeredAt };
      case 'SKIPPED':
        return { state: 'skipped', reason: log?.skipReason, doseLogId: log?.id };
      case 'MISSED':
        return { state: 'missed', doseLogId: log?.id };
      default:
        return { state: 'todo' };
    }
  };

  const givenMessage = (dose: DueDose) => t(self ? 'simple.saved' : 'meds.givenToast', { name: dose.name });
  const act = (action: DoseAction, message: string) => {
    doses.start(action);
    setToast({ message, icon: action.kind === 'skip' ? 'cancel' : 'check', undo: true });
  };

  const header = (
    <View style={styles.titleRow}>
      <View style={styles.flex}>
        <AppText variant="title" accessibilityRole="header">
          {t('meds.title')}
        </AppText>
        <AppText variant="small" color="textSecondary">
          {t('meds.subtitle')}
        </AppText>
      </View>
      {can.manageMedicines ? (
        <Button title={t('meds.add')} icon="add" fullWidth={false} onPress={() => router.push('/medicine/add')} />
      ) : null}
    </View>
  );

  let body;
  if (schedule.isPending) {
    body = <LoadingState />;
  } else if (schedule.isError && !schedule.data) {
    body = (
      <ErrorState
        message={t(getErrorMessageKey(schedule.error))}
        onRetry={() => schedule.refetch()}
        retrying={schedule.isFetching}
      />
    );
  } else if (!slot) {
    body = (
      <>
        <EmptyState
          icon="medicine"
          title={t('meds.emptyTitle')}
          message={can.manageMedicines ? t('meds.emptyMessage') : t('meds.emptyMessageReadOnly')}
        />
        {can.manageMedicines ? (
          <Button title={t('meds.addFirst')} icon="add" onPress={() => router.push('/medicine/add')} />
        ) : null}
      </>
    );
  } else {
    const items = schedule.data?.timeline[slot]?.items ?? [];
    body = (
      <>
        {/* Time-of-day tabs */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.slotTabs}
          accessibilityRole="tablist">
          {slots.map((s) => {
            const selected = s === slot;
            const left =
              schedule.data?.timeline[s]?.items.filter(
                (i) => !i.isLogged && !(doses.pending && doseKey(doses.pending.dose) === doseKey({ medicationId: i.medicationId, slot: s })),
              ).length ?? 0;
            return (
              <Pressable
                key={s}
                onPress={() => setPicked(s)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                style={[styles.slotTab, selected ? styles.slotTabOn : styles.slotTabOff]}>
                <Icon name={SLOT_ICONS[s]} size={20} color={selected ? 'onPrimary' : 'primary'} />
                <AppText variant="labelMd" color={selected ? 'onPrimary' : 'text'}>
                  {t(`slots.${s}`)}
                </AppText>
                {left > 0 ? (
                  <View style={[styles.count, selected && styles.countOn]}>
                    <AppText variant="labelSm" color={selected ? 'primary' : 'onWarningSoft'}>
                      {left}
                    </AppText>
                  </View>
                ) : (
                  <Icon name="check" size={16} color={selected ? 'onPrimary' : 'success'} />
                )}
              </Pressable>
            );
          })}
        </ScrollView>

        <SpeakButton text={() => medicinesSpeech(t, t('speech.slotHeading', { slot: t(`slots.${slot}`) }), items)} />

        {items.map((item) => {
          const dose: DueDose = { ...item, slot };
          const view = viewFor(item, slot);
          return (
            <DoseCard
              key={doseKey(dose)}
              dose={dose}
              view={view}
              canRecord={can.recordDose}
              self={self}
              onOpen={() => router.push({ pathname: '/medicine/[id]', params: { id: item.medicationId } })}
              onHold={() => holdDose(dose)}
              onGive={() => act({ kind: 'give', dose }, givenMessage(dose))}
              onSkip={() => setSkipping(dose)}
              onGiveNow={() => {
                if (view.state === 'skipped' || view.state === 'missed') {
                  if (view.doseLogId) act({ kind: 'giveNow', dose, doseLogId: view.doseLogId }, givenMessage(dose));
                }
              }}
            />
          );
        })}

        <Button title={t('meds.viewAll')} icon="listAlt" variant="secondary" onPress={() => router.push('/medicine/all')} />
      </>
    );
  }

  return (
    <TabScreen
      refreshing={schedule.isRefetching}
      onRefresh={refreshAll}
      overlay={
        <>
          <Toast
            visible={!!toast}
            message={toast?.message ?? ''}
            icon={toast?.icon}
            okLabel={t('common.ok')}
            actionLabel={toast?.undo ? t('common.undo') : undefined}
            onAction={
              toast?.undo
                ? () => {
                    doses.undo();
                    setToast(null);
                  }
                : undefined
            }
            duration={toast?.undo ? doses.undoMs : 4000}
            onClose={closeToast}
            bottom={bar + Spacing.md}
          />
          {entryMenu}
          <SkipSheet
            dose={skipping}
            self={self}
            onClose={() => setSkipping(null)}
            onConfirm={(reason) => {
              if (skipping) act({ kind: 'skip', dose: skipping, reason }, t('meds.skippedToast', { name: skipping.name }));
              setSkipping(null);
            }}
          />
        </>
      }>
      {header}
      {body}
    </TabScreen>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  slotTabs: {
    gap: Spacing.xs,
    paddingBottom: Spacing.xs,
  },
  slotTab: {
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.pill,
    borderWidth: 1,
  },
  slotTabOn: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  slotTabOff: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  count: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.warningSoft,
  },
  countOn: {
    backgroundColor: colors.surface,
  },
}));
