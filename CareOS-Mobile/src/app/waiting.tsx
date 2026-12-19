import type { ParseKeys, TFunction } from 'i18next';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';

import { AppText, Button, EmptyState, Icon, type IconName, Pill, Screen, Toast, TopBar } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';
import { useCircles } from '@/features/circles/use-circles';
import { UNITS, formatReading } from '@/features/health/labels';
import { retryEntry, sendWaiting } from '@/features/outbox/outbox';
import { useMyEntries, useOutbox, type OutboxEntry } from '@/features/outbox/store';
import { dayTime } from '@/utils/date-labels';

/** Entries saved on this phone that the family cannot see yet. */
export default function WaitingScreen() {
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

  const confirmRemove = (entry: OutboxEntry) =>
    Alert.alert(t('outbox.removeTitle'), t('outbox.removeConfirm'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('outbox.remove'), style: 'destructive', onPress: () => useOutbox.getState().remove([entry.id]) },
    ]);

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
            <View key={e.id} style={[styles.card, failed && styles.failed]}>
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
            </View>
          );
        })}
      </Screen>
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
    case 'taskStatus':
      return { icon: 'tasks', text: t(e.body.status === 'COMPLETED' ? 'outbox.taskDone' : 'outbox.taskOpen', { title: e.body.title }) };
  }
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  flex: {
    flex: 1,
  },
  card: {
    gap: Spacing.md,
    padding: Spacing.md,
    backgroundColor: Colors.surface,
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  failed: {
    borderColor: Colors.danger,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
});
