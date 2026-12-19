import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MaxContentWidth, Spacing } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';

import { AppTopBar } from './AppTopBar';

/**
 * Page inside a bottom tab (kit shell): top bar with patient switcher, then a scrolling column
 * with pull-to-refresh. `overlay` is drawn above the content (e.g. the UNDO toast).
 */
export function TabScreen({
  children,
  refreshing,
  onRefresh,
  overlay,
  gap = Spacing.lg,
}: {
  children: ReactNode;
  refreshing: boolean;
  onRefresh: () => void;
  overlay?: ReactNode;
  gap?: number;
}) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <AppTopBar />
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />
        }>
        <View style={[styles.content, { gap }]}>{children}</View>
      </ScrollView>
      {overlay}
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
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
}));
