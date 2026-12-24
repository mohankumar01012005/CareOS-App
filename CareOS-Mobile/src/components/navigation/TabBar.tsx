import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText, Icon, type IconName } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { EASE_OUT, Motion } from '@/constants/motion';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

export const TAB_ICONS: Record<string, IconName> = {
  home: 'today',
  medicines: 'medicine',
  tasks: 'tasks',
  notes: 'editNote',
  more: 'menu',
};

const MARK_WIDTH = 56;

/** Bottom navigation (kit): white bar, sand line on top, 5 equal tabs; a soft teal mark glides to the active one. */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const [width, setWidth] = useState(0);
  const tabWidth = width / state.routes.length;

  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, Spacing.xs) }]}>
      <View style={styles.row} accessibilityRole="tablist" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {/* The mark first shows in its place; it only glides when the tab changes. */}
        {width > 0 ? <Mark x={state.index * tabWidth + (tabWidth - MARK_WIDTH) / 2} /> : null}
        {state.routes.map((route, index) => {
          const focused = state.index === index;
          const { options } = descriptors[route.key];
          const label = typeof options.title === 'string' ? options.title : route.name;

          const onPress = () => {
            const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };

          return (
            <Pressable
              key={route.key}
              pressScale={0.92}
              onPress={onPress}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              style={styles.tab}>
              <View style={styles.icon}>
                <Icon name={TAB_ICONS[route.name] ?? 'home'} size={24} color={focused ? 'onPrimarySoft' : 'textSecondary'} />
              </View>
              <AppText variant="labelSm" color={focused ? 'primary' : 'textSecondary'} numberOfLines={1}>
                {label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Mark({ x }: { x: number }) {
  const styles = useStyles();
  const left = useSharedValue(x);
  useEffect(() => {
    left.set(withTiming(x, { duration: Motion.enter, easing: EASE_OUT }));
  }, [x, left]);
  const motion = useAnimatedStyle(() => ({ transform: [{ translateX: left.get() }] }));
  return <Animated.View style={[styles.mark, motion]} pointerEvents="none" />;
}

const useStyles = makeStyles((colors) => ({
  bar: {
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: Spacing.xs,
    paddingTop: Spacing.xs,
  },
  row: {
    flexDirection: 'row',
  },
  mark: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: MARK_WIDTH,
    height: 30,
    borderRadius: Radius.pill,
    backgroundColor: colors.primarySoft,
  },
  tab: {
    flex: 1,
    minHeight: TouchTarget.min,
    alignItems: 'center',
    gap: 2,
  },
  icon: {
    height: 30,
    justifyContent: 'center',
  },
}));
