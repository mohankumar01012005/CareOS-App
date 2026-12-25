import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { textStyle } from '@/components/ui/AppText';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { LANGUAGES } from '@/i18n';
import { useSettingsStore } from '@/store/settings-store';

export function useCurrentLanguage() {
  const { i18n } = useTranslation();
  return LANGUAGES.find((l) => l.code === i18n.language) ?? LANGUAGES[0];
}

/** Every language in its own script; a tap changes the whole app at once. Used by the landing page and More. */
export function LanguageOptions({ onChosen }: { onChosen: () => void }) {
  const styles = useStyles();
  const current = useCurrentLanguage();
  const setLanguage = useSettingsStore((s) => s.setLanguage);

  return LANGUAGES.map((l) => {
    const selected = l.code === current.code;
    return (
      <Pressable
        key={l.code}
        testID={`language-${l.code}`}
        onPress={() => {
          setLanguage(l.code);
          onChosen();
        }}
        accessibilityRole="radio"
        accessibilityState={{ checked: selected }}
        accessibilityLabel={l.nativeName === l.englishName ? l.englishName : `${l.nativeName}, ${l.englishName}`}
        style={[styles.option, selected && styles.selected]}>
        <View style={styles.names}>
          <AppText variant="label" style={textStyle('label', l.code)}>{l.nativeName}</AppText>
          {l.nativeName !== l.englishName ? (
            <AppText variant="small" color="textSecondary">
              {l.englishName}
            </AppText>
          ) : null}
        </View>
        {selected ? <Icon name="check" size={24} color="primary" /> : null}
      </Pressable>
    );
  });
}

const useStyles = makeStyles((colors) => ({
  option: {
    minHeight: TouchTarget.min + 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radius.md,
  },
  selected: {
    backgroundColor: colors.primarySoft,
  },
  names: {
    flex: 1,
  },
}));
