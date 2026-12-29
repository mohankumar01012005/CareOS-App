import { Spacing, TouchTarget, type ColorName } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

import { AppText } from './AppText';
import { Icon, type IconName } from './Icon';
import { Pressable } from './Pressable';

/** One thing to do in a menu, big and in words. */
export function ActionRow({ icon, label, color = 'primary', onPress }: { icon: IconName; label: string; color?: ColorName; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Icon name={icon} size={26} color={color} />
      <AppText variant="label" color={color === 'danger' ? 'danger' : 'text'} style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    minHeight: TouchTarget.min + 6,
    paddingVertical: Spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  pressed: { backgroundColor: colors.surfaceMuted },
  label: { flex: 1 },
}));
