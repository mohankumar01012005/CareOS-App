import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { WITH_MODES, type WithMode, type WithPatient } from '@/api/circles.api';
import { getErrorMessageKey } from '@/api/errors';
import { AppText, Button, Card, Chip, Notice } from '@/components/ui';
import { Spacing } from '@/constants/theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useCircleMembers } from '@/features/circles/use-members';
import { canBeWith, canMark, isWith, useAskWithPatient, useSetWithPatient } from '@/features/routine/with-patient';
import { makeStyles } from '@/hooks/use-theme';

/** Today only / Always, and "No" where it can be taken back. */
export function WithChoices({ state, busy, onPick }: { state?: WithPatient; busy?: boolean; onPick: (mode: WithMode) => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const now = isWith(state) ? state?.mode : 'OFF';
  return (
    <View style={styles.wrap}>
      {WITH_MODES.map((mode) => (
        <Chip key={mode} label={t(`with.modes.${mode}`)} selected={now === mode && !state?.asked} onPress={busy ? undefined : () => onPick(mode)} />
      ))}
    </View>
  );
}

/** On the routine page: who can mark, who asks for it, and "I am with Papa" for me. */
export function WithPatientCard() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { circle, role, can } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const members = useCircleMembers(circleId).data?.members;
  const ask = useAskWithPatient(circleId);
  const set = useSetWithPatient(circleId);
  if (!circle || !role) return null;

  const patient = circle.careRecipient?.fullName ?? circle.name;
  const mine = canMark(circle);
  const names = members?.filter((m) => isWith(m.withPatient)).map((m) => m.user?.name ?? t('members.unknown'));
  const asking = can.allowRoutine ? (members ?? []).filter((m) => m.withPatient?.asked && !isWith(m.withPatient)) : [];
  const setMine = (mode: WithMode) => circle.memberId && set.mutate({ memberId: circle.memberId, mode });
  const error = ask.error ?? set.error;

  return (
    <>
      {asking.map((m) => (
        <Button
          key={m.id}
          title={t('with.asks', { name: m.user?.name ?? t('members.unknown') })}
          icon="groupAdd"
          onPress={() => router.push({ pathname: '/circle/members', params: { manage: m.user?.id ?? '' } })}
        />
      ))}
      <Card style={styles.card}>
        {names ? <AppText variant="label">{names.length ? t('with.names', { names: names.join(', ') }) : t('with.nobody')}</AppText> : null}
        <AppText variant="small" color="textSecondary">
          {t('with.help', { name: patient })}
        </AppText>
        {error ? <Notice tone="danger" message={t(getErrorMessageKey(error))} /> : null}
        {!canBeWith(role) ? null : can.allowRoutine ? (
          <>
            <AppText variant="labelMd">{t('with.question', { name: patient })}</AppText>
            <WithChoices state={circle.withPatient} busy={set.isPending} onPick={setMine} />
          </>
        ) : mine ? (
          role === 'FAMILY_MEMBER' ? (
            <Button title={t('with.leave', { name: patient })} variant="ghost" loading={set.isPending} onPress={() => setMine('OFF')} />
          ) : null
        ) : circle.withPatient?.asked ? (
          <Notice tone="info" icon="time" message={t('with.waiting')} />
        ) : (
          <>
            <Button title={t('with.ask', { name: patient })} icon="heart" loading={ask.isPending} onPress={() => ask.mutate()} />
            <AppText variant="small" color="textSecondary">
              {t('with.askHelp')}
            </AppText>
          </>
        )}
      </Card>
    </>
  );
}

const useStyles = makeStyles(() => ({
  card: { gap: Spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
}));
