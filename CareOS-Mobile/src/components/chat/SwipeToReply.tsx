import type { ReactNode } from 'react';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon } from '@/components/ui';
import { EASE_OUT, Motion } from '@/constants/motion';
import { Radius } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

/** How far the finger has to go, and how far the message follows. */
const FAR_ENOUGH = 56;
const MAX = 80;

/** Pull a message to the right to answer it. Scrolling up and down is not disturbed. The menu of the message has "Reply" too. */
export function SwipeToReply({ id, enabled, onReply, children }: { id: string; enabled: boolean; onReply: () => void; children: ReactNode }) {
  const styles = useStyles();
  const x = useSharedValue(0);
  const pan = usePanGesture({
    testID: `swipe-${id}`,
    enabled,
    // Only a clear movement to the right; anything else belongs to the list.
    activeOffsetX: 16,
    failOffsetX: -10,
    failOffsetY: [-12, 12],
    onUpdate: (e) => {
      'worklet';
      x.set(Math.min(Math.max(e.translationX, 0), MAX));
    },
    onDeactivate: (e) => {
      'worklet';
      if (!e.canceled && x.get() >= FAR_ENOUGH) scheduleOnRN(onReply);
    },
    onFinalize: () => {
      'worklet';
      x.set(withTiming(0, { duration: Motion.exit, easing: EASE_OUT }));
    },
  });
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const arrow = useAnimatedStyle(() => {
    const part = interpolate(x.get(), [0, FAR_ENOUGH], [0, 1], 'clamp');
    return { opacity: part, transform: [{ scale: 0.6 + 0.4 * part }] };
  });

  return (
    <GestureDetector gesture={pan}>
      <Animated.View>
        <Animated.View style={[styles.arrow, arrow]} pointerEvents="none">
          <Icon name="reply" size={22} color="onPrimarySoft" />
        </Animated.View>
        <Animated.View style={slide}>{children}</Animated.View>
      </Animated.View>
    </GestureDetector>
  );
}

const useStyles = makeStyles((colors) => ({
  arrow: {
    position: 'absolute',
    left: 4,
    top: 4,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.pill,
    backgroundColor: colors.primarySoft,
  },
}));
