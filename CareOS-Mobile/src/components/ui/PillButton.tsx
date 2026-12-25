import { useEffect } from 'react';
import { StyleSheet, View, type PressableProps } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { EASE_OUT } from '@/constants/motion';
import { Radius, Spacing } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { Pressable } from './Pressable';

/** How wide it is while waiting. */
const SMALL = 112;

type Props = Omit<PressableProps, 'children' | 'style'> & { title: string; icon?: IconName; loading: boolean };

/** The main button of the log in pages. While waiting it shrinks to a small pill with two moving dots. */
export function PillButton({ title, icon, loading, disabled, ...rest }: Props) {
  const styles = useStyles();
  const full = useSharedValue(0);
  const waiting = useSharedValue(0);
  const beat = useSharedValue(0);

  useEffect(() => {
    waiting.set(withTiming(loading ? 1 : 0, { duration: 320, easing: EASE_OUT }));
    if (!loading) return;
    beat.set(0);
    beat.set(withRepeat(withTiming(1, { duration: 650, easing: Easing.inOut(Easing.quad) }), -1, true));
    return () => cancelAnimation(beat);
  }, [loading, waiting, beat]);

  // Only this empty shape changes its width: nothing else on the page has to be laid out again.
  const shape = useAnimatedStyle(() => ({
    width: full.get() ? interpolate(waiting.get(), [0, 1], [full.get(), SMALL]) : '100%',
  }));
  const label = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, waiting.get() * 2) }));
  const dots = useAnimatedStyle(() => ({ opacity: Math.max(0, waiting.get() * 2 - 1) }));
  const left = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(beat.get(), [0, 1], [-12, 12]) }, { scale: interpolate(beat.get(), [0, 1], [1, 0.6]) }],
  }));
  const right = useAnimatedStyle(() => ({
    transform: [{ translateX: interpolate(beat.get(), [0, 1], [12, -12]) }, { scale: interpolate(beat.get(), [0, 1], [0.6, 1]) }],
  }));

  return (
    <Pressable
      {...rest}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled, busy: loading }}
      disabled={disabled}
      onLayout={(e) => full.set(e.nativeEvent.layout.width)}
      style={[styles.button, disabled && !loading && styles.off]}>
      <View style={styles.middle} pointerEvents="none">
        <Animated.View style={[styles.shape, shape]} />
      </View>
      <Animated.View style={[styles.label, label]}>
        {icon ? <Icon name={icon} size={20} color="onPrimary" /> : null}
        <AppText variant="label" color="onPrimary" align="center" style={styles.text}>
          {title}
        </AppText>
      </Animated.View>
      {loading ? (
        <Animated.View style={[styles.middle, dots]} pointerEvents="none">
          <Animated.View style={[styles.dot, left]} />
          <Animated.View style={[styles.dot, right]} />
        </Animated.View>
      ) : null}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  button: {
    minHeight: 54,
    justifyContent: 'center',
  },
  off: {
    opacity: 0.55,
  },
  middle: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shape: {
    height: '100%',
    borderRadius: Radius.pill,
    backgroundColor: colors.primary,
  },
  label: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
  },
  text: {
    flexShrink: 1,
  },
  dot: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: colors.onPrimary,
  },
}));
