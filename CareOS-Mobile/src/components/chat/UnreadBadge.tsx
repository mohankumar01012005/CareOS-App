import { View } from 'react-native';

import { AppText } from '@/components/ui';
import { Radius } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

/** Small red number. The button or row around it says the number to screen readers. */
export function UnreadBadge({ count, max = 9 }: { count: number; max?: number }) {
  const styles = useStyles();
  if (!count) return null;
  return (
    <View style={styles.badge}>
      <AppText variant="small" color="onPrimary" maxFontSizeMultiplier={1} style={styles.text}>
        {count > max ? `${max}+` : count}
      </AppText>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  badge: {
    minWidth: 22,
    height: 22,
    paddingHorizontal: 4,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.danger,
  },
  text: {
    fontSize: 12,
    lineHeight: 16,
    fontFamily: 'NotoSans_700Bold',
  },
}));
