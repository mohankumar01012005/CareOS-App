import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { Pressable } from './Pressable';

type ScreenHeaderProps = {
  title?: string;
  /** Defaults to going back, or to the start screen if there is nothing to go back to. */
  onBack?: () => void;
  showBack?: boolean;
  /** Between the back button and the title, e.g. the photo of a person. */
  left?: ReactNode;
  /** Makes the picture and the title one button, e.g. to see who this is. */
  onTitlePress?: () => void;
  titleLabel?: string;
  /** Extra controls on the right. */
  right?: ReactNode;
};

/** Round back button + title. Used inside a page, or as the fixed top bar via `TopBar`. */
export function ScreenHeader({ title, onBack, showBack = true, left, onTitlePress, titleLabel, right }: ScreenHeaderProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const goBack = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));

  const heading = (
    <>
      {left}
      {title ? (
        <AppText variant="heading" style={styles.title} accessibilityRole="header">
          {title}
        </AppText>
      ) : null}
    </>
  );

  return (
    <View style={styles.row}>
      {showBack ? (
        <Pressable
          onPress={goBack}
          accessibilityRole="button"
          accessibilityLabel={t('common.back')}
          hitSlop={4}
          style={({ pressed }) => [styles.back, pressed && styles.pressed]}>
          <Icon name="back" size={24} />
        </Pressable>
      ) : null}
      {onTitlePress ? (
        <Pressable onPress={onTitlePress} accessibilityRole="button" accessibilityLabel={titleLabel ?? title} style={[styles.row, styles.title]}>
          {heading}
        </Pressable>
      ) : (
        heading
      )}
      {right}
    </View>
  );
}

/** Fixed top bar (kit): cream background, thin sand line underneath. Pass to `<Screen header>`. */
export function TopBar(props: ScreenHeaderProps) {
  const styles = useStyles();
  return (
    <View style={styles.bar}>
      <ScreenHeader {...props} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    minHeight: TouchTarget.min,
  },
  bar: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  back: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
  title: {
    flex: 1,
  },
}));
