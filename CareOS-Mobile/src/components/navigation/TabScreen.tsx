import { useRef, type ReactNode } from 'react';
import { ScrollView, View, type ViewInstance } from 'react-native';

import { PullRefresh } from '@/components/ui/PullRefresh';
import { SafeArea } from '@/components/ui/SafeArea';
import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useKeyboardRoom } from '@/hooks/use-keyboard-room';
import { makeStyles, useColors } from '@/hooks/use-theme';

import { AppTopBar } from './AppTopBar';
import { useTabBarSpace } from './TabBar';

/** Room so the last card is not hidden behind the UNDO toast. */
const TOAST_ROOM = 80;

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
  const bar = useTabBarSpace();
  const page = useRef<ViewInstance>(null);
  const keyboard = useKeyboardRoom(page);
  return (
    <SafeArea ref={page} style={styles.safe} edges={['top', 'left', 'right']} keyboard={keyboard}>
      <AppTopBar />
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <PullRefresh refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} tintColor={colors.primary} />
        }>
        <View style={[styles.content, { gap, paddingBottom: bar + TOAST_ROOM }]}>{children}</View>
      </ScrollView>
      {overlay}
    </SafeArea>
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
  },
}));
