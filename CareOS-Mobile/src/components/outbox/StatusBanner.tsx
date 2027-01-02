import { router, usePathname } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useCallBar } from '@/components/calls/CallBar';
import { AppText, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, TouchTarget } from '@/constants/theme';
import { useColors } from '@/hooks/use-theme';
import { useMyEntries } from '@/features/outbox/store';
import { useIsOffline } from '@/hooks/use-network';
import { useSessionStore } from '@/store/session-store';

/** What the banner has to tell, shared with the root layout (the page below then skips the status bar space). */
export function useStatusBanner() {
  const offline = useIsOffline();
  const signedIn = useSessionStore((s) => s.status === 'signedIn');
  const entries = useMyEntries();
  // The page of a call says by itself when the internet is gone.
  const inCall = usePathname() === '/call';
  const waiting = signedIn ? entries.filter((e) => e.state === 'waiting').length : 0;
  const failed = signedIn ? entries.filter((e) => e.state === 'failed').length : 0;
  return { offline, waiting, failed, shown: !inCall && (offline || waiting + failed > 0) };
}

/**
 * Banner at the top of the app: no internet, entries waiting on this phone, or entries the server
 * refused. Tap to see the entries.
 */
export function StatusBanner() {
  const colors = useColors();
  const { t } = useTranslation();
  const { offline, waiting, failed, shown } = useStatusBanner();
  const insets = useSafeAreaInsets();
  const belowCall = useCallBar();
  const pathname = usePathname();
  const count = waiting + failed;

  if (!shown) return null;

  const color = failed ? 'onDangerSoft' : 'onWarningSoft';
  const lines = [
    failed ? t('outbox.failed', { count: failed }) : null,
    waiting ? t(offline ? 'outbox.offline' : 'outbox.banner', { count: waiting }) : null,
  ].filter(Boolean);
  if (!lines.length) lines.push(t('network.offlineMessage'));
  const canOpen = count > 0 && pathname !== '/waiting';

  return (
    <Pressable
      appear
      pressScale={1}
      disabled={!canOpen}
      onPress={() => router.push('/waiting')}
      style={[
        styles.banner,
        {
          paddingTop: (belowCall ? 0 : insets.top) + Spacing.sm,
          backgroundColor: failed ? colors.dangerSoft : colors.warningSoft,
          borderBottomColor: failed ? colors.dangerBorder : colors.warningBorder,
        },
      ]}
      accessibilityRole={canOpen ? 'button' : 'alert'}
      accessibilityLiveRegion="polite">
      <Icon name={failed ? 'error' : offline ? 'wifiOff' : 'time'} size={22} color={color} />
      <View style={styles.text}>
        {offline ? (
          <AppText variant="labelMd" color={color}>
            {t('network.offlineTitle')}
          </AppText>
        ) : null}
        {lines.map((line) => (
          <AppText key={line} variant="small" color={color}>
            {line}
          </AppText>
        ))}
      </View>
      {canOpen ? <Icon name="chevronRight" size={22} color={color} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: TouchTarget.min,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
  },
  text: {
    flex: 1,
  },
});
