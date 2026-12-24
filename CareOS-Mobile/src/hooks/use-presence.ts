import { useEffect, useState } from 'react';
import { useSharedValue, withTiming } from 'react-native-reanimated';

import { EASE_IN, EASE_OUT, Motion } from '@/constants/motion';

/**
 * For things that open and close (sheet, toast). `mounted` stays true until the closing animation is
 * over; `progress` goes 0 → 1 → 0. With `waitForStart`, opening waits until `start()` is called.
 */
export function usePresence(visible: boolean, waitForStart = false) {
  const [mounted, setMounted] = useState(visible);
  const [started, setStarted] = useState(!waitForStart);
  const progress = useSharedValue(0);
  if (visible && !mounted) setMounted(true);

  useEffect(() => {
    if (!visible || !started) return;
    progress.set(withTiming(1, { duration: Motion.enter, easing: EASE_OUT }));
  }, [visible, started, progress]);

  useEffect(() => {
    if (visible) return;
    progress.set(withTiming(0, { duration: Motion.exit, easing: EASE_IN }));
    const timer = setTimeout(() => {
      setMounted(false);
      setStarted(!waitForStart);
    }, Motion.exit);
    return () => clearTimeout(timer);
  }, [visible, waitForStart, progress]);

  return { mounted, progress, start: () => setStarted(true) };
}
