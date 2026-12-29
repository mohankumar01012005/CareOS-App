import { router } from 'expo-router';
import { Children, use, useEffect, useImperativeHandle, useRef, useState, type ReactNode, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, StyleSheet, useWindowDimensions, View, type ViewInstance } from 'react-native';
import Animated, {
  Easing,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { AppText, Icon } from '@/components/ui';
import { Appear } from '@/components/ui/Appear';
import { Pressable } from '@/components/ui/Pressable';
import { TopIsTaken } from '@/components/ui/SafeArea';
import { EASE_OUT } from '@/constants/motion';
import { MaxContentWidth, Spacing, TouchTarget } from '@/constants/theme';
import { useKeyboardRoom, useShowTypedBox } from '@/hooks/use-keyboard-room';
import { makeStyles, SoftLook, useColors } from '@/hooks/use-theme';

import { startsCovered } from './cover';
import { panelShape } from './panel-shape';

export type AuthScreenHandle = {
  /** The panel drops over the whole page, then `next` runs. Comes up again if `next` fails. */
  leave: (next: () => Promise<void> | void) => Promise<void>;
};

type Props = {
  ref?: Ref<AuthScreenHandle>;
  title: string;
  /** Under the name CareOS, on the panel. */
  subtitle: string;
  children: ReactNode;
  /** At the bottom of the page (after the form when there is no room). */
  bottom?: ReactNode;
  /** Always visible at the bottom: the main action of the page. */
  footer?: ReactNode;
  onBack?: () => void;
  /** Smaller panel, for long forms. */
  compact?: boolean;
};

const RISE_MS = 850;
const DROP_MS = 480;
/** The darker edge follows a moment after the panel. */
const LAG_MS = 70;

/** Log in, Create account, Join with invite…: full screen, curved panel on top. */
export function AuthScreen(props: Props) {
  return (
    <SoftLook value>
      <Page {...props} />
    </SoftLook>
  );
}

function Page({ ref, title, subtitle, children, bottom, footer, onBack, compact = false }: Props) {
  const styles = useStyles();
  const colors = useColors();
  const { t } = useTranslation();
  const reduced = useReducedMotion();
  const insets = useSafeAreaInsets();
  const topIsTaken = use(TopIsTaken);
  const { width, height } = useWindowDimensions();
  const top = topIsTaken ? 0 : insets.top;

  const [textBottom, setTextBottom] = useState(0);
  const shape = panelShape(height, top, textBottom, compact);

  const [covered] = useState(() => !reduced && startsCovered());
  const front = useSharedValue(covered ? 1 : 0);
  const back = useSharedValue(covered ? 1 : 0);
  const words = useSharedValue(covered ? 0 : 1);
  const scroll = useSharedValue(0);

  // The parts of the form come in one after the other. What shows up later (an error) does not wait.
  const base = covered ? 480 : 60;
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(true), base + 500);
    return () => clearTimeout(timer);
  }, [base]);

  useEffect(() => {
    if (!covered) return;
    const rise = { duration: RISE_MS, easing: Easing.bezier(0.3, 0.7, 0.1, 1) };
    front.set(withDelay(160, withTiming(0, rise)));
    back.set(withDelay(160 + LAG_MS, withTiming(0, rise)));
    words.set(withDelay(420, withTiming(1, { duration: 420, easing: EASE_OUT })));
  }, [covered, front, back, words]);

  useImperativeHandle(ref, () => ({
    leave: async (next) => {
      Keyboard.dismiss();
      if (reduced) return void (await next());
      const drop = { duration: DROP_MS, easing: Easing.bezier(0.5, 0, 0.2, 1) };
      back.set(withTiming(1, drop));
      front.set(withDelay(LAG_MS, withTiming(1, drop)));
      words.set(withTiming(0, { duration: 260 }));
      await new Promise((done) => setTimeout(done, DROP_MS + LAG_MS));
      try {
        await next();
      } catch (error) {
        front.set(withTiming(0, { duration: DROP_MS }));
        back.set(withTiming(0, { duration: DROP_MS }));
        words.set(withTiming(1));
        throw error;
      }
    },
  }));

  const page = useRef<ViewInstance>(null);
  const visible = useRef<ViewInstance>(null);
  const scroller = useRef<Animated.ScrollView>(null);
  const keyboard = useKeyboardRoom(page);
  useShowTypedBox(keyboard, visible, (distance) => scroller.current?.scrollTo({ y: scroll.get() + distance }));

  const onScroll = useAnimatedScrollHandler((e) => scroll.set(e.contentOffset.y));
  const head = useAnimatedStyle(() => ({ transform: [{ translateY: -scroll.get() }] }));
  const brand = useAnimatedStyle(() => ({ opacity: words.get(), transform: [{ translateX: (words.get() - 1) * 24 }] }));

  const goBack = onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/')));
  const delay = (index: number) => (settled ? 0 : base + Math.min(index, 9) * 55);
  const parts = Children.toArray(children);

  return (
    <View ref={page} style={[styles.page, { paddingBottom: keyboard }]}>
      <View ref={visible} style={styles.visible}>
        <Animated.ScrollView
          ref={scroller}
          onScroll={onScroll}
          scrollEventThrottle={16}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[
            styles.content,
            { paddingTop: shape.lowest + Spacing.lg, paddingBottom: (footer || keyboard ? 0 : insets.bottom) + Spacing.md },
          ]}>
          <Appear delay={delay(0)}>
            <AppText variant="title" accessibilityRole="header">
              {title}
            </AppText>
          </Appear>
          {parts.map((part, i) => (
            <Appear key={(part as { key?: string }).key ?? i} delay={delay(i + 1)}>
              {part}
            </Appear>
          ))}
          {bottom ? (
            <Appear delay={delay(parts.length + 1)} style={styles.bottom}>
              {bottom}
            </Appear>
          ) : null}
        </Animated.ScrollView>
      </View>

      {footer ? <View style={[styles.footer, { paddingBottom: (keyboard ? 0 : insets.bottom) + Spacing.md }]}>{footer}</View> : null}

      <Panel cover={back} scroll={scroll} shape={shape} width={width} height={height} color={colors.panelEdge} lower={9} />
      <Panel cover={front} scroll={scroll} shape={shape} width={width} height={height} color={colors.panel} />

      <Animated.View style={[styles.head, { paddingTop: top + Spacing.xs }, head]} pointerEvents="box-none">
        <View onLayout={(e) => setTextBottom(Math.ceil(e.nativeEvent.layout.y + e.nativeEvent.layout.height))} pointerEvents="box-none">
          <Pressable onPress={goBack} accessibilityRole="button" accessibilityLabel={t('common.back')} style={styles.back}>
            <Icon name="back" size={24} />
          </Pressable>
          <Animated.View style={[styles.brand, brand]} pointerEvents="none">
            <AppText variant="display">{t('app.name')}</AppText>
            <AppText variant="small">{subtitle}</AppText>
          </Animated.View>
        </View>
      </Animated.View>
      {/* Text that scrolls up does not run through the clock. */}
      <View style={[styles.clock, { height: top }]} pointerEvents="none" />
    </View>
  );
}

