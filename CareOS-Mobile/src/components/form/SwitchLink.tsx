import { StyleSheet } from 'react-native';

import { AppText } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, TouchTarget } from '@/constants/theme';

/** "New here? Create account" — plain text with a bold teal action, 48dp tall. */
export function SwitchLink({ prefix, action, onPress }: { prefix: string; action: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="link" accessibilityLabel={`${prefix} ${action}`} style={styles.switch}>
      <AppText align="center">
        {prefix}{' '}
        <AppText variant="bodyStrong" color="primary">
          {action}
        </AppText>
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  switch: {
    minHeight: TouchTarget.min,
    justifyContent: 'center',
    paddingTop: Spacing.sm,
  },
});
