import '@/i18n';

import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';

import { StatusBanner } from '@/components/outbox/StatusBanner';
import { makeStyles, useColors, useIsDark } from '@/hooks/use-theme';
import { LiveUpdates } from '@/features/live/LiveUpdates';
import { HomeWidgets } from '@/features/widgets/HomeWidgets';
import { NotificationsManager } from '@/features/notifications/NotificationsManager';
import { OutboxManager } from '@/features/outbox/OutboxManager';
import { useAppReady } from '@/hooks/use-settings-hydrated';
import { AppProviders } from '@/providers/AppProviders';
import { useSessionStore } from '@/store/session-store';

SplashScreen.preventAutoHideAsync();

/**
 * Noto Sans trimmed to Latin + Devanagari (Hindi/Marathi) + common symbols: ≈210 KB each instead of
 * ≈615 KB (Greek, Cyrillic, Vietnamese… removed), so the app is smaller and starts faster on low-end
 * phones. Other scripts fall back to the phone's fonts. Rebuild: see assets/fonts/README.md.
 */
const FONTS = {
  NotoSans_400Regular: require('../../assets/fonts/NotoSans-Regular.ttf'),
  NotoSans_600SemiBold: require('../../assets/fonts/NotoSans-SemiBold.ttf'),
  NotoSans_700Bold: require('../../assets/fonts/NotoSans-Bold.ttf'),
};

export default function RootLayout() {
  const colors = useColors();
  const styles = useStyles();
  const dark = useIsDark();
  const ready = useAppReady();
  // If a font fails to load we still open the app with the system font rather than hang on the splash.
  const [fontsLoaded, fontError] = useFonts(FONTS);
  const fontsDone = fontsLoaded || !!fontError;
  const signedIn = useSessionStore((s) => s.status === 'signedIn');

  useEffect(() => {
    if (ready && fontsDone) SplashScreen.hideAsync();
  }, [ready, fontsDone]);

  // Keep the splash screen up until fonts, language and login state are loaded, so nothing flickers.
  if (!ready || !fontsDone) return null;

  return (
    <AppProviders>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <View style={styles.root}>
        <StatusBanner />
        <NotificationsManager />
        <OutboxManager />
        <LiveUpdates />
        <HomeWidgets />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}>
          {/* Open to everyone */}
          <Stack.Screen name="index" />
          <Stack.Screen name="language" />
          <Stack.Screen name="intro" />
          <Stack.Screen name="terms" />
          <Stack.Screen name="invite/index" />
          <Stack.Screen name="invite/[token]" />

          {/* Only when logged out */}
          <Stack.Protected guard={!signedIn}>
            <Stack.Screen name="welcome" />
            <Stack.Screen name="login" />
            <Stack.Screen name="phone-login" />
            <Stack.Screen name="register" />
            <Stack.Screen name="forgot-password" />
          </Stack.Protected>

          {/* Only when logged in */}
          <Stack.Protected guard={signedIn}>
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="circle/create" />
            <Stack.Screen name="circle/choose" />
            <Stack.Screen name="medicine/all" />
            <Stack.Screen name="medicine/[id]" />
            <Stack.Screen name="medicine/add" />
            <Stack.Screen name="medicine/shopping" />
            <Stack.Screen name="visits" />
            <Stack.Screen name="visit/add" />
            <Stack.Screen name="visit/[id]" />
            <Stack.Screen name="task/add" />
            <Stack.Screen name="task/[id]" />
            <Stack.Screen name="note/add" />
            <Stack.Screen name="health/record" />
            <Stack.Screen name="health/trends" />
            <Stack.Screen name="health/brief" />
            <Stack.Screen name="health/alerts" />
            <Stack.Screen name="health/ranges" />
            <Stack.Screen name="documents" />
            <Stack.Screen name="documents/add" />
            <Stack.Screen name="documents/emergency" />
            <Stack.Screen name="circle/members" />
            <Stack.Screen name="circle/edit" />
            <Stack.Screen name="notifications" />
            <Stack.Screen name="waiting" />
            <Stack.Screen name="profile" />
            <Stack.Screen name="help" />
            <Stack.Screen name="search" />
            <Stack.Screen name="summary" />
            <Stack.Screen name="open" />
            <Stack.Screen name="simple" />
            <Stack.Screen name="sos" />
            <Stack.Screen name="sos/[id]" />
          </Stack.Protected>
        </Stack>
      </View>
    </AppProviders>
  );
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
}));
