import { Image } from 'expo-image';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

import { EASE_OUT } from '@/constants/motion';
import { makeStyles, useColors } from '@/hooks/use-theme';

import { WelcomeIllustration } from './WelcomeIllustration';

/**
 * Landing hero: the family photo runs edge to edge at the top of the screen and its lower part
 * fades into the app background, so it blends with the page instead of sitting in a box.
 *
 * Photo: assets/images/landing.jpg (1080px JPG, kept small for cheap phones).
 * Set LANDING_PHOTO to null to show the built-in drawn illustration instead.
 */
const LANDING_PHOTO: number | null = require('@/../assets/images/landing.jpg');

export function LandingHero({ alt, height, children }: { alt: string; height: number; children?: ReactNode }) {
  const colors = useColors();
  const styles = useStyles();
  // The photo settles from slightly bigger to its real size, once.
  const settle = useSharedValue(0);
  useEffect(() => {
    settle.set(withTiming(1, { duration: 1100, easing: EASE_OUT }));
  }, [settle]);
  const motion = useAnimatedStyle(() => ({ transform: [{ scale: 1.08 - 0.08 * settle.get() }] }));
  return (
    <View style={[styles.hero, { height }]}>
      {LANDING_PHOTO ? (
        <Animated.View style={[styles.photo, motion]}>
          <Image
            source={LANDING_PHOTO}
            style={styles.photoFill}
            transition={250}
            contentFit="cover"
            contentPosition="center"
            accessibilityLabel={alt}
            accessible
          />
        </Animated.View>
      ) : (
        <View style={styles.art} accessibilityLabel={alt} accessible accessibilityRole="image">
          <WelcomeIllustration height={height - 48} />
        </View>
      )}

      {/* Soft fade: light veil at the very top (status bar), strong fade into the page at the bottom. */}
      <Svg
        key={height}
        style={[styles.fade, { height }]}
        width="100%"
        height={height}
        preserveAspectRatio="none"
        pointerEvents="none">
        <Defs>
          <LinearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={colors.background} stopOpacity={0.55} />
            <Stop offset="0.18" stopColor={colors.background} stopOpacity={0} />
            <Stop offset="0.55" stopColor={colors.background} stopOpacity={0} />
            <Stop offset="0.78" stopColor={colors.background} stopOpacity={0.7} />
            <Stop offset="0.95" stopColor={colors.background} stopOpacity={1} />
            <Stop offset="1" stopColor={colors.background} stopOpacity={1} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height={height} fill="url(#fade)" />
      </Svg>

      {children}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  hero: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: colors.background,
  },
  // Stops 2px short of the bottom so no thin line of photo shows under the fade.
  photo: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 2,
  },
  photoFill: {
    flex: 1,
  },
  fade: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  art: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 32,
  },
}));
