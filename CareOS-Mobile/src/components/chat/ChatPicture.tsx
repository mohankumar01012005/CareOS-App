import { View } from 'react-native';

import { Avatar } from '@/components/home/TodayCards';
import { Icon } from '@/components/ui';
import { makeStyles } from '@/hooks/use-theme';

/** The photo of the person, or the group sign for the chat with everyone. */
export function ChatPicture({ name, photo, everyone, size }: { name: string; photo?: string | null; everyone: boolean; size: number }) {
  const styles = useStyles();
  if (!everyone) return <Avatar name={name} photo={photo} size={size} />;
  return (
    <View style={[styles.group, { width: size, height: size, borderRadius: size / 2 }]}>
      <Icon name="group" size={Math.round(size * 0.54)} color="onPrimary" />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  group: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary },
}));
