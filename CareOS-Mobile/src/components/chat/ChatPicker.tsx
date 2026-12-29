import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { ChatSummary } from '@/api/chat.api';
import { AppText, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, TouchTarget } from '@/constants/theme';
import { makeStyles } from '@/hooks/use-theme';

import { ChatPicture } from './ChatPicture';

/** Tick one or more chats: everyone, or single people. */
export function ChatPicker({ chats, to, onChange }: { chats: ChatSummary[]; to: string[]; onChange: (to: string[]) => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  return (
    <View>
      {chats.map((c) => {
        const checked = to.includes(c.with);
        const name = c.name ?? t('chat.everyone');
        return (
          <Pressable
            key={c.with}
            onPress={() => onChange(checked ? to.filter((x) => x !== c.with) : [...to, c.with])}
            accessibilityRole="checkbox"
            accessibilityState={{ checked }}
            accessibilityLabel={name}
            style={styles.row}>
            <ChatPicture name={name} photo={c.profilePhoto} everyone={c.name === null} size={40} />
            <AppText variant="label" style={styles.flex}>
              {name}
            </AppText>
            <Icon name={checked ? 'check' : 'unchecked'} size={28} color={checked ? 'primary' : 'textSecondary'} />
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: { flex: 1 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    minHeight: TouchTarget.min + 6,
    paddingVertical: Spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
}));
