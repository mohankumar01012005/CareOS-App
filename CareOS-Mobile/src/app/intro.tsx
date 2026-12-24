import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';
import Animated, { type CSSTransitionProperties } from 'react-native-reanimated';

import { Illustration, type IllustrationName } from '@/components/illustrations/Illustration';
import { AppText, Button, Icon, Screen } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { Motion } from '@/constants/motion';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';
import { useSettingsStore } from '@/store/settings-store';

type Slide = { key: 'meds' | 'family' | 'health'; art: IllustrationName };

const SLIDES: Slide[] = [
  { key: 'meds', art: 'medicines' },
  { key: 'family', art: 'family' },
  { key: 'health', art: 'health' },
];

const DOT_FADE: CSSTransitionProperties<ViewStyle> = { transitionProperty: ['width', 'backgroundColor'], transitionDuration: Motion.appear };

/** 3 simple welcome slides after choosing the language (fresh install only). Skippable. */
export default function IntroScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const setSeenIntro = useSettingsStore((s) => s.setSeenIntro);
  const [index, setIndex] = useState(0);
  const [forward, setForward] = useState(true);
  const slide = SLIDES[index];
  const last = index === SLIDES.length - 1;

  const go = (to: number) => {
    setForward(to > index);
    setIndex(to);
  };
  // The new slide comes from the side you are going to; the text follows just behind the drawing.
  const from = forward ? 36 : -36;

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
          onPress={() => (last ? finish() : go(index + 1))}
        />
      }>
      <View style={styles.top}>
        {index > 0 ? (
          <Pressable onPress={() => go(index - 1)} accessibilityRole="button" accessibilityLabel={t('common.back')} style={styles.topButton}>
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

      <View key={slide.key} style={styles.body} accessibilityLiveRegion="polite">
        <Appear sideways grow from={from} delay={0} duration={420} style={styles.art}>
          <Illustration name={slide.art} width={280} />
        </Appear>
        <Appear sideways from={from} delay={70} duration={420} style={styles.words}>
          <AppText variant="title" align="center" accessibilityRole="header">
            {t(`intro.${slide.key}.title`)}
          </AppText>
          <AppText align="center" color="textSecondary">
            {t(`intro.${slide.key}.text`)}
          </AppText>
        </Appear>
      </View>

      <View style={styles.dots} accessible accessibilityLabel={t('intro.step', { current: index + 1, total: SLIDES.length })}>
        {SLIDES.map((s, i) => (
          <Animated.View key={s.key} style={[styles.dot, i === index && styles.dotOn, DOT_FADE]} />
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
  words: {
    gap: Spacing.md,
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
