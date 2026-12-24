import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Button, Icon, Screen } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import i18n, { getDeviceLanguage, LANGUAGES, type LanguageCode } from '@/i18n';
import { useSettingsStore } from '@/store/settings-store';

/** First screen on a fresh install, and reachable later from settings. */
export default function LanguageScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const saved = useSettingsStore((s) => s.language);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const [selected, setSelected] = useState<LanguageCode>(saved ?? getDeviceLanguage());

  useEffect(() => {
    i18n.changeLanguage(selected);
    // If the user leaves without pressing Continue, go back to the saved language.
    return () => {
      const current = useSettingsStore.getState().language;
      if (current) i18n.changeLanguage(current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choose = (code: LanguageCode) => {
    setSelected(code);
    // Preview the screen in the chosen language straight away.
    i18n.changeLanguage(code);
  };

  const onContinue = () => {
    setLanguage(selected);
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };

  return (
    <Screen footer={<Button title={t('common.continue')} icon="forward" onPress={onContinue} />}>
      <Appear style={styles.header}>
        <View style={styles.iconCircle}>
          <Icon name="language" size={36} color="primary" />
        </View>
        <AppText variant="title" align="center">
          {t('language.title')}
        </AppText>
        <AppText color="textSecondary" align="center">
          {t('language.subtitle')}
        </AppText>
      </Appear>

      <View style={styles.list} accessibilityRole="radiogroup">
        {LANGUAGES.map((lang) => {
          const isSelected = lang.code === selected;
          return (
            <Pressable
              key={lang.code}
              appear
              onPress={() => choose(lang.code)}
              accessibilityRole="radio"
              accessibilityState={{ checked: isSelected }}
              accessibilityLabel={`${lang.nativeName}, ${lang.englishName}`}
              style={({ pressed }) => [
                styles.option,
                isSelected && styles.optionSelected,
                pressed && !isSelected && styles.optionPressed,
              ]}>
              <View style={styles.optionText}>
                <AppText variant="title">{lang.nativeName}</AppText>
                {lang.nativeName !== lang.englishName ? (
                  <AppText color="textSecondary">{lang.englishName}</AppText>
                ) : null}
              </View>
              <Icon name={isSelected ? 'check' : 'unchecked'} size={30} color={isSelected ? 'primary' : 'border'} />
            </Pressable>
          );
        })}
      </View>
    </Screen>
  );
}

const useStyles = makeStyles((colors) => ({
  header: {
    gap: Spacing.sm,
    paddingTop: Spacing.xl,
  },
  iconCircle: {
    alignSelf: 'center',
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.sm,
  },
  list: {
    gap: Spacing.md,
  },
  option: {
    minHeight: TouchTarget.primary + 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radius.lg,
    borderWidth: 2,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  optionSelected: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  optionPressed: {
    backgroundColor: colors.surfaceMuted,
  },
  optionText: {
    flex: 1,
  },
}));
