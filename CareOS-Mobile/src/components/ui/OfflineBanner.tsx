import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Spacing } from '@/constants/theme';
import { useIsOffline } from '@/hooks/use-network';

import { AppText } from './AppText';
import { Icon } from './Icon';

/** Soft amber "No internet" banner at the top of the app whenever the phone is offline. */
export function OfflineBanner() {
  const { t } = useTranslation();
  const isOffline = useIsOffline();
  const insets = useSafeAreaInsets();

  if (!isOffline) return null;

  return (
    <View
      style={[styles.banner, { paddingTop: insets.top + Spacing.sm }]}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite">
      <Icon name="wifiOff" size={22} color="onWarningSoft" />
      <View style={styles.text}>
        <AppText variant="labelMd" color="onWarningSoft">
          {t('network.offlineTitle')}
        </AppText>
        <AppText variant="small" color="onWarningSoft">
          {t('network.offlineMessage')}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    backgroundColor: Colors.warningSoft,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(217,138,0,0.3)',
  },
  text: {
    flex: 1,
  },
});
