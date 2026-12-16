import { useState, type ComponentProps, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { Colors, MaxFontScale, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

type InputProps = ComponentProps<typeof TextInput> & {
  label: string;
  hint?: string;
  error?: string;
  /** Optional: shown inside the field on the right (e.g. show-password button). */
  trailing?: ReactNode;
};

/** Labelled text field (kit: label-md label, 48dp white field, 1dp sand border, red border + message on error). */
export function Input({ label, hint, error, style, ref, trailing, ...rest }: InputProps) {
  return (
    <View style={styles.wrapper}>
      <AppText variant="labelMd">{label}</AppText>
      <View style={[styles.field, error ? styles.fieldError : null]}>
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          maxFontSizeMultiplier={MaxFontScale}
          placeholderTextColor={Colors.textSecondary}
          style={[styles.input, style]}
          {...rest}
        />
        {trailing}
      </View>
      {error ? <FieldError message={error} /> : hint ? <FieldHint message={hint} /> : null}
    </View>
  );
}

/** Friendly inline error: red icon + plain sentence. */
export function FieldError({ message }: { message: string }) {
  return (
    <View style={styles.row} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Icon name="error" size={18} color="danger" />
      <AppText variant="small" color="danger" style={styles.flex}>
        {message}
      </AppText>
    </View>
  );
}

function FieldHint({ message }: { message: string }) {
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

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.xs,
  },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: TouchTarget.min,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
  },
  fieldError: {
    borderColor: Colors.danger,
  },
  input: {
    ...Typography.body,
    flex: 1,
    minHeight: TouchTarget.min - 2,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    color: Colors.text,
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
});
