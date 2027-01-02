import '@/i18n';

import regularIcons from 'expo-symbols/androidWeights/regular';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';

import { startsCovered } from '@/components/auth/cover';
import { LogoIntro, LogoPlaying, openedInHurry } from '@/components/brand/LogoIntro';
import { CallBar, useCallBar } from '@/components/calls/CallBar';
import { AccountDeletedDialog } from '@/components/auth/AccountDeletedDialog';
import { StatusBanner, useStatusBanner } from '@/components/outbox/StatusBanner';
import { PermissionQuestions } from '@/components/permissions/PermissionQuestions';
import { ICON_FONT } from '@/components/ui/Icon';
import { TopIsTaken } from '@/components/ui/SafeArea';
import { makeStyles, useColors, useIsDark } from '@/hooks/use-theme';
import { CallManager } from '@/features/calls/CallManager';
import { LiveUpdates } from '@/features/live/LiveUpdates';
import { HomeWidgets } from '@/features/widgets/HomeWidgets';
import { useStartAfterLogout } from '@/features/auth/use-start-after-logout';
import { NotificationsManager } from '@/features/notifications/NotificationsManager';
import { OutboxManager } from '@/features/outbox/OutboxManager';
import { useAppReady } from '@/hooks/use-settings-hydrated';
import { AppProviders } from '@/providers/AppProviders';
import { useSessionStore } from '@/store/session-store';

SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 350, fade: true });

/** How a screen comes in. Pages slide in from the side; forms come up from below; big changes just fade. */
const FORM = { animation: 'fade_from_bottom' } as const;
const FADE = { animation: 'fade' } as const;

/**
 * Noto Sans trimmed to Latin + Devanagari (Hindi/Marathi) + common symbols: ≈210 KB each instead of
 * ≈615 KB (Greek, Cyrillic, Vietnamese… removed), so the app is smaller and starts faster on low-end
 * phones. Other scripts fall back to the phone's fonts. Rebuild: see assets/fonts/README.md.
 */
const FONTS = {
  NotoSans_400Regular: require('../../assets/fonts/NotoSans-Regular.ttf'),
  NotoSans_600SemiBold: require('../../assets/fonts/NotoSans-SemiBold.ttf'),
  NotoSans_700Bold: require('../../assets/fonts/NotoSans-Bold.ttf'),
  // iPhones have their own icons.
  ...(Platform.OS === 'ios' ? null : { [ICON_FONT]: regularIcons.font }),
};

