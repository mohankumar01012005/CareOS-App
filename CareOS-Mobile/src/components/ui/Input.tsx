import { useState, type ComponentProps, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';

import { MaxFontScale, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { makeStyles, useColors, useSoftLook } from '@/hooks/use-theme';

import { AppText } from './AppText';
import { Appear } from './Appear';
import { Icon } from './Icon';
import { Pressable } from './Pressable';

type InputProps = ComponentProps<typeof TextInput> & {
  label: string;
  hint?: string;
  error?: string;
  /** Optional: shown inside the field on the right (e.g. show-password button). */
  trailing?: ReactNode;
};

/** Labelled text field (kit: label-md label, 48dp white field, 1dp sand border, red border + message on error). */
export function Input({ label, hint, error, style, ref, trailing, onFocus, onBlur, ...rest }: InputProps) {
  const colors = useColors();
  const styles = useStyles();
  const soft = useSoftLook();
  const [focused, setFocused] = useState(false);
  return (
    <View style={styles.wrapper}>
      <AppText variant="labelMd">{label}</AppText>
      <View style={[styles.field, soft && styles.soft, soft && focused && styles.softFocused, error ? styles.fieldError : null]}>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          maxFontSizeMultiplier={MaxFontScale}
          placeholderTextColor={colors.textSecondary}
          style={[styles.input, style]}
          {...rest}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
        />
        {trailing}
      </View>
      {error ? <FieldError message={error} /> : hint ? <FieldHint message={hint} /> : null}
    </View>
  );
}

/** Friendly inline error: red icon + plain sentence. */
export function FieldError({ message }: { message: string }) {
  const styles = useStyles();
  return (
    <Appear from={-4} delay={0} style={styles.row} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Icon name="error" size={18} color="danger" />
      <AppText variant="small" color="danger" style={styles.flex}>
        {message}
      </AppText>
    </Appear>
  );
}

function FieldHint({ message }: { message: string }) {
  const styles = useStyles();
  return (
    <View style={styles.row}>
      <Icon name="info" size={16} color="textSecondary" />
      <AppText variant="small" color="textSecondary" style={styles.flex}>
        {message}
      </AppText>
    </View>
  );
}

/** Password field with an eye button to show/hide what was typed. */
export function PasswordInput(props: Omit<InputProps, 'secureTextEntry' | 'trailing'>) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  return (
    <Input
      {...props}
      secureTextEntry={!visible}
      autoCapitalize="none"
      autoCorrect={false}
      trailing={
        <Pressable
          onPress={() => setVisible((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel={visible ? t('auth.hidePassword') : t('auth.showPassword')}
          style={styles.trailingButton}>
          <Icon name={visible ? 'eyeOff' : 'eye'} size={22} color="textSecondary" />
        </Pressable>
      }
    />
  );
}

const useStyles = makeStyles((colors) => ({
  wrapper: {
    gap: Spacing.xs,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TouchTarget.min,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radius.md,
    backgroundColor: colors.surface,
  },
  soft: {
    minHeight: 52,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderColor: colors.surface,
    boxShadow: '0 4px 14px rgba(31, 42, 46, 0.07)',
  },
  softFocused: {
    borderColor: colors.primary,
  },
  fieldError: {
    borderColor: colors.danger,
  },
  input: {
    ...Typography.body,
    flex: 1,
    minHeight: TouchTarget.min - 2,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    color: colors.text,
  },
  trailingButton: {
    width: TouchTarget.min,
    height: TouchTarget.min - 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  flex: {
    flex: 1,
  },
}));
