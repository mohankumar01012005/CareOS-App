import { router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, Linking, Platform, View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { SosCalls } from '@/components/sos/SosParts';
import { AppText, Button, ErrorState, Icon, LoadingState, Notice, Screen, TopBar } from '@/components/ui';
import { Radius, Spacing } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { mapUrl } from '@/features/sos/contacts';
import { useAnswerSos, useSos } from '@/features/sos/use-sos';
import { useSessionStore } from '@/store/session-store';
import { formatTimeOfDay } from '@/utils/time';

/** One SOS: the sender sees who is coming; the family sees who, where, and can call or say "I am coming". */
export default function SosAlertScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { circle } = useActiveCircle();
  const circleId = circle?.id ?? '';
  const myId = useSessionStore((s) => s.user?.id);
  const sos = useSos(circleId, id);
  const answer = useAnswerSos(circleId, id);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const header = <TopBar title={t('sos.title')} onBack={goBack} />;

  if (!sos.data) {
    return (
      <Screen header={header}>
        {sos.isError ? (
          <ErrorState message={t(getErrorMessageKey(sos.error))} onRetry={() => sos.refetch()} retrying={sos.isFetching} />
        ) : (
          <LoadingState />
        )}
      </Screen>
    );
  }

  const { sentBy, helpers, location, createdAt, resolvedAt, resolvedBy } = sos.data;
  const idOf = (person: typeof sentBy) => person?.id ?? person?._id;
  const mine = idOf(sentBy) === myId;
  const coming = helpers.some((h) => idOf(h.user) === myId);
  const name = sentBy?.name ?? t('members.unknown');
  const time = formatTimeOfDay(createdAt) ?? '';

  const askOver = () => {
    const run = () => answer.mutate('resolve');
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.(t('sos.overConfirm'))) run();
      return;
    }
    Alert.alert(t(mine ? 'sos.safe' : 'sos.over'), t('sos.overConfirm'), [
      { text: t('common.back'), style: 'cancel' },
      { text: t('sos.overYes'), onPress: run },
    ]);
  };

  if (resolvedAt) {
    return (
      <Screen header={header} footer={<Button title={t('common.done')} icon="check" onPress={goBack} />}>
        <Notice
          tone="success"
          title={t('sos.isOver')}
          message={t('sos.overBy', { name: resolvedBy?.name ?? t('members.unknown'), time: formatTimeOfDay(resolvedAt) ?? '' })}
        />
      </Screen>
    );
  }

  return (
    <Screen
      header={header}
      footer={
        <Button title={t(mine ? 'sos.safe' : 'sos.over')} icon="check" variant="secondary" loading={answer.isPending} onPress={askOver} />
      }>
      <View style={styles.hero} accessibilityLiveRegion="polite">
        <Icon name="emergency" size={48} color="onPrimary" />
        <AppText variant="title" color="onPrimary" align="center">
          {mine ? t('sos.sent') : t('sos.needsHelp', { name })}
        </AppText>
        <AppText color="onPrimary" align="center">
          {t('sos.since', { time })}
        </AppText>
      </View>

      {helpers.length ? (
        <View style={styles.coming}>
          {helpers.map((h) => (
            <View key={idOf(h.user) ?? h.at} style={styles.row}>
              <Icon name="check" size={28} color="success" />
              <AppText variant="heading" color="onSuccessSoft" style={styles.flex}>
                {idOf(h.user) === myId ? t('sos.youAreComing') : t('sos.isComing', { name: h.user?.name ?? t('members.unknown') })}
              </AppText>
            </View>
          ))}
        </View>
      ) : (
        <Notice tone="warning" message={t(mine ? 'sos.waiting' : 'sos.nobodyYet')} />
      )}

      {answer.error ? <Notice tone="danger" message={t(getErrorMessageKey(answer.error))} /> : null}

      {mine ? (
        <>
          <AppText color="textSecondary">{t(location ? 'sos.locationSent' : 'sos.locationMissing')}</AppText>
          <SosCalls />
        </>
      ) : (
        <>
          {coming ? null : (
            <Button title={t('sos.iAmComing')} icon="walk" loading={answer.isPending} onPress={() => answer.mutate('helping')} />
          )}
          {sentBy?.phone ? (
            <Button title={t('members.callName', { name })} icon="call" variant="danger" onPress={() => void Linking.openURL(`tel:${sentBy.phone}`)} />
          ) : null}
          {location ? (
            <Button title={t('sos.openMap')} icon="openInNew" variant="secondary" onPress={() => void Linking.openURL(mapUrl(location))} />
          ) : (
            <AppText color="textSecondary">{t('sos.noLocation')}</AppText>
          )}
          <AppText variant="titleMd">{t('sos.moreHelp')}</AppText>
          <SosCalls />
        </>
      )}
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  hero: {
    alignItems: 'center',
    gap: Spacing.sm,
    padding: Spacing.xl,
    borderRadius: Radius.lg,
    backgroundColor: colors.danger,
  },
  coming: {
    gap: Spacing.sm,
    padding: Spacing.lg,
    borderRadius: Radius.md,
    backgroundColor: colors.successSoft,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
}));
