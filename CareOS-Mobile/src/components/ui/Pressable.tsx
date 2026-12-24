import { useState, type ComponentProps } from 'react';
import { Pressable as NativePressable, type GestureResponderEvent, type PressableStateCallbackType } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { EASE_OUT, Motion } from '@/constants/motion';

import { useAppear } from './Appear';

const AnimatedPressable = Animated.createAnimatedComponent(NativePressable);

/** Pressed and selected colours fade instead of jumping. */
const COLOUR_FADE = {
  transitionProperty: ['backgroundColor', 'borderColor'],
  transitionDuration: Motion.colour,
} as const;

type Props = ComponentProps<typeof NativePressable> & {
  /** How small it gets under the finger. */
  pressScale?: number;
  /** Fade and rise when it first shows (cards). */
  appear?: boolean;
};

/**
 * Use this instead of React Native's Pressable: the same, but it gives softly under the finger.
 * Only where nothing should move (the dark area behind a sheet) use the plain one.
 */
export function Pressable({ pressScale = 0.97, appear = false, style, onPressIn, onPressOut, ...rest }: Props) {
  const [pressed, setPressed] = useState(false);
  const scale = useSharedValue(1);
  const entering = useAppear({ enabled: appear });
  const byState = typeof style === 'function';

  const motion = useAnimatedStyle(() => {
    const transform = [{ translateY: entering.y.get() }, { scale: scale.get() }];
    return appear ? { opacity: entering.opacity.get(), transform } : { transform };
  });

  const down = (e: GestureResponderEvent) => {
    if (byState) setPressed(true);
    scale.set(withDelay(Motion.pressDelay, withTiming(pressScale, { duration: Motion.pressIn, easing: EASE_OUT })));
    onPressIn?.(e);
  };
  const up = (e: GestureResponderEvent) => {
    if (byState) setPressed(false);
    scale.set(withTiming(1, { duration: Motion.pressOut, easing: EASE_OUT }));
    onPressOut?.(e);
  };

  return (
    <AnimatedPressable
      {...rest}
      onPressIn={down}
      onPressOut={up}
      style={[byState ? style({ pressed } as PressableStateCallbackType) : style, COLOUR_FADE, motion]}
    />
  );
}
