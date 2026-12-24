import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal, Pressable as PlainPressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MaxContentWidth, Radius, Spacing, TouchTarget } from '@/constants/theme';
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
};

/**
 * Simple slide-up panel for quick actions (e.g. "Mark medicine given"). The dark background fades while
 * the panel slides; closing keeps the last content until it is gone.
 */
export function BottomSheet({ visible, title, onClose, children }: BottomSheetProps) {
  const styles = useStyles();
  const { t } = useTranslation();
  const window = useWindowDimensions();
  // Opens once Android really shows the window, so the first part of the slide is not lost.
  const { mounted, progress, start } = usePresence(visible, true);
  const height = useSharedValue(window.height);
  const backdrop = useAnimatedStyle(() => ({ opacity: progress.get() }));
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: (1 - progress.get()) * height.get() }] }));

  if (!mounted) return null;
  return (
    <Modal visible transparent animationType="none" onShow={start} onRequestClose={onClose}>
      <View style={styles.flex} pointerEvents={visible ? 'auto' : 'none'}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.backdrop, backdrop]} />
        <PlainPressable style={styles.flex} onPress={onClose} accessibilityLabel={t('common.close')} />
        <Animated.View style={[styles.sheet, slide]} onLayout={(e) => height.set(e.nativeEvent.layout.height)}>
          <Frozen frozen={!visible}>
            <SafeAreaView edges={['bottom']} style={styles.inner}>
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
              <ScrollView style={styles.scroll} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" bounces={false}>
                {children}
              </ScrollView>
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
  scroll: {
    flexGrow: 0,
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
