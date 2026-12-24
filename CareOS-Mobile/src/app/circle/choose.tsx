import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { getErrorMessageKey } from '@/api/errors';
import { PatientCard } from '@/components/circle/PatientCard';
import { AppText, Button, ErrorState, LoadingState, Screen, ScreenHeader } from '@/components/ui';
import { PullRefresh } from '@/components/ui/PullRefresh';
import { Spacing } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useCircles } from '@/features/circles/use-circles';
import { useSessionStore } from '@/store/session-store';

/** "Whose care do you want to see?" — shown when the user belongs to more than one circle. */
export default function ChooseCircleScreen() {
  const colors = useColors();
  const { t } = useTranslation();
  const circles = useCircles();
  const activeCircleId = useSessionStore((s) => s.activeCircleId);
  const setActiveCircle = useSessionStore((s) => s.setActiveCircle);
  const hasActive = !!circles.data?.some((c) => c.id === activeCircleId);

  const choose = (id: string) => {
    setActiveCircle(id);
    if (hasActive && router.canGoBack()) router.back();
    else router.replace('/home');
  };

  return (
    <Screen
      refreshControl={
        <PullRefresh refreshing={circles.isRefetching} onRefresh={() => void circles.refetch()} colors={[colors.primary]} />
      }
      footer={
        <>
          <Button title={t('circle.addPatient')} icon="add" variant="secondary" onPress={() => router.push('/circle/create')} />
          <Button title={t('invite.haveInvite')} icon="link" variant="ghost" onPress={() => router.push('/invite')} />
        </>
      }>
      <ScreenHeader title={t('circle.chooseTitle')} showBack={hasActive} />
      <AppText color="textSecondary">{t('circle.chooseSubtitle')}</AppText>

      {circles.isPending ? (
        <LoadingState />
      ) : circles.isError && !circles.data ? (
        <ErrorState
          message={t(getErrorMessageKey(circles.error))}
          onRetry={() => circles.refetch()}
          retrying={circles.isFetching}
        />
      ) : (
        <View style={styles.list}>
          {circles.data?.map((c) => (
            <PatientCard key={c.id} circle={c} selected={c.id === activeCircleId} onPress={() => choose(c.id)} />
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: Spacing.md,
  },
});
