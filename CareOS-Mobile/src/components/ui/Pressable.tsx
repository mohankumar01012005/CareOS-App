import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Pressable as NativePressable, type GestureResponderEvent, type PressableStateCallbackType } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSequence, withTiming } from 'react-native-reanimated';

import { EASE_OUT, Motion } from '@/constants/motion';

import { useAppear } from './Appear';

const AnimatedPressable = Animated.createAnimatedComponent(NativePressable);

/** Pressed and selected colours fade instead of jumping. */
const COLOUR_FADE = {
  transitionProperty: ['backgroundColor', 'borderColor'],
  transitionDuration: Motion.colour,
} as const;

type Props = ComponentProps<typeof NativePressable> & {
  /** How small it gets when tapped. */
  pressScale?: number;
  /** With onLongPress: stay still while held. For things in a list, where a finger often rests to scroll. */
  quiet?: boolean;
  /** Fade and rise when it first shows (cards). */
  appear?: boolean;
};

/**
 * Use this instead of React Native's Pressable: the same, but it gives softly when it is tapped.
 * Nothing changes while a finger only rests on it or scrolls the page: the colour and the small
 * movement come with the tap itself. Press-and-hold buttons (onLongPress) react at once, so people
 * see that holding works.
 * Only where nothing should move (the dark area behind a sheet) use the plain one.
 */
export function Pressable({ pressScale = 0.97, quiet = false, appear = false, style, onPress, onPressIn, onPressOut, ...rest }: Props) {
  const [pressed, setPressed] = useState(false);
  const scale = useSharedValue(1);
  const entering = useAppear({ enabled: appear });
  const byState = typeof style === 'function';
  const hold = !!rest.onLongPress && !quiet;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const motion = useAnimatedStyle(() => {
    const transform = [{ translateY: entering.y.get() }, { scale: scale.get() }];
    return appear ? { opacity: entering.opacity.get(), transform } : { transform };
  });

  const down = (e: GestureResponderEvent) => {
    if (hold) {
      if (byState) setPressed(true);
      scale.set(withTiming(pressScale, { duration: Motion.pressIn, easing: EASE_OUT }));
    }
    onPressIn?.(e);
  };
  const up = (e: GestureResponderEvent) => {
    if (hold) {
      if (byState) setPressed(false);
      scale.set(withTiming(1, { duration: Motion.pressOut, easing: EASE_OUT }));
    }
    onPressOut?.(e);
  };
  // onPress only comes when the finger did not scroll.
  const tap = (e: GestureResponderEvent) => {
    if (!hold) {
      if (byState) {
        setPressed(true);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setPressed(false), Motion.tapFlash);
      }
      scale.set(
        withSequence(
          withTiming(pressScale, { duration: Motion.pressIn, easing: EASE_OUT }),
          withTiming(1, { duration: Motion.pressOut, easing: EASE_OUT }),
        ),
      );
    }
    onPress?.(e);
  };

  return (
    <AnimatedPressable
      {...rest}
      onPress={onPress ? tap : onPress}
      onPressIn={down}
      onPressOut={up}
      style={[byState ? style({ pressed } as PressableStateCallbackType) : style, COLOUR_FADE, motion]}
    />
  );
}
