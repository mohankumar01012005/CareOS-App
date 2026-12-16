import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { useIsOffline } from '@/hooks/use-network';

import { AppText } from './AppText';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';

/** Shared loading / empty / error states so every screen handles them the same way. */

export function LoadingState({ message }: { message?: string }) {
  const { t } = useTranslation();
  const offline = useIsOffline();
  // Offline with nothing saved yet: say so instead of spinning forever.
  // The data loads by itself when the internet comes back.
  if (offline) {
    return <EmptyState icon="wifiOff" title={t('network.notSavedTitle')} message={t('network.notSavedMessage')} />;
  }
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <ActivityIndicator size="large" color={Colors.primary} />
      <AppText color="textSecondary" align="center">
        {message ?? t('common.loading')}
      </AppText>
    </View>
  );
}

type EmptyStateProps = {
  icon?: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({ icon = 'info', title, message, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View style={styles.center}>
      <View style={styles.iconCircle}>
        <Icon name={icon} size={40} color="primary" />
      </View>
      <AppText variant="heading" align="center">
        {title}
      </AppText>
      {message ? (
        <AppText color="textSecondary" align="center">
          {message}
        </AppText>
      ) : null}
      {actionLabel && onAction ? <Button title={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

type ErrorStateProps = {
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
};

export function ErrorState({ message, onRetry, retrying }: ErrorStateProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.center} accessibilityLiveRegion="polite">
      <View style={[styles.iconCircle, { backgroundColor: Colors.dangerSoft }]}>
        <Icon name="error" size={40} color="danger" />
      </View>
      <AppText variant="heading" align="center">
        {t('errors.title')}
      </AppText>
      <AppText color="textSecondary" align="center">
        {message}
      </AppText>
      {onRetry ? (
        <Button title={t('common.tryAgain')} icon="refresh" variant="secondary" onPress={onRetry} loading={retrying} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.md,
    padding: Spacing.xl,
  },
  iconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
