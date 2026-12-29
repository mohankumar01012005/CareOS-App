import { useImperativeHandle, useRef, type ReactNode, type Ref } from 'react';
import { ScrollView, View, type RefreshControlProps, type ScrollViewInstance, type ViewInstance } from 'react-native';
import { type Edge } from 'react-native-safe-area-context';

import { MaxContentWidth, Spacing } from '@/constants/theme';
import { useKeyboardRoom, useShowTypedBox } from '@/hooks/use-keyboard-room';
import { makeStyles } from '@/hooks/use-theme';

import { SafeArea } from './SafeArea';

type ScreenProps = {
  children: ReactNode;
  /** Fixed at the top, outside the scrolling area (e.g. `<TopBar>`). */
  header?: ReactNode;
  /**
   * Pinned to the bottom, within thumb reach — use for the screen's one main action. Stays above the
   * keyboard, so forms put their Save button here and not at the end of the page.
   */
  footer?: ReactNode;
  scroll?: boolean;
  /** To scroll from outside, e.g. to the top after saving. */
  scrollRef?: Ref<ScrollViewInstance>;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  /** Inside the bottom tab bar the tabs already handle the bottom safe area. */
  edges?: Edge[];
  /** Space between sections. Defaults to 16. */
  gap?: number;
};

/**
 * Standard page wrapper: safe areas, cream background, 16dp margins, max width on tablets/web. While the
 * keyboard is open the page ends above it: everything can be scrolled to and the footer stays in sight.
 */
export function Screen({
  children,
  header,
  footer,
  scroll = true,
  scrollRef,
  refreshControl,
  edges = ['top', 'left', 'right', 'bottom'],
  gap = Spacing.lg,
}: ScreenProps) {
  const styles = useStyles();
  const page = useRef<ViewInstance>(null);
  const visible = useRef<ViewInstance>(null);
  const scroller = useRef<ScrollViewInstance>(null);
  const offset = useRef(0);
  useImperativeHandle(scrollRef, () => scroller.current as ScrollViewInstance);
  const keyboard = useKeyboardRoom(page);
  useShowTypedBox(keyboard, visible, (distance) => scroller.current?.scrollTo({ y: offset.current + distance }));
  const content = <View style={[styles.content, { gap }]}>{children}</View>;

  return (
    <SafeArea ref={page} style={styles.safe} edges={edges} keyboard={keyboard}>
      {header}
      {scroll ? (
        <View ref={visible} style={styles.flex}>
          <ScrollView
            ref={scroller}
            onScroll={(e) => {
              offset.current = e.nativeEvent.contentOffset.y;
            }}
            scrollEventThrottle={16}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
            refreshControl={refreshControl}>
            {content}
          </ScrollView>
        </View>
      ) : (
        <View style={styles.flex}>{content}</View>
      )}
      {footer ? <View style={[styles.footer, keyboard > 0 && styles.footerTyping]}>{footer}</View> : null}
    </SafeArea>
  );
}

const useStyles = makeStyles((colors) => ({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
  },
  content: {
    flexGrow: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    padding: Spacing.lg,
  },
  footer: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.lg,
    gap: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  // Little room above the keyboard on small phones: the form gets it.
  footerTyping: {
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.sm,
  },
}));
