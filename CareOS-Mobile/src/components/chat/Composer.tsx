import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';

import { Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { MaxContentWidth, MaxFontScale, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import { makeStyles, useColors } from '@/hooks/use-theme';

/** The server takes at most this many letters. */
const MAX_LETTERS = 2000;

/** Text box that grows with the message, and a big send button. */
export function Composer({ onSend }: { onSend: (text: string) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const ready = !!text.trim();

  const send = () => {
    if (!ready) return;
    setText('');
    onSend(text.trim());
  };

  return (
    <View style={styles.bar}>
      <TextInput
        value={text}
        onChangeText={setText}
        multiline
        maxLength={MAX_LETTERS}
        placeholder={t('chat.placeholder')}
        accessibilityLabel={t('chat.placeholder')}
        placeholderTextColor={colors.textSecondary}
        maxFontSizeMultiplier={MaxFontScale}
        style={styles.input}
      />
      <Pressable
        onPress={send}
        disabled={!ready}
        accessibilityRole="button"
        accessibilityLabel={t('chat.send')}
        accessibilityState={{ disabled: !ready }}
        style={[styles.send, !ready && styles.off]}>
        <Icon name="send" size={24} color={ready ? 'onPrimary' : 'textSecondary'} />
      </Pressable>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.background,
  },
  input: {
    ...Typography.body,
    flex: 1,
    minHeight: TouchTarget.min + 4,
    maxHeight: 140,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: Radius.lg,
    backgroundColor: colors.surface,
    color: colors.text,
  },
  send: {
    width: TouchTarget.min + 4,
    height: TouchTarget.min + 4,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
  },
  off: {
    backgroundColor: colors.surfaceMuted,
  },
}));
