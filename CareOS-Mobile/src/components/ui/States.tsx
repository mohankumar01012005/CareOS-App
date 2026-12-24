import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { Illustration, type IllustrationName } from '@/components/illustrations/Illustration';
import { Spacing } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';
import { useIsOffline } from '@/hooks/use-network';

import { AppText } from './AppText';
import { Appear } from './Appear';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';

/** Shared loading / empty / error states so every screen handles them the same way. */

export function LoadingState({ message }: { message?: string }) {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const offline = useIsOffline();
  // Offline with nothing saved yet: say so instead of spinning forever.
  // The data loads by itself when the internet comes back.
  if (offline) {
    return <EmptyState icon="wifiOff" title={t('network.notSavedTitle')} message={t('network.notSavedMessage')} />;
  }
  return (
    // Waits a moment: when the data is quick, no spinner flashes by.
    <Appear from={0} delay={250} style={styles.center} accessibilityLiveRegion="polite">
      <ActivityIndicator size="large" color={colors.primary} />
      <AppText color="textSecondary" align="center">
        {message ?? t('common.loading')}
      </AppText>
    </Appear>
  );
}

/** The drawing for each icon; icons without one keep the simple circle. */
const ART: Partial<Record<IconName, IllustrationName>> = {
  medicine: 'medicines',
  family: 'family',
  notes: 'notes',
  tasks: 'tasks',
  check: 'allDone',
  doneAll: 'allDone',
  folder: 'documents',
  bell: 'bell',
  search: 'search',
  trend: 'trend',
  wifiOff: 'offline',
};

type EmptyStateProps = {
  icon?: IconName;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
};

export function EmptyState({ icon = 'info', title, message, actionLabel, onAction }: EmptyStateProps) {
  const styles = useStyles();
  const art = ART[icon];
  return (
    <Appear style={styles.center}>
      {art ? (
        <Appear from={0} duration={450} grow>
          <Illustration name={art} width={180} />
        </Appear>
      ) : (
        <View style={styles.iconCircle}>
          <Icon name={icon} size={40} color="primary" />
        </View>
      )}
      <AppText variant="heading" align="center">
        {title}
      </AppText>
      {message ? (
        <AppText color="textSecondary" align="center">
          {message}
        </AppText>
      ) : null}
      {actionLabel && onAction ? <Button title={actionLabel} onPress={onAction} /> : null}
    </Appear>
  );
}

type ErrorStateProps = {
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
};

export function ErrorState({ message, onRetry, retrying }: ErrorStateProps) {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <Appear style={styles.center} accessibilityLiveRegion="polite">
      <View style={[styles.iconCircle, { backgroundColor: colors.dangerSoft }]}>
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
    </Appear>
  );
}

const useStyles = makeStyles((colors) => ({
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
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
