import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Icon, type IconName } from '@/components/ui';
import { Glass, type GlassTarget } from '@/components/ui/Glass';
import { Pressable } from '@/components/ui/Pressable';
import { EASE_OUT, Motion } from '@/constants/motion';
import { MaxContentWidth, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

import { tabSlots } from './tab-slots';

export const TAB_ICONS: Record<string, IconName> = {
  home: 'today',
  medicines: 'medicine',
  tasks: 'tasks',
  notes: 'editNote',
  more: 'menu',
};

const HEIGHT = 60;
const PADDING = 5;
const ICON = 24;

function useBottomGap() {
  return Math.max(useSafeAreaInsets().bottom + Spacing.xs, Spacing.md);
}

/** Height covered by the floating bar. Pages in a tab leave this much room below their last card. */
export function useTabBarSpace() {
  return useBottomGap() + HEIGHT;
}

/**
 * Floating glass navigation. The open tab is a bright pill with its name, which glides to the next one;
 * the others show their icon. "More" is the round button beside it.
 */
export function TabBar({ state, descriptors, emitter, navigateToTab, target }: BottomTabBarProps & { target?: GlassTarget }) {
  const styles = useStyles();
  const bottom = useBottomGap();
  const [width, setWidth] = useState(0);

  const all = state.routes.map((route, index) => {
    const { title } = descriptors[route.key].options;
    return {
      id: route.key,
      name: route.name,
      label: title ?? route.name,
      focused: state.index === index,
      onPress: () => {
        const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
        if (state.index !== index && !event.defaultPrevented) navigateToTab(route.key);
      },
    };
  });
  const tabs = all.filter((r) => r.name !== 'more');
  const more = all.find((r) => r.name === 'more');
  const active = tabs.findIndex((r) => r.focused);
  const slots = tabSlots(width - 2 * PADDING, tabs.length, active);

  return (
    <View style={[styles.float, { bottom }]} pointerEvents="box-none" accessibilityRole="tablist">
      <View style={[styles.shadow, styles.pill]} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        <Glass target={target} radius={HEIGHT / 2} />
        {width > 0 ? (
          <>
            <Mark x={slots[active]?.x} width={slots[active]?.width} />
            {tabs.map((tab, i) => (
              <Tab key={tab.id} {...tab} {...slots[i]} />
            ))}
          </>
        ) : null}
      </View>

      {more ? (
        <Pressable
          pressScale={0.9}
          onPress={more.onPress}
          accessibilityRole="tab"
          accessibilityState={{ selected: more.focused }}
          accessibilityLabel={more.label}
          style={[styles.shadow, styles.round, more.focused && styles.roundOn]}>
          <Icon name={TAB_ICONS.more} size={26} color={more.focused ? 'onGlassMark' : 'onPrimary'} />
        </Pressable>
      ) : null}
    </View>
  );
}

type TabProps = { name: string; label: string; focused: boolean; onPress: () => void; x: number; width: number; iconRoom: number };

function Tab({ name, label, focused, onPress, x, width, iconRoom }: TabProps) {
  // "Medicines" has to fit on a phone 360 dp wide.
  const roomy = width >= 128;
  const styles = useStyles();
  const left = useGlide(x);
  const shown = useSharedValue(focused ? 1 : 0);
  useEffect(() => {
    // The name waits until the bright pill is under it.
    shown.set(focused ? withDelay(Motion.colour, withTiming(1, { duration: Motion.exit, easing: EASE_OUT })) : 0);
  }, [focused, shown]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: left.get() }] }));
  const fade = useAnimatedStyle(() => ({ opacity: shown.get() }));

  return (
    <Animated.View style={[styles.slot, { width }, slide]}>
      <Pressable
        pressScale={0.92}
        onPress={onPress}
        accessibilityRole="tab"
        accessibilityState={{ selected: focused }}
        accessibilityLabel={label}
        // The icon keeps its place in the slot, so it does not jump when the name comes in.
        style={[styles.tab, { paddingLeft: (iconRoom - ICON) / 2 }]}>
        <Icon name={TAB_ICONS[name] ?? 'home'} size={ICON} color={focused ? 'onGlassMark' : 'text'} />
        {focused ? (
          <Animated.View style={[styles.label, fade]}>
            <AppText variant="labelMd" color="onGlassMark" numberOfLines={1} maxFontSizeMultiplier={roomy ? 1.1 : 1} style={roomy ? undefined : styles.smallLabel}>
              {label}
            </AppText>
          </Animated.View>
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

/** The bright pill under the open tab. While "More" is open it fades away where it was. */
function Mark({ x, width }: { x?: number; width?: number }) {
  const styles = useStyles();
  const on = x !== undefined;
  const [last, setLast] = useState({ x: x ?? 0, width: width ?? 0 });
  if (x !== undefined && width !== undefined && (x !== last.x || width !== last.width)) setLast({ x, width });
  const left = useGlide(last.x);
  const shown = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    shown.set(withTiming(on ? 1 : 0, { duration: Motion.exit, easing: EASE_OUT }));
  }, [on, shown]);
  const motion = useAnimatedStyle(() => ({ opacity: shown.get(), transform: [{ translateX: left.get() }] }));
  return <Animated.View style={[styles.slot, styles.mark, { width: last.width }, motion]} pointerEvents="none" />;
}

/** Starts in its place; glides only when the place changes. */
function useGlide(x: number) {
  const left = useSharedValue(x);
  useEffect(() => {
    left.set(withTiming(x, { duration: Motion.enter, easing: EASE_OUT }));
  }, [x, left]);
  return left;
}

const useStyles = makeStyles((colors) => ({
  float: {
    position: 'absolute',
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: Spacing.sm,
    width: '100%',
    maxWidth: MaxContentWidth,
    marginHorizontal: 'auto',
    paddingHorizontal: Spacing.md,
  },
  // Drawn outside the shape only, so it never shows through the glass.
  shadow: {
    boxShadow: `0 6px 20px ${colors.glassShadow}`,
  },
  pill: {
    flex: 1,
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
  },
  slot: {
    position: 'absolute',
    top: PADDING,
    left: PADDING,
    height: HEIGHT - 2 * PADDING,
  },
  mark: {
    borderRadius: Radius.pill,
    backgroundColor: colors.glassMark,
  },
  tab: {
    flex: 1,
    minWidth: TouchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: Radius.pill,
  },
  smallLabel: Typography.labelSm,
  label: {
    flex: 1,
    paddingRight: Spacing.xs,
  },
  round: {
    width: HEIGHT,
    height: HEIGHT,
    borderRadius: HEIGHT / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  roundOn: {
    backgroundColor: colors.glassMark,
  },
}));
