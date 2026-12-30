import type { ParseKeys, TFunction } from 'i18next';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, EmptyState, Icon, type IconName, Pill, Screen, Toast, TopBar, useConfirm } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Spacing, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { useCircles } from '@/features/circles/use-circles';
import { UNITS, formatReading } from '@/features/health/labels';
import { FEELING_ICON } from '@/features/checkin/checkin';
import { fileLabel } from '@/features/chat/file-label';
import { rupees } from '@/features/expenses/money';
import { retryEntry, sendWaiting } from '@/features/outbox/outbox';
import { routineIcon, routineLabel } from '@/features/routine/routine';
import { useMyEntries, useOutbox, type OutboxEntry } from '@/features/outbox/store';
import { dayTime } from '@/utils/date-labels';

/** Entries saved on this phone that the family cannot see yet. */
export default function WaitingScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const circles = useCircles();
  const entries = useMyEntries().filter((e) => e.state !== 'sent');
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const closeToast = useCallback(() => setToast(null), []);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const many = (circles.data?.length ?? 0) > 1;

  const run = async (work: () => Promise<void>) => {
    setSending(true);
    await work();
    setSending(false);
    if (useOutbox.getState().entries.some((e) => e.state === 'waiting')) setToast(t('outbox.stillOffline'));
  };

  const { ask, confirmDialog } = useConfirm();
  const confirmRemove = (entry: OutboxEntry) =>
    ask({
      icon: 'delete',
      title: t('outbox.removeTitle'),
      message: t('outbox.removeConfirm'),
      confirmLabel: t('outbox.remove'),
      // Without its expense, the photo of the bill has no place to go.
      onConfirm: () => useOutbox.getState().remove([entry.id, ...entries.filter((e) => e.kind === 'expenseBill' && e.body.expenseId === entry.id).map((e) => e.id)]),
    });

  return (
    <View style={styles.root}>
      <Screen
        header={<TopBar title={t('outbox.title')} onBack={goBack} />}
        footer={
          entries.some((e) => e.state === 'waiting') ? (
            <Button title={t('outbox.sendNow')} icon="refresh" loading={sending} onPress={() => void run(sendWaiting)} />
          ) : undefined
        }>
        {entries.length ? (
          <AppText color="textSecondary">{t('outbox.intro')}</AppText>
        ) : (
          <EmptyState icon="check" title={t('outbox.emptyTitle')} message={t('outbox.emptyMessage')} />
        )}
        {entries.map((e) => {
          const { icon, text } = describe(t, e);
          const failed = e.state === 'failed';
          const patient = many ? circles.data?.find((c) => c.id === e.circleId)?.careRecipient?.fullName : null;
          return (
            <Appear key={e.id} style={[styles.card, failed && styles.failed]}>
              <View style={styles.row}>
                <Icon name={icon} size={28} color="primary" />
                <View style={styles.flex}>
                  <AppText variant="label" numberOfLines={3}>
                    {text}
                  </AppText>
                  <AppText variant="small" color="textSecondary">
                    {[patient, dayTime(t, e.at)].filter(Boolean).join(' • ')}
                  </AppText>
                </View>
                <Pill
                  tone={failed ? 'danger' : 'warning'}
                  icon={failed ? 'error' : 'time'}
                  iconSize={14}
                  label={t(failed ? 'outbox.notSaved' : 'outbox.waiting')}
                />
              </View>
              {e.reason ? <AppText color="onDangerSoft">{t(e.reason as ParseKeys)}</AppText> : null}
              <View style={styles.row}>
                {failed ? (
                  <View style={styles.flex}>
                    <Button
                      title={t('outbox.tryAgain')}
                      variant="secondary"
                      disabled={sending}
                      onPress={() => void run(() => retryEntry(e.id))}
                    />
                  </View>
                ) : null}
                <View style={styles.flex}>
                  <Button title={t('outbox.remove')} icon="delete" variant="dangerSoft" disabled={sending} onPress={() => confirmRemove(e)} />
                </View>
              </View>
            </Appear>
          );
        })}
      </Screen>
      {confirmDialog}
      <Toast visible={!!toast} message={toast ?? ''} okLabel={t('common.ok')} onClose={closeToast} bottom={Spacing.xl * 4} />
    </View>
  );
}

function describe(t: TFunction, e: OutboxEntry): { icon: IconName; text: string } {
  switch (e.kind) {
    case 'dose':
      return { icon: 'medicine', text: t(e.body.status === 'TAKEN' ? 'outbox.given' : 'outbox.skipped', { name: e.body.name }) };
    case 'note':
      return { icon: 'notes', text: e.body.content };
    case 'noteFile':
      return { icon: e.body.kind === 'PHOTO' ? 'photo' : 'mic', text: t(e.body.kind === 'PHOTO' ? 'notes.files.photo' : 'notes.files.voice') };
    case 'vital':
      return {
        icon: 'health',
        text: [t(`vitals.${e.body.vitalType}`), formatReading(e.body.vitalType, e.body.measurements), UNITS[e.body.vitalType]]
          .filter(Boolean)
          .join(' '),
      };
    case 'symptom':
      return { icon: 'warning', text: t(`health.symptoms.${e.body.symptomCategory}`) };
    case 'task':
      return { icon: 'tasks', text: t('outbox.newTask', { title: e.body.title }) };
    case 'routine':
      return { icon: routineIcon(e.body), text: routineLabel(t, e.body) };
    case 'checkin':
      return { icon: FEELING_ICON[e.body.feeling], text: t(`checkin.feelings.${e.body.feeling}`) };
    case 'expense':
      return { icon: 'rupee', text: [rupees(e.body.amount), t(`expenses.categories.${e.body.category}`), e.body.note].filter(Boolean).join(' • ') };
    case 'expenseBill':
      return { icon: 'photo', text: t('expenses.bill') };
    case 'expensePayment':
      return { icon: 'swap', text: `${t('expenses.payment')}: ${rupees(e.body.amount)}` };
    case 'chat':
      return { icon: 'chat', text: fileLabel(t, e.body.file ?? e.body.forward?.file) ?? e.body.text };
    case 'taskStatus':
      return { icon: 'tasks', text: t(e.body.status === 'COMPLETED' ? 'outbox.taskDone' : 'outbox.taskOpen', { title: e.body.title }) };
  }
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  card: {
    ...cardSurface(colors),
    gap: Spacing.md,
    padding: Spacing.md,
  },
  failed: {
    borderColor: colors.danger,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
}));
