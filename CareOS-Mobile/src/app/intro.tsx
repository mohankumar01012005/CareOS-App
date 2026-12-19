import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Illustration, type IllustrationName } from '@/components/illustrations/Illustration';
import { AppText, Button, Icon, Screen } from '@/components/ui';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { useSettingsStore } from '@/store/settings-store';

type Slide = { key: 'meds' | 'family' | 'health'; art: IllustrationName };

const SLIDES: Slide[] = [
  { key: 'meds', art: 'medicines' },
  { key: 'family', art: 'family' },
  { key: 'health', art: 'health' },
];

/** 3 simple welcome slides after choosing the language (fresh install only). Skippable. */
export default function IntroScreen() {
  const styles = useStyles();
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
        <View style={styles.art}>
          <Illustration name={slide.art} width={280} />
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

const useStyles = makeStyles((colors) => ({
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
    marginBottom: Spacing.md,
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
    backgroundColor: colors.border,
  },
  dotOn: {
    width: 28,
    backgroundColor: colors.primary,
  },
}));
