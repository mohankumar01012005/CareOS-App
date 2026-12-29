import { useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable as PlainPressable, ScrollView, StyleSheet, useWindowDimensions, View, type ScrollViewInstance, type ViewInstance } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MaxContentWidth, Radius, Spacing, TouchTarget } from '@/constants/theme';
import { useKeyboardRoom, useShowTypedBox } from '@/hooks/use-keyboard-room';
import { usePresence } from '@/hooks/use-presence';
import { makeStyles } from '@/hooks/use-theme';

import { AppText } from './AppText';
import { Frozen } from './Frozen';
import { Icon } from './Icon';
import { Pressable } from './Pressable';

type BottomSheetProps = {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Stays in sight below the scrolling part, also above the keyboard: the main button of a form. */
  footer?: ReactNode;
};

/**
 * Simple slide-up panel for quick actions (e.g. "Mark medicine given"). The dark background fades while
 * the panel slides; closing keeps the last content until it is gone. Moves up with the keyboard.
 */
export function BottomSheet({ visible, title, onClose, children, footer }: BottomSheetProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const window = useWindowDimensions();
  // Opens once Android really shows the window, so the first part of the slide is not lost.
  const { mounted, progress, start } = usePresence(visible, true);
  const height = useSharedValue(window.height);
  const area = useRef<ViewInstance>(null);
  const shown = useRef<ViewInstance>(null);
  const scroller = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);
  const keyboard = useKeyboardRoom(area, visible);
  useShowTypedBox(keyboard, shown, (distance) => scroller.current?.scrollTo({ y: offset.current + distance }));
  const backdrop = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.get()) * height.get() }] }));

  if (!mounted) return null;
  return (
    <Modal visible transparent animationType="none" onShow={start} onRequestClose={onClose}>
      <View ref={area} style={[styles.flex, { paddingBottom: keyboard }]} pointerEvents={visible ? 'auto' : 'none'}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdrop]} />
        <PlainPressable style={styles.flex} onPress={onClose} accessibilityLabel={t('common.close')} />
        <Animated.View style={[styles.sheet, slide]} onLayout={(e) => height.set(e.nativeEvent.layout.height)}>
          <Frozen frozen={!visible}>
            <SafeAreaView edges={keyboard ? [] : ['bottom']} style={styles.inner}>
              <View style={styles.header}>
                <AppText variant="heading" style={styles.flex}>
                  {title}
                </AppText>
                <Pressable
                  onPress={onClose}
                  accessibilityRole="button"
                  accessibilityLabel={t('common.close')}
                  style={styles.closeButton}>
                  <Icon name="close" size={26} />
                </Pressable>
              </View>
              <View ref={shown} style={styles.shown}>
                <ScrollView
                  ref={scroller}
                  onScroll={(e) => {
                    offset.current = e.nativeEvent.contentOffset.y;
                  }}
                  scrollEventThrottle={16}
                  style={styles.scroll}
                  contentContainerStyle={styles.body}
                  keyboardShouldPersistTaps="handled"
                  bounces={false}>
                  {children}
                </ScrollView>
              </View>
              {footer ? <View style={styles.footer}>{footer}</View> : null}
            </SafeAreaView>
          </Frozen>
        </Animated.View>
      </View>
    </Modal>
  );
}

const useStyles = makeStyles((colors) => ({
  backdrop: {
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  flex: {
    flex: 1,
  },
  sheet: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    backgroundColor: colors.surface,
    borderTopLeftRadius: Radius.lg,
    borderTopRightRadius: Radius.lg,
    maxHeight: '90%',
  },
  inner: {
    flexShrink: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
  shown: {
    flexShrink: 1,
  },
  scroll: {
    flexGrow: 0,
  },
  footer: {
    gap: Spacing.sm,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  closeButton: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: {
    gap: Spacing.md,
    paddingBottom: Spacing.lg,
  },
}));
