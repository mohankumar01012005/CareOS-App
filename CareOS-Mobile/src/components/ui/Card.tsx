import { Pressable, View, type ViewProps } from 'react-native';

import { Spacing, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

type CardProps = ViewProps & {
  onPress?: () => void;
  accessibilityLabel?: string;
};

/** White rounded container. Becomes tappable when `onPress` is given. */
export function Card({ onPress, style, children, accessibilityLabel, ...rest }: CardProps) {
  const styles = useStyles();
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        style={({ pressed }) => [styles.card, pressed && styles.pressed, style]}>
        {children}
      </Pressable>
    );
  }
  return (
    <View style={[styles.card, style]} {...rest}>
      {children}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  card: {
    ...cardSurface(colors),
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  pressed: {
    backgroundColor: colors.surfaceMuted,
  },
}));
