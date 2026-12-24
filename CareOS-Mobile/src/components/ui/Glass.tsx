import { requireOptionalNativeModule } from 'expo';
import type { BlurTargetViewProps, BlurViewProps } from 'expo-blur';
import type { ComponentRef, ComponentType, RefObject } from 'react';
import { Platform, StyleSheet, View, type ViewProps } from 'react-native';

import { makeStyles, useIsDark } from '@/hooks/use-theme';

export type GlassTarget = RefObject<ComponentRef<typeof View> | null>;

/**
 * Real blur needs native code that APK 10 and older do not have, and Android 11 and older are too slow
 * for it. There the glass is a nearly solid, frosted colour: same shape, and always easy to read.
 */
const canBlur =
  requireOptionalNativeModule('ExpoBlur') !== null && (Platform.OS !== 'android' || Number(Platform.Version) >= 31);

type Blur = { BlurView: ComponentType<BlurViewProps>; BlurTargetView: ComponentType<BlurTargetViewProps> };
// Loaded only when it exists: importing it on an older APK would fail.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const blur: Blur | null = canBlur ? (require('expo-blur') as Blur) : null;

/** The page that shows through the glass. Android has to know it; the glass must not be inside it. */
export function BehindGlass({ target, style, ...rest }: ViewProps & { target: GlassTarget }) {
  const Target = blur?.BlurTargetView ?? View;
  return <Target ref={target} style={[styles.fill, style]} {...rest} />;
}

/** Fills its parent with frosted glass. The parent gives the size and the round corners (`radius`). */
export function Glass({ target, radius }: { target?: GlassTarget; radius: number }) {
  const themed = useStyles();
  const dark = useIsDark();
  const shape = [StyleSheet.absoluteFill, { borderRadius: radius }];
  return (
    <View style={[shape, styles.clip]} pointerEvents="none">
      {blur && target ? (
        <blur.BlurView
          style={StyleSheet.absoluteFill}
          blurTarget={target}
          blurMethod="dimezisBlurViewSdk31Plus"
          tint={dark ? 'dark' : 'light'}
          intensity={40}
        />
      ) : null}
      <View style={[shape, themed.edge, blur && target ? themed.tint : themed.frosted]} />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  clip: { overflow: 'hidden' },
});

const useStyles = makeStyles((colors) => ({
  edge: { borderWidth: 1, borderColor: colors.glassEdge },
  tint: { backgroundColor: colors.glass },
  frosted: { backgroundColor: colors.glassFrosted },
}));
