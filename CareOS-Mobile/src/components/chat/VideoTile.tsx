import { Image, type ImageSource } from 'expo-image';
import { useTranslation } from 'react-i18next';
import { View, type StyleProp, type ViewStyle } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing } from '@/constants/theme';
import { fileSize } from '@/features/chat/files';
import { clock } from '@/features/notes/file-labels';
import { makeStyles } from '@/hooks/use-theme';

type Props = { picture?: ImageSource | null; size: number; durationSeconds?: number | null; onPress: () => void; onLongPress?: () => void; /** In a grid: no size, smaller button. */ small?: boolean; style?: StyleProp<ViewStyle> };

/** A video that is not playing: a picture from it, a big play button, how long and how big it is. */
export function VideoTile({ picture, size, durationSeconds, onPress, onLongPress, small = false, style }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const details = [durationSeconds ? clock(durationSeconds) : null, fileSize(size)].filter(Boolean).join(' • ');
  return (
    <Pressable
      quiet
      onPress={onPress}
      onLongPress={onLongPress}
      accessibilityRole="button"
      accessibilityLabel={[t('chat.files.video'), details, t('chat.files.open')].join(', ')}
      style={[styles.tile, style]}>
      {picture ? <Image source={picture} style={styles.picture} contentFit="cover" /> : null}
      <View style={[styles.play, small && styles.playSmall]}>
        <Icon name="play" size={small ? 22 : 34} color="onPrimary" />
      </View>
      {small ? null : (
        <View style={styles.details}>
          <Icon name="video" size={16} color="text" />
          <AppText variant="small">{details}</AppText>
        </View>
      )}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  tile: { width: 220, height: 220, borderRadius: Radius.md, backgroundColor: colors.surfaceMuted, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  picture: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  play: { width: 60, height: 60, borderRadius: Radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary, borderWidth: 2, borderColor: colors.surface },
  playSmall: { width: 40, height: 40 },
  details: {
    position: 'absolute',
    left: Spacing.sm,
    bottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    borderRadius: Radius.pill,
    backgroundColor: colors.surface,
  },
}));
