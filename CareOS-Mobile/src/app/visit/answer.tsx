import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import type { DoctorVisit } from '@/api/visits.api';
import { DateField } from '@/components/form/DateField';
import { TimeSheet } from '@/components/form/TimeSheet';
import { AppText, Button, ErrorState, Icon, Input, LoadingState, SaveError, Screen, TopBar, useConfirm } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useAnswerMessage } from '@/features/visits/answer-message';
import { useAnswerVisit, useVisit } from '@/features/visits/use-visits';
import { canAnswer, visitWhen } from '@/features/visits/visits';
import { makeStyles } from '@/hooks/use-theme';
import { useSessionStore } from '@/store/session-store';
import { formatClock, localDateString } from '@/utils/time';

/** The visit's doctor moves it to a new day and time, or cancels it; a reason is optional. */
export default function AnswerVisitScreen() {
  const { t } = useTranslation();
  const { id = '', mode } = useLocalSearchParams<{ id: string; mode?: 'reschedule' | 'cancel' }>();
  const cancel = mode === 'cancel';
  const { circle } = useActiveCircle();
  const { visit, list } = useVisit(circle?.id ?? '', id);
  const me = useSessionStore((s) => s.user?.id);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace({ pathname: '/visit/[id]', params: { id } }));
  const header = <TopBar title={t(cancel ? 'visits.cancelVisitTitle' : 'visits.rescheduleTitle')} onBack={goBack} />;

  if (!circle || !visit || !canAnswer(visit, me)) {
    return (
      <Screen header={header}>
        {list.isFetching ? (
          <LoadingState />
        ) : (
          <ErrorState message={t(list.error ? getErrorMessageKey(list.error) : visit ? 'visits.notPlanned' : 'visits.gone')} onRetry={() => list.refetch()} />
        )}
      </Screen>
    );
  }
  return <AnswerForm key={visit.id} circleId={circle.id} visit={visit} cancel={cancel} header={header} onDone={goBack} />;
}

function AnswerForm({
  circleId,
  visit,
  cancel,
  header,
  onDone,
}: {
  circleId: string;
  visit: DoctorVisit;
  cancel: boolean;
  header: React.ReactNode;
  onDone: () => void;
}) {
  const styles = useStyles();
  const { t } = useTranslation();
  const answer = useAnswerVisit(circleId, visit.id);
  const showMessage = useAnswerMessage((s) => s.set);
  // Kept from when the screen opened, so a live update does not change what is being chosen.
  const [start] = useState(() => ({ date: visit.date < localDateString() ? localDateString() : visit.date, time: visit.time ?? null, editVersion: visit.editVersion }));
  const [date, setDate] = useState(start.date);
  const [time, setTime] = useState<string | null>(start.time);
  const [note, setNote] = useState('');
  const [timeOpen, setTimeOpen] = useState(false);
  const same = date === visit.date && (time ?? null) === (visit.time ?? null);
  const clock = formatClock(time) ?? t('taskForm.noTime');

  const send = () => {
    const body = cancel
      ? { answer: 'CANCEL' as const, note: note.trim() || null, editVersion: start.editVersion }
      : { answer: 'RESCHEDULE' as const, date, time, note: note.trim() || null, editVersion: start.editVersion };
    answer.mutate(body, {
      onSuccess: () => {
        showMessage(t(cancel ? 'visits.cancelledToast' : 'visits.rescheduledToast'));
        onDone();
      },
    });
  };
  const { ask, confirmDialog } = useConfirm();
  const submit = () =>
    cancel
      ? ask({
          icon: 'cancel',
          title: t('visits.cancelVisitTitle'),
          message: t('visits.cancelAsk'),
          confirmLabel: t('visits.sendCancel'),
          cancelLabel: t('common.back'),
          onConfirm: send,
        })
      : send();

  return (
    <Screen
      header={header}
      footer={
        <>
          <SaveError error={answer.error} onReload={async () => answer.reset()} />
          {!cancel && same ? (
            <AppText variant="small" color="textSecondary" align="center">
              {t('visits.sameTime')}
            </AppText>
          ) : null}
          <Button
            title={t(cancel ? 'visits.sendCancel' : 'visits.sendReschedule')}
            icon={cancel ? 'cancel' : 'appointment'}
            variant={cancel ? 'danger' : 'primary'}
            loading={answer.isPending}
            disabled={!cancel && same}
            onPress={submit}
          />
        </>
      }>
      <Appear style={styles.card}>
        <AppText variant="titleMd">{visitWhen(t, visit)}</AppText>
        <AppText>{[visit.doctorName, visit.place].filter(Boolean).join(' • ')}</AppText>
        {visit.reason ? (
          <AppText variant="small" color="textSecondary">
            {visit.reason}
          </AppText>
        ) : null}
      </Appear>

      {!cancel ? (
        <>
          <DateField label={t('visits.newDay')} value={date} onChange={setDate} />
          <View style={styles.field}>
            <AppText variant="label">{t('visits.newTime')}</AppText>
            <Pressable
              onPress={() => setTimeOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={`${t('visits.newTime')}: ${clock}`}
              style={styles.box}>
              <Icon name="time" size={22} color={time ? 'primary' : 'textSecondary'} />
              <AppText color={time ? 'text' : 'textSecondary'} style={styles.flex}>
                {clock}
              </AppText>
              <Icon name="expand" size={22} color="textSecondary" />
            </Pressable>
          </View>
        </>
      ) : null}

      <Input
        label={t('visits.answerNote')}
        value={note}
        onChangeText={setNote}
        placeholder={t(cancel ? 'visits.cancelNotePlaceholder' : 'visits.rescheduleNotePlaceholder')}
        multiline
        maxLength={500}
        style={styles.multiline}
      />

      <TimeSheet
        visible={timeOpen}
        value={time}
        onClose={() => setTimeOpen(false)}
        onPick={(picked) => {
          setTime(picked);
          setTimeOpen(false);
        }}
      />
      {confirmDialog}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  card: { ...cardSurface(colors), padding: Spacing.lg, gap: Spacing.xs },
  field: { gap: Spacing.sm },
  box: {
    ...cardSurface(colors),
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
  },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
}));
