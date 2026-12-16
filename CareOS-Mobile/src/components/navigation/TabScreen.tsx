import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, MaxContentWidth, Spacing } from '@/constants/theme';

import { AppTopBar } from './AppTopBar';

/**
 * Page inside a bottom tab (kit shell): top bar with patient switcher, then a scrolling column
 * with pull-to-refresh. `overlay` is drawn above the content (e.g. the UNDO toast).
 */
export function TabScreen({
  children,
  onBell,
  refreshing,
  onRefresh,
  overlay,
  gap = Spacing.lg,
}: {
  children: ReactNode;
  onBell: () => void;
  refreshing: boolean;
  onRefresh: () => void;
  overlay?: ReactNode;
  gap?: number;
}) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <AppTopBar onBell={onBell} />
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[Colors.primary]} tintColor={Colors.primary} />
        }>
        <View style={[styles.content, { gap }]}>{children}</View>
      </ScrollView>
      {overlay}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    flexGrow: 1,
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    // Room so the last card is not hidden behind the UNDO toast.
    paddingBottom: 96,
  },
});
