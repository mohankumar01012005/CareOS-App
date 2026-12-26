import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { ChatQuote } from '@/api/chat.api';
import { AppText } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing } from '@/constants/theme';
import { messageLabel } from '@/features/chat/file-label';
import { makeStyles } from '@/hooks/use-theme';
import { useSessionStore } from '@/store/session-store';

/** A small box with who wrote a message and how it starts: in an answer, above the text box and in the menu. */
export function Quote({ message, onPress, onLongPress }: { message: ChatQuote; onPress?: () => void; onLongPress?: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const myId = useSessionStore((s) => s.user?.id);
  const name = message.sender.id === myId ? t('chat.me') : message.sender.name;
  const text = messageLabel(t, message);
  const body = (
    <>
      <AppText variant="labelSm" color="primary" numberOfLines={1}>
        {name}
      </AppText>
      <AppText variant="small" color="textSecondary" numberOfLines={2}>
        {text}
      </AppText>
    </>
  );
  if (!onPress) return <View style={styles.box}>{body}</View>;
  return (
    <Pressable quiet onPress={onPress} onLongPress={onLongPress} accessibilityRole="button" accessibilityLabel={`${name}: ${text}`} style={styles.box}>
      {body}
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  box: {
    marginVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.sm,
    borderLeftWidth: 4,
    borderLeftColor: colors.primary,
    backgroundColor: colors.surfaceMuted,
  },
}));
