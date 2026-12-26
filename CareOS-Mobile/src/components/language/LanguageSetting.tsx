import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

import { LanguageOptions, useCurrentLanguage } from './LanguageOptions';

/** Language choice in More → App settings: shows the language in use, a tap opens the list below it. */
export function LanguageSetting() {
  const styles = useStyles();
  const { t } = useTranslation();
  const current = useCurrentLanguage();
  const [open, setOpen] = useState(false);

  return (
    <View style={styles.block}>
      <View style={styles.head}>
        <Icon name="language" size={22} color="primary" />
        <AppText variant="label" style={styles.flex}>
          {t('language.title')}
        </AppText>
      </View>
      <Pressable
        testID="language-setting"
        onPress={() => setOpen(!open)}
        accessibilityRole="button"
        accessibilityLabel={`${t('language.title')}: ${current.nativeName}`}
        accessibilityState={{ expanded: open }}
        style={styles.button}>
        <AppText variant="label" style={styles.flex}>
          {current.nativeName}
        </AppText>
        <Icon name="expand" size={24} color="textSecondary" />
      </Pressable>
      {open ? (
        <View accessibilityRole="radiogroup" accessibilityLabel={t('language.title')}>
          <LanguageOptions onChosen={() => setOpen(false)} />
        </View>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  block: {
    gap: Spacing.sm,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  button: {
    minHeight: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  flex: {
    flex: 1,
  },
}));
