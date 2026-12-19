import { Redirect, router } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { getErrorMessageKey } from '@/api/errors';
import { TabBar } from '@/components/navigation/TabBar';
import { AppText, Button, EmptyState, ErrorState, LoadingState, Screen } from '@/components/ui';
import { useColors } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useSessionStore } from '@/store/session-store';
import { useSettingsStore } from '@/store/settings-store';

/**
 * Logged-in area with the bottom tab bar. Before showing tabs it makes sure a patient is chosen:
 * one patient → picked automatically; several → "choose patient"; none → add patient / join.
 */
export default function TabsLayout() {
  const colors = useColors();
  const { t } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const activeCircleId = useSessionStore((s) => s.activeCircleId);
  const setActiveCircle = useSessionStore((s) => s.setActiveCircle);
  const signOut = useSessionStore((s) => s.signOut);
  const { circle, circles, role } = useActiveCircle();
  const simpleMode = useSettingsStore((s) => s.simpleMode);

  const list = circles.data;
  const onlyCircleId = list?.length === 1 ? list[0].id : null;

  // One patient → pick it automatically. Saved patient removed → forget it.
  useEffect(() => {
    if (!list) return;
    if (onlyCircleId && activeCircleId !== onlyCircleId) setActiveCircle(onlyCircleId);
    else if (activeCircleId && !list.some((c) => c.id === activeCircleId)) setActiveCircle(null);
  }, [list, onlyCircleId, activeCircleId, setActiveCircle]);

  if (circles.isPending) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  if (circles.isError && !list) {
    return (
      <Screen>
        <ErrorState
          message={t(getErrorMessageKey(circles.error))}
          onRetry={() => circles.refetch()}
          retrying={circles.isFetching}
        />
        <Button title={t('auth.logout')} icon="logout" variant="ghost" onPress={() => signOut()} />
      </Screen>
    );
  }

  // New user with no patient yet.
  if (!list || list.length === 0) {
    return (
      <Screen
        footer={
          <>
            <Button title={t('circle.addPatient')} icon="add" onPress={() => router.push('/circle/create')} />
            <Button title={t('welcome.joinInvite')} icon="groupAdd" variant="accent" onPress={() => router.push('/invite')} />
          </>
        }>
        <AppText variant="title">{t('home.greeting', { name: user?.name ?? '' })}</AppText>
        <EmptyState icon="family" title={t('home.noPatientTitle')} message={t('home.noPatientMessage')} />
        <Button title={t('auth.logout')} icon="logout" variant="ghost" onPress={() => signOut()} />
      </Screen>
    );
  }

  // Several patients, none chosen yet.
  if (!circle && list.length > 1) return <Redirect href="/circle/choose" />;
  if (!circle) {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  // The patient's own account, or a phone set up for an elder: one simple screen, no tabs.
  if (role === 'CARE_RECEIVER' || simpleMode) return <Redirect href="/simple" />;

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}>
      <Tabs.Screen name="home" options={{ title: t('tabs.today') }} />
      <Tabs.Screen name="medicines" options={{ title: t('tabs.medicines') }} />
      <Tabs.Screen name="tasks" options={{ title: t('tabs.tasks') }} />
      <Tabs.Screen name="notes" options={{ title: t('tabs.notes') }} />
      <Tabs.Screen name="more" options={{ title: t('tabs.more') }} />
    </Tabs>
  );
}