export default function RootLayout() {
  const colors = useColors();
  const styles = useStyles();
  const dark = useIsDark();
  const reduced = useReducedMotion();
  const form = reduced ? undefined : FORM;
  const fade = reduced ? undefined : FADE;
  // From the landing page both pages are one colour at that moment: nothing to fade.
  const logIn = () => (reduced || startsCovered() ? { animation: 'none' as const } : FADE);
  const ready = useAppReady();
  // If a font fails to load we still open the app with the system font rather than hang on the splash.
  const [fontsLoaded, fontError] = useFonts(FONTS);
  const fontsDone = fontsLoaded || !!fontError;
  const signedIn = useSessionStore((s) => s.status === 'signedIn');

  // The logo animation plays once per start, over the first page. Phones set to fewer animations skip it.
  const [intro, setIntro] = useState<'playing' | 'leaving' | 'done'>(() => (reduced || openedInHurry() ? 'done' : 'playing'));
  const hideSplash = useCallback(() => void SplashScreen.hideAsync(), []);
  const introLeaving = useCallback(() => setIntro('leaving'), []);
  const introDone = useCallback(() => setIntro('done'), []);

  useEffect(() => {
    if (ready && fontsDone && intro === 'done') hideSplash();
  }, [ready, fontsDone, intro, hideSplash]);

  // Keep the splash screen up until fonts, language and login state are loaded, so nothing flickers.
  if (!ready || !fontsDone) return null;

  return (
    <AppProviders>
      <StatusBar style={dark && intro !== 'playing' ? 'light' : 'dark'} />
      <GestureHandlerRootView style={styles.root}>
        <CallBar />
        <StatusBanner />
        <AfterLogout />
        <AccountDeletedDialog />
        <NotificationsManager />
        <OutboxManager />
        <LiveUpdates />
        <CallManager />
        <HomeWidgets />
        <PermissionQuestions ready={intro === 'done'} />
        <LogoPlaying value={intro === 'playing'}>
          <BelowBanner>
            <Stack
              screenOptions={{
                headerShown: false,
                animation: reduced ? 'none' : 'ios_from_right',
                contentStyle: { backgroundColor: colors.background },
              }}>
              {/* Open to everyone */}
              <Stack.Screen name="index" options={fade} />
              <Stack.Screen name="intro" options={fade} />
              <Stack.Screen name="terms" />
              <Stack.Screen name="google-login" options={fade} />
              <Stack.Screen name="facebook-login" options={fade} />
              <Stack.Screen name="invite/index" options={logIn} />
              <Stack.Screen name="invite/[token]" options={logIn} />

              {/* Only when logged out */}
              <Stack.Protected guard={!signedIn}>
                <Stack.Screen name="welcome" options={fade} />
                <Stack.Screen name="login" options={logIn} />
                <Stack.Screen name="phone-login" options={logIn} />
                <Stack.Screen name="register" options={logIn} />
                <Stack.Screen name="forgot-password" options={logIn} />
              </Stack.Protected>

              {/* Only when logged in */}
              <Stack.Protected guard={signedIn}>
                <Stack.Screen name="(tabs)" options={fade} />
                <Stack.Screen name="circle/create" options={form} />
                <Stack.Screen name="circle/choose" options={fade} />
                <Stack.Screen name="medicine/all" />
                <Stack.Screen name="medicine/[id]" />
                <Stack.Screen name="medicine/add" options={form} />
                <Stack.Screen name="medicine/shopping" />
                <Stack.Screen name="visits" />
                <Stack.Screen name="visit/add" options={form} />
                <Stack.Screen name="visit/[id]" />
                <Stack.Screen name="task/add" options={form} />
                <Stack.Screen name="task/[id]" />
                <Stack.Screen name="note/add" options={form} />
                <Stack.Screen name="note/[id]" />
                <Stack.Screen name="health/record" options={form} />
                <Stack.Screen name="health/reading/[id]" />
                <Stack.Screen name="health/trends" />
                <Stack.Screen name="health/brief" />
                <Stack.Screen name="health/alerts" />
                <Stack.Screen name="health/ranges" />
                <Stack.Screen name="documents" />
                <Stack.Screen name="documents/add" options={form} />
                <Stack.Screen name="documents/[id]" />
                <Stack.Screen name="documents/emergency" />
                <Stack.Screen name="emergency-card" />
                <Stack.Screen name="circle/members" />
                <Stack.Screen name="circle/patient" />
                <Stack.Screen name="circle/edit" options={form} />
                <Stack.Screen name="chats" />
                <Stack.Screen name="chat/[id]" />
                <Stack.Screen name="contact/[id]" />
                <Stack.Screen name="calls" />
                <Stack.Screen name="call" options={{ ...fade, gestureEnabled: false }} />
                <Stack.Screen name="starred" />
                <Stack.Screen name="notifications" />
                <Stack.Screen name="waiting" />
                <Stack.Screen name="profile" />
                <Stack.Screen name="help" />
                <Stack.Screen name="settings" />
                <Stack.Screen name="search" />
                <Stack.Screen name="summary" />
                <Stack.Screen name="open" options={fade} />
                <Stack.Screen name="simple" options={fade} />
                <Stack.Screen name="sos" options={fade} />
                <Stack.Screen name="sos/[id]" />
              </Stack.Protected>
            </Stack>
          </BelowBanner>
        </LogoPlaying>
        {intro !== 'done' && <LogoIntro onShown={hideSplash} onLeaving={introLeaving} onDone={introDone} />}
      </GestureHandlerRootView>
    </AppProviders>
  );
}

function AfterLogout() {
  useStartAfterLogout();
  return null;
}

function BelowBanner({ children }: { children: ReactNode }) {
  return <TopIsTaken value={[useStatusBanner().shown, useCallBar()].includes(true)}>{children}</TopIsTaken>;
}

const useStyles = makeStyles((colors) => ({
  root: {
    flex: 1,
    backgroundColor: colors.background,
  },
}));
