import { createContext, use } from 'react';
import { View, type ViewProps } from 'react-native';
import { useSafeAreaInsets, type Edge } from 'react-native-safe-area-context';

/** True while the "No internet" bar is above the page: it already fills the space of the status bar. */
export const TopIsTaken = createContext(false);

const ALL: Edge[] = ['top', 'left', 'right', 'bottom'];

/**
 * Keeps a page clear of the status bar and the phone's own buttons. The library's SafeAreaView measures
 * after the page is drawn, so every new page jumped down a little; this one is right from the first frame.
 */
export function SafeArea({ edges = ALL, style, ...rest }: ViewProps & { edges?: Edge[] }) {
  const insets = useSafeAreaInsets();
  const topIsTaken = use(TopIsTaken);
  const space = (edge: Edge) => (edges.includes(edge) ? insets[edge] : 0);
  return (
    <View
      {...rest}
      style={[
        style,
        { paddingTop: topIsTaken ? 0 : space('top'), paddingBottom: space('bottom'), paddingLeft: space('left'), paddingRight: space('right') },
      ]}
    />
  );
}
