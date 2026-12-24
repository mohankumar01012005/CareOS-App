import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { AppText, Checkbox, FieldError, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, TouchTarget } from '@/constants/theme';

type Props = {
  checked: boolean;
  onChange: (next: boolean) => void;
  /** Tried to continue without agreeing. */
  error: boolean;
};

/** "I agree" tick box with a link that opens the terms; what was typed in the form stays. */
export function TermsConsent({ checked, onChange, error }: Props) {
  const { t } = useTranslation();
  return (
    <View>
      <Checkbox checked={checked} onChange={onChange} label={t('auth.agreeTerms')} error={error} />
      {error ? <FieldError message={t('auth.agreeTermsRequired')} /> : null}
      <Pressable onPress={() => router.push('/terms')} accessibilityRole="link" style={styles.link}>
        <Icon name="documents" size={20} color="primary" />
        <AppText variant="label" color="primary" style={styles.text}>
          {t('legal.read')}
        </AppText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  link: {
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  text: {
    flexShrink: 1,
  },
});
