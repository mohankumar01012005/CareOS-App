import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, cardSurface } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

export type PadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '/' | '.' | 'back';

/**
 * Big phone-style number pad (kit screen 8) — no keyboard pops up, every key is 52dp tall.
 * `special` is the bottom-left key: "/" (next box, for BP) or "." (decimals).
 */
export function NumberPad({ onKey, special }: { onKey: (key: PadKey) => void; special: '/' | '.' | null }) {
  const styles = useStyles();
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
            pressScale={0.93}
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

const useStyles = makeStyles((colors) => ({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  key: {
    ...cardSurface(colors),
    flexBasis: '31%',
    flexGrow: 1,
    minHeight: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    borderWidth: 0,
    backgroundColor: 'transparent',
  },
  muted: {
    backgroundColor: colors.surfaceMuted,
  },
  pressed: {
    backgroundColor: colors.primarySoft,
  },
  digit: {
    fontVariant: ['tabular-nums'],
  },
}));
