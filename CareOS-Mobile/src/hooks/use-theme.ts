import { createContext, use } from 'react';
import { StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

import { DarkColors, LightColors, type Palette } from '@/constants/theme';

type NamedStyles<T> = { [K in keyof T]: ViewStyle | TextStyle | ImageStyle };

export const useIsDark = () => useColorScheme() === 'dark';

/** True inside the log in pages: round buttons, and fields without an edge. */
export const SoftLook = createContext(false);
export const useSoftLook = () => use(SoftLook);

/** The colours of the current theme (light or dark). Follows the phone, or the choice in More. */
export const useColors = (): Palette => (useIsDark() ? DarkColors : LightColors);

/**
 * `StyleSheet.create` for styles with colours. Outside the component:
 *   const useStyles = makeStyles((colors) => ({ box: { backgroundColor: colors.surface } }));
 * and inside it `const styles = useStyles();`. Each theme's styles are made once and then reused.
 */
export function makeStyles<T extends NamedStyles<T>>(create: (colors: Palette) => T & NamedStyles<T>): () => T {
  const made = new Map<Palette, T>();
  return function useStyles() {
    const colors = useColors();
    const ready = made.get(colors);
    if (ready) return ready;
    const styles = StyleSheet.create(create(colors) as never) as T;
    made.set(colors, styles);
    return styles;
  };
}
