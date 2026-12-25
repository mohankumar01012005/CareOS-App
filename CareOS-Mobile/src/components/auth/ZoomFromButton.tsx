import { router, useFocusEffect, type Href } from 'expo-router';
import { useCallback, useEffect, useRef, type ComponentType } from 'react';
import { StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';

import { useColors } from '@/hooks/use-theme';

import { startCovered } from './cover';

export type ZoomOpen = (href: Href, event: GestureResponderEvent) => void;

const ZOOM_MS = 460;

/**
 * Landing → log in: the colour of the next page grows out of the button that was tapped until it fills
 * the screen, while the landing page comes a little closer. The next page starts fully in that colour.
 */
export function ZoomFromButton({ page: Page }: { page: ComponentType<{ open: ZoomOpen }> }) {
  const colors = useColors();
  const { width, height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const zoom = useSharedValue(0);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const busy = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Stays filled until the person comes back, however long a slow phone needs to open the next page.
  useFocusEffect(
    useCallback(() => {
      zoom.set(0);
      busy.current = false;
    }, [zoom]),
  );

  // Big enough to reach the far corner from any button.
  const radius = Math.ceil(Math.hypot(width, height));

  const open: ZoomOpen = (href, event) => {
    if (busy.current) return;
    if (reduced) return router.push(href);
    busy.current = true;
    // A screen reader's tap has no place on the screen.
    x.set(event.nativeEvent.pageX || width / 2);
    y.set(event.nativeEvent.pageY || height * 0.7);
    zoom.set(withTiming(1, { duration: ZOOM_MS, easing: Easing.bezier(0.5, 0, 0.2, 1) }));
    timer.current = setTimeout(() => {
      startCovered();
      router.push(href);
    }, ZOOM_MS - 40);
  };

  const closer = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.08 * zoom.get() }] }));
  const circle = useAnimatedStyle(() => ({
    opacity: zoom.get() > 0 ? 1 : 0,
    transform: [{ translateX: x.get() - radius }, { translateY: y.get() - radius }, { scale: 0.02 + 0.98 * zoom.get() }],
  }));

  return (
    <View style={styles.root}>
      <Animated.View style={[styles.root, closer]}><Page open={open} /></Animated.View>
      <Animated.View
        pointerEvents="none"
        style={[styles.circle, { width: radius * 2, height: radius * 2, borderRadius: radius, backgroundColor: colors.panel }, circle]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden',
  },
  circle: {
    position: 'absolute',
    left: 0,
    top: 0,
  },
});
