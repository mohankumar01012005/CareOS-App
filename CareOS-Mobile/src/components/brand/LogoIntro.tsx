import { Image } from 'expo-image';
import { getLinkingURL } from 'expo-linking';
import * as Notifications from 'expo-notifications';
import { createContext, useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { Pressable } from '@/components/ui/Pressable';
import { EASE_IN, Motion } from '@/constants/motion';
import { notificationsSupported } from '@/features/notifications/device';

/**
 * The logo animation, once each time the app starts: after the splash screen, before the first page.
 * Same frames and timing as the brand video (60 a second), saved as an animated picture so that no
 * video player is needed. The page behind it loads meanwhile. A tap skips it.
 */
const LOGO = require('@/../assets/images/logo-intro.webp');
/** Length of the animation. */
export const INTRO_MS = 4800;
/** The splash screen fades first, so nobody misses the start. */
const SPLASH_FADE_MS = 350;
/** If the picture does not load, the app opens anyway. */
const GIVE_UP_MS = 3000;
/** The background of the brand video: the same in dark mode, or the picture would show as a box. */
const CREAM = '#FBF5EB';

/** True while the logo covers the page: the landing page waits with its own animation. */
export const LogoPlaying = createContext(false);

/** Somebody who taps an SOS alert or takes a call must see it at once. */
export function openedInHurry() {
  if (!notificationsSupported) return false;
  if (/[?&]to=(sos|call|callback|ongoing)(&|$)/.test(getLinkingURL() ?? '')) return true; // from the SOS alarm or a call
  return Notifications.getLastNotificationResponse()?.notification.request.content.data?.type === 'SOS';
}

type Props = {
  /** The first frame is on the screen: the splash screen can go. */
  onShown: () => void;
  /** The page behind it becomes visible. */
  onLeaving: () => void;
  onDone: () => void;
};

export function LogoIntro({ onShown, onLeaving, onDone }: Props) {
  const picture = useRef<Image>(null);
  const left = useRef(false);
  const [playing, setPlaying] = useState(false);
  const opacity = useSharedValue(1);
  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  const leave = useCallback(() => {
    if (left.current) return;
    left.current = true;
    onShown();
    onLeaving();
    opacity.set(withTiming(0, { duration: Motion.enter, easing: EASE_IN }));
    setTimeout(onDone, Motion.enter);
  }, [onShown, onLeaving, onDone, opacity]);

  useEffect(() => {
    if (!playing) {
      const giveUp = setTimeout(leave, GIVE_UP_MS);
      return () => clearTimeout(giveUp);
    }
    const start = setTimeout(() => picture.current?.startAnimating().catch(leave), SPLASH_FADE_MS);
    const end = setTimeout(leave, SPLASH_FADE_MS + INTRO_MS);
    return () => {
      clearTimeout(start);
      clearTimeout(end);
    };
  }, [playing, leave]);

  return (
    <Animated.View testID="logo-intro" renderToHardwareTextureAndroid style={[StyleSheet.absoluteFill, styles.page, fade]}>
      <Pressable pressScale={1} style={styles.fill} onPress={leave} accessibilityRole="image" accessibilityLabel="CareOS">
        <Image
          ref={picture}
          source={LOGO}
          style={styles.logo}
          contentFit="contain"
          autoplay={false}
          cachePolicy="none"
          onDisplay={() => {
            onShown();
            setPlaying(true);
          }}
          onError={leave}
        />
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  page: { backgroundColor: CREAM },
  fill: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  logo: { width: '100%', maxWidth: 560, aspectRatio: 4 / 3 },
});
