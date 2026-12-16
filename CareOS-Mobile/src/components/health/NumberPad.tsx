import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Colors, Radius, Spacing } from '@/constants/theme';

export type PadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '/' | '.' | 'back';

/**
 * Big phone-style number pad (kit screen 8) — no keyboard pops up, every key is 52dp tall.
 * `special` is the bottom-left key: "/" (next box, for BP) or "." (decimals).
 */
export function NumberPad({ onKey, special }: { onKey: (key: PadKey) => void; special: '/' | '.' | null }) {
  const { t } = useTranslation();
  const keys: (PadKey | null)[] = ['1', '2', '3', '4', '5', '6', '7', '8', '9', special, '0', 'back'];
  return (
    <View style={styles.grid}>
      {keys.map((k, i) =>
        k === null ? (
          <View key={`empty-${i}`} style={[styles.key, styles.empty]} />
        ) : (
          <Pressable
            key={k}
            onPress={() => onKey(k)}
            accessibilityRole="button"
            accessibilityLabel={k === 'back' ? t('health.pad.backspace') : k === '/' ? t('health.pad.next') : k}
            style={({ pressed }) => [styles.key, (k === 'back' || k === '/' || k === '.') && styles.muted, pressed && styles.pressed]}>
            {k === 'back' ? (
              <Icon name="backspace" size={24} color="text" />
            ) : (
              <AppText variant="heading" style={styles.digit}>
                {k}
              </AppText>
            )}
          </Pressable>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  key: {
    flexBasis: '31%',
    flexGrow: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.md,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  empty: {
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  muted: {
    backgroundColor: Colors.surfaceMuted,
  },
  pressed: {
    backgroundColor: Colors.primarySoft,
  },
  digit: {
    fontVariant: ['tabular-nums'],
  },
});
