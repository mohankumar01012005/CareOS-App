import { useEffect, useState } from 'react';
import type { ViewProps } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

import { EASE_OUT, Motion, nextStagger } from '@/constants/motion';

type Options = {
  /** Where it comes from, in dp. */
  from?: number;
  /** Fixed delay in ms. Left out: follows the card that appeared just before it. */
  delay?: number;
  duration?: number;
  enabled?: boolean;
};

/** Values of the "fade and rise" that every card and page part uses once, when it first shows. */
export function useAppear({ from = 12, delay, duration = Motion.appear, enabled = true }: Options = {}) {
  const [wait] = useState(() => (enabled ? (delay ?? nextStagger()) : 0));
  const opacity = useSharedValue(enabled ? 0 : 1);
  const y = useSharedValue(enabled ? from : 0);

  // Once: later changes of the options must not play it again.
  useEffect(() => {
    if (!enabled) return;
    opacity.set(withDelay(wait, withTiming(1, { duration, easing: EASE_OUT })));
    y.set(withDelay(wait, withTiming(0, { duration, easing: EASE_OUT })));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { opacity, y };
}

type AppearProps = ViewProps & Omit<Options, 'enabled'> & {
  /** Move sideways (slides) instead of up. */
  sideways?: boolean;
  /** Also grows a little, for drawings and ticks. */
  grow?: boolean;
};

/** A View that fades in and rises when it first shows. */
export function Appear({ from, delay, duration, sideways = false, grow = false, style, ...rest }: AppearProps) {
  const { opacity, y } = useAppear({ from, delay, duration });
  const motion = useAnimatedStyle(() => {
    const move = sideways ? { translateX: y.get() } : { translateY: y.get() };
    return { opacity: opacity.get(), transform: grow ? [move, { scale: 0.9 + 0.1 * opacity.get() }] : [move] };
  });
  return <Animated.View {...rest} style={[style, motion]} />;
}