type PanelProps = {
  /** 0 = at the top of the page, 1 = over the whole page. */
  cover: SharedValue<number>;
  scroll: SharedValue<number>;
  shape: ReturnType<typeof panelShape>;
  width: number;
  height: number;
  color: string;
  /** How far it looks out below the other one. */
  lower?: number;
};

/** A plain block with a curved lower edge. Only moves up and down, so it stays smooth on cheap phones. */
function Panel({ cover, scroll, shape, width, height, color, lower = 0 }: PanelProps) {
  const { left, right, control, lowest } = shape;
  const motion = useAnimatedStyle(() => {
    const s = scroll.get();
    return { transform: [{ translateY: cover.get() * (height + s) - s + lower }] };
  });
  const curve = lowest - right + 1;
  return (
    <Animated.View pointerEvents="none" style={[styles.panel, { top: -height, width }, motion]}>
      <View style={{ height: height + right + 1, backgroundColor: color }} />
      <Svg width={width} height={curve} style={styles.curve}>
        <Path d={`M0 0 V${left - right} Q${width / 2} ${control - right} ${width} 0 Z`} fill={color} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  panel: {
    position: 'absolute',
    left: 0,
  },
  // Overlaps the block by 1 dp, so no thin line shows between them.
  curve: {
    marginTop: -1,
  },
});

const useStyles = makeStyles((colors) => ({
  page: {
    flex: 1,
    backgroundColor: colors.background,
    overflow: 'hidden',
  },
  visible: {
    flex: 1,
  },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.xl,
    gap: Spacing.md,
  },
  bottom: {
    marginTop: 'auto',
  },
  footer: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.xl,
    paddingTop: Spacing.sm,
    gap: Spacing.sm,
  },
  head: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
  },
  clock: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    backgroundColor: colors.panel,
  },
  back: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    marginLeft: Spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brand: {
    paddingLeft: Spacing.xl,
    // The panel gets lower to the right.
    maxWidth: '72%',
  },
}));
