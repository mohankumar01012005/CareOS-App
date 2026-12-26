import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { LanguageSetting } from '@/components/language/LanguageSetting';
import { AppText, Icon, type IconName, Screen, TopBar } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { useSettingsStore, type TextSize, type ThemeChoice } from '@/store/settings-store';

/** How the app looks and speaks on this phone: language, text size, light or dark, read aloud. Opened from More. */
export default function SettingsScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const textSize = useSettingsStore((s) => s.textSize);
  const setTextSize = useSettingsStore((s) => s.setTextSize);
  const theme = useSettingsStore((s) => s.theme);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const readAloud = useSettingsStore((s) => s.readAloud);
  const setReadAloud = useSettingsStore((s) => s.setReadAloud);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/more'));

  return (
    <Screen header={<TopBar title={t('more.settings')} onBack={goBack} />}>
      <Appear style={styles.card}>
        <LanguageSetting />
      </Appear>
      <Appear style={styles.card}>
        <SettingHead icon="textSize" label={t('more.textSize')} />
        <Segmented
          value={textSize}
          options={[
            { value: 'normal', label: t('more.textNormal') },
            { value: 'large', label: t('more.textLarge') },
          ]}
          onChange={(v) => setTextSize(v as TextSize)}
          label={t('more.textSize')}
        />
      </Appear>
      <Appear style={styles.card}>
        <SettingHead icon="theme" label={t('more.theme')} />
        <Segmented
          value={theme}
          options={[
            { value: 'auto', label: t('more.themeAuto') },
            { value: 'light', label: t('more.themeLight') },
            { value: 'dark', label: t('more.themeDark') },
          ]}
          onChange={(v) => setTheme(v as ThemeChoice)}
          label={t('more.theme')}
        />
        <AppText variant="small" color="textSecondary">
          {t('more.themeHelp')}
        </AppText>
      </Appear>
      <Appear style={styles.card}>
        <SettingHead icon="speaker" label={t('more.readAloud')} />
        <Segmented
          value={readAloud ? 'on' : 'off'}
          options={[
            { value: 'on', label: t('more.on') },
            { value: 'off', label: t('more.off') },
          ]}
          onChange={(v) => setReadAloud(v === 'on')}
          label={t('more.readAloud')}
        />
        <AppText variant="small" color="textSecondary">
          {t('more.readAloudHelp')}
        </AppText>
      </Appear>
    </Screen>
  );
}

function SettingHead({ icon, label }: { icon: IconName; label: string }) {
  const styles = useStyles();
  return (
    <View style={styles.settingHead}>
      <Icon name={icon} size={22} color="primary" />
      <AppText variant="label" style={styles.shrink}>
        {label}
      </AppText>
    </View>
  );
}

/** Two big side-by-side choices (kit toggle). */
function Segmented({
  value,
  options,
  onChange,
  label,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (value: string) => void;
  label: string;
}) {
  const styles = useStyles();
  return (
    <View style={styles.segment} accessibilityRole="radiogroup" accessibilityLabel={label}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            onPress={() => onChange(o.value)}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            style={[styles.segmentItem, on && styles.segmentOn]}>
            {on ? <Icon name="check" size={18} color="onPrimary" /> : null}
            <AppText variant="label" color={on ? 'onPrimary' : 'textSecondary'}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    ...cardSurface(colors),
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  settingHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexShrink: 1,
  },
  shrink: {
    flexShrink: 1,
  },
  segment: {
    flexDirection: 'row',
    padding: 4,
    gap: 4,
    borderRadius: Radius.md,
    backgroundColor: colors.surfaceMuted,
  },
  segmentItem: {
    flex: 1,
    flexDirection: 'row',
    gap: Spacing.xs,
    minHeight: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.sm,
  },
  segmentOn: {
    backgroundColor: colors.primary,
  },
}));
