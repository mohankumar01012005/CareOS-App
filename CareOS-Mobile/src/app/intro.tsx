import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Button, Icon, Screen, type IconName } from '@/components/ui';
import { Colors, Radius, Spacing, TouchTarget, type ColorName } from '@/constants/theme';
import { useSettingsStore } from '@/store/settings-store';

type Slide = { key: 'meds' | 'family' | 'health'; icon: IconName; badge: IconName; bg: ColorName; fg: ColorName };

const SLIDES: Slide[] = [
  { key: 'meds', icon: 'medicine', badge: 'check', bg: 'successSoft', fg: 'onSuccessSoft' },
  { key: 'family', icon: 'family', badge: 'notes', bg: 'primarySoft', fg: 'primary' },
  { key: 'health', icon: 'health', badge: 'folder', bg: 'accentSoft', fg: 'onAccentSoft' },
];

/** 3 simple welcome slides after choosing the language (fresh install only). Skippable. */
export default function IntroScreen() {
  const { t } = useTranslation();
  const setSeenIntro = useSettingsStore((s) => s.setSeenIntro);
  const [index, setIndex] = useState(0);
  const slide = SLIDES[index];
  const last = index === SLIDES.length - 1;

  const finish = () => {
    setSeenIntro();
    router.replace('/welcome');
  };

  return (
    <Screen
      footer={
        <Button
          title={last ? t('intro.start') : t('intro.next')}
          icon={last ? 'check' : 'forward'}
          onPress={() => (last ? finish() : setIndex(index + 1))}
        />
      }>
      <View style={styles.top}>
        {index > 0 ? (
          <Pressable onPress={() => setIndex(index - 1)} accessibilityRole="button" accessibilityLabel={t('common.back')} style={styles.topButton}>
            <Icon name="back" size={24} color="text" />
          </Pressable>
        ) : (
          <View style={styles.topButton} />
        )}
        <Pressable onPress={finish} accessibilityRole="button" style={styles.skip}>
          <AppText variant="label" color="primary">
            {t('intro.skip')}
          </AppText>
        </Pressable>
      </View>

      <View style={styles.body} accessibilityLiveRegion="polite">
        <View style={[styles.art, { backgroundColor: Colors[slide.bg] }]}>
          <Icon name={slide.icon} size={88} color={slide.fg} />
          <View style={styles.badge}>
            <Icon name={slide.badge} size={30} color="primary" />
          </View>
        </View>
        <AppText variant="title" align="center" accessibilityRole="header">
          {t(`intro.${slide.key}.title`)}
        </AppText>
        <AppText align="center" color="textSecondary">
          {t(`intro.${slide.key}.text`)}
        </AppText>
      </View>

      <View style={styles.dots} accessible accessibilityLabel={t('intro.step', { current: index + 1, total: SLIDES.length })}>
        {SLIDES.map((s, i) => (
          <View key={s.key} style={[styles.dot, i === index && styles.dotOn]} />
        ))}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  topButton: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  skip: {
    minHeight: TouchTarget.min,
    minWidth: TouchTarget.min,
    paddingHorizontal: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: Spacing.md,
    paddingTop: Spacing.lg,
  },
  art: {
    alignSelf: 'center',
    width: 200,
    height: 200,
    borderRadius: 100,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  badge: {
    position: 'absolute',
    right: 14,
    bottom: 14,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.lg,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: Radius.pill,
    backgroundColor: Colors.border,
  },
  dotOn: {
    width: 28,
    backgroundColor: Colors.primary,
  },
});
