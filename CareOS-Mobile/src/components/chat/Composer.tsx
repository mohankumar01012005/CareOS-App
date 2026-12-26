import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';

import { Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { MaxContentWidth, MaxFontScale, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import type { LocalChatFile } from '@/features/chat/files';
import { makeStyles, useColors } from '@/hooks/use-theme';

import { FileSheets, type FileSheetsRef } from './FileSheets';

/** The server takes at most this many letters. */
const MAX_LETTERS = 2000;

/** Text box that grows with the message; + for photos, videos and documents; the microphone becomes "send" when there is text. */
export function Composer({ to, onSend, onSendFile }: { to: string; onSend: (text: string) => void; onSendFile: (file: LocalChatFile) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const ready = !!text.trim();
  const files = useRef<FileSheetsRef>(null);

  const send = () => {
    if (!ready) return files.current?.speak();
    setText('');
    onSend(text.trim());
  };

  return (
    <View style={styles.bar}>
      <Pressable
        onPress={() => files.current?.attach()}
        accessibilityRole="button"
        accessibilityLabel={t('chat.files.attach')}
        style={[styles.send, styles.off]}>
        <Icon name="add" size={28} color="primary" />
      </Pressable>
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
        accessibilityRole="button"
        accessibilityLabel={t(ready ? 'chat.send' : 'notes.files.speak')}
        style={styles.send}>
        <Icon name={ready ? 'send' : 'mic'} size={24} color="onPrimary" />
      </Pressable>
      <FileSheets ref={files} to={to} onSend={onSendFile} />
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
