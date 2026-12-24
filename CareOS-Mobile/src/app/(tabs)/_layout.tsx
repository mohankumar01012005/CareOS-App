import { Redirect, router } from 'expo-router';
import { Tabs, type BottomTabNavigationOptions } from 'expo-router/js-tabs';
import { createRef, useEffect, useState, type ComponentRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Easing, type View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';

import { getErrorMessageKey } from '@/api/errors';
import { TabBar } from '@/components/navigation/TabBar';
import { AppText, Button, EmptyState, ErrorState, LoadingState, Screen } from '@/components/ui';
import { BehindGlass, type GlassTarget } from '@/components/ui/Glass';
import { Motion } from '@/constants/motion';
import { useColors } from '@/hooks/use-theme';
import { useActiveCircle } from '@/features/circles/use-circles';
import { useSessionStore } from '@/store/session-store';
import { useSettingsStore } from '@/store/settings-store';

/**
 * Changing tabs: the old page fades out first, then the new one fades in with a small slide from its
 * side. The two are never readable at the same time.
 */
const TAB_MOTION: BottomTabNavigationOptions = {
  animation: 'shift',
  transitionSpec: { animation: 'timing', config: { duration: Motion.tab, easing: Easing.out(Easing.cubic) } },
  sceneStyleInterpolator: ({ current }) => ({
    sceneStyle: {
      opacity: current.progress.interpolate({ inputRange: [-1, -0.6, 0, 0.6, 1], outputRange: [0, 0, 1, 0, 0] }),
      transform: [{ translateX: current.progress.interpolate({ inputRange: [-1, 0, 1], outputRange: [-24, 0, 24] }) }],
    },
  }),
};

const TABS = ['home', 'medicines', 'tasks', 'notes', 'more'] as const;

/**
 * Logged-in area with the bottom tab bar. Before showing tabs it makes sure a patient is chosen:
 * one patient → picked automatically; several → "choose patient"; none → add patient / join.
 */
export default function TabsLayout() {
  const colors = useColors();
  const reduced = useReducedMotion();
  const { t } = useTranslation();
  const user = useSessionStore((s) => s.user);
  const activeCircleId = useSessionStore((s) => s.activeCircleId);
  const setActiveCircle = useSessionStore((s) => s.setActiveCircle);
  const signOut = useSessionStore((s) => s.signOut);
  const { circle, circles, role } = useActiveCircle();
  const simpleMode = useSettingsStore((s) => s.simpleMode);

  // Each tab's page, so the glass bar can blur the one that is open.
  const [pages] = useState<Record<string, GlassTarget>>(() => Object.fromEntries(TABS.map((name) => [name, createRef<ComponentRef<typeof View>>()])));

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
      tabBar={(props) => <TabBar {...props} target={pages[props.state.routes[props.state.index].name]} />}
      screenLayout={({ children, route }) => <BehindGlass target={pages[route.name]}>{children}</BehindGlass>}
      screenOptions={{ ...(reduced ? null : TAB_MOTION), headerShown: false, sceneStyle: { backgroundColor: colors.background } }}>
      <Tabs.Screen name="home" options={{ title: t('tabs.today') }} />
      <Tabs.Screen name="medicines" options={{ title: t('tabs.medicines') }} />
      <Tabs.Screen name="tasks" options={{ title: t('tabs.tasks') }} />
      <Tabs.Screen name="notes" options={{ title: t('tabs.notes') }} />
      <Tabs.Screen name="more" options={{ title: t('tabs.more') }} />
    </Tabs>
  );
}
