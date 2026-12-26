import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { ChatMessage } from '@/api/chat.api';
import { AppText, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, TouchTarget } from '@/constants/theme';
import { messageLabel } from '@/features/chat/file-label';
import { makeStyles } from '@/hooks/use-theme';

/** Pinned messages above the chat. A tap goes to the message, the next tap to the next one. */
export function PinnedBar({ messages, onOpen }: { messages: ChatMessage[]; onOpen: (id: string) => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [turn, setTurn] = useState(0);
  if (!messages.length) return null;
  const index = turn % messages.length;
  const message = messages[index];
  const text = messageLabel(t, message);
  return (
    <Pressable
      onPress={() => {
        onOpen(message.id);
        setTurn(index + 1);
      }}
      accessibilityRole="button"
      accessibilityLabel={`${t('chat.pinned')}: ${text}`}
      style={styles.bar}>
      <Icon name="pin" size={22} color="primary" />
      <View style={styles.flex}>
        <AppText variant="labelSm" color="primary" numberOfLines={1}>
          {t('chat.pinned')}
          {messages.length > 1 ? ` ${index + 1}/${messages.length}` : ''}
        </AppText>
        <AppText variant="small" numberOfLines={1}>
          {text}
        </AppText>
      </View>
    </Pressable>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: TouchTarget.min,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    backgroundColor: colors.surface,
  },
}));
