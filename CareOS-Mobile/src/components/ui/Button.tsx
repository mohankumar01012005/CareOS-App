import { ActivityIndicator, StyleSheet, View, type PressableProps } from 'react-native';

import { Radius, Spacing, TouchTarget, type ColorName } from '@/constants/theme';
import { useColors, useSoftLook } from '@/hooks/use-theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { PillButton } from './PillButton';
import { Pressable } from './Pressable';

/**
 * primary   — filled teal, the one main action.
 * secondary — white with teal outline.
 * accent    — white with saffron outline (e.g. "Join with invite").
 * danger    — filled red, destructive.
 * ghost     — text only.
 */
type Variant = 'primary' | 'secondary' | 'accent' | 'danger' | 'dangerSoft' | 'ghost';

type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  title: string;
  variant?: Variant;
  icon?: IconName;
  loading?: boolean;
  fullWidth?: boolean;
};

const VARIANTS: Record<Variant, { bg: ColorName; pressed: ColorName; fg: ColorName; border?: ColorName }> = {
  primary: { bg: 'primary', pressed: 'primaryPressed', fg: 'onPrimary' },
  secondary: { bg: 'surface', pressed: 'primarySoft', fg: 'primary', border: 'primary' },
  accent: { bg: 'surface', pressed: 'accentSoft', fg: 'onAccentSoft', border: 'accent' },
  danger: { bg: 'danger', pressed: 'onDangerSoft', fg: 'onPrimary' },
  dangerSoft: { bg: 'dangerSoft', pressed: 'surfaceMuted', fg: 'onDangerSoft' },
  ghost: { bg: 'background', pressed: 'surfaceMuted', fg: 'primary' },
};

export function Button({
  title,
  variant = 'primary',
  icon,
  loading = false,
  fullWidth = true,
  disabled,
  ...rest
}: ButtonProps) {
  const colors = useColors();
  const v = VARIANTS[variant];
  const isDisabled = disabled || loading;
  const soft = useSoftLook();

  if (soft && variant === 'primary') {
    return <PillButton {...rest} title={title} icon={icon} loading={loading} disabled={isDisabled} />;
  }

  return (
    <Pressable
      // Spread first: a wrapping <Link asChild> injects its own `style`, which must not replace ours.
      {...rest}
      accessibilityRole="button"
      accessibilityLabel={rest.accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!isDisabled, busy: loading }}
      disabled={isDisabled}
      style={({ pressed }) => [
        styles.base,
        soft && styles.soft,
        fullWidth ? styles.fullWidth : styles.compact,
        {
          backgroundColor: colors[pressed ? v.pressed : v.bg],
          borderColor: v.border ? colors[v.border] : 'transparent',
          opacity: isDisabled ? 0.55 : 1,
        },
      ]}>
      <View style={styles.content}>
        {loading ? (
          <ActivityIndicator color={colors[v.fg]} />
        ) : (
          icon && <Icon name={icon} size={20} color={v.fg} />
        )}
        <AppText variant="label" color={v.fg} align="center">
          {title}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: TouchTarget.min,
    borderRadius: Radius.md,
    borderWidth: 1,
    paddingVertical: Spacing.sm,
    justifyContent: 'center',
  },
  soft: {
    minHeight: 52,
    borderRadius: Radius.pill,
  },
  fullWidth: {
    alignSelf: 'stretch',
    paddingHorizontal: Spacing.xl,
  },
  compact: {
    paddingHorizontal: Spacing.lg,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
});
