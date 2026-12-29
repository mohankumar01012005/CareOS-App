import { useCallback, useRef, useState, type Ref } from 'react';
import { useTranslation } from 'react-i18next';
import { Keyboard, TextInput, View, type TextInputInstance } from 'react-native';

import type { ChatQuote, SharedItem } from '@/api/chat.api';
import { Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { MaxContentWidth, MaxFontScale, Radius, Spacing, TouchTarget, Typography } from '@/constants/theme';
import type { LocalChatFile } from '@/features/chat/files';
import type { PickKind } from '@/features/chat/shared';
import { makeStyles, useColors } from '@/hooks/use-theme';

import { AttachPanel } from './AttachPanel';
import { FileSheets, type FileSheetsRef } from './FileSheets';
import { Quote } from './Quote';
import { SharePicker } from './SharePicker';

/** The server takes at most this many letters. */
const MAX_LETTERS = 2000;

/** Text box that grows with the message; + opens the panel for files, medicines, tasks, notes and visits; the microphone becomes "send" when there is text. */
export function Composer({
  ref,
  circleId,
  to,
  replyTo,
  onCancelReply,
  onSend,
  onSendFile,
  onShare,
}: {
  ref?: Ref<TextInputInstance>;
  circleId: string;
  to: string;
  /** The message that is being answered. */
  replyTo?: ChatQuote | null;
  onCancelReply: () => void;
  onSend: (text: string) => void;
  onSendFile: (file: LocalChatFile) => void;
  onShare: (item: SharedItem) => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const ready = !!text.trim();
  const files = useRef<FileSheetsRef>(null);
  const [attaching, setAttaching] = useState(false);
  const [sharing, setSharing] = useState<PickKind | null>(null);
  const closePanel = useCallback(() => setAttaching(false), []);
  const openPanel = () => {
    Keyboard.dismiss();
    setAttaching(true);
  };

  const send = () => {
    if (!ready) {
      closePanel();
      return files.current?.speak();
    }
    setText('');
    onSend(text.trim());
  };

  return (
    <View style={styles.area}>
      {replyTo ? (
        <View style={styles.reply}>
          <View style={styles.flex}>
            <Quote message={replyTo} />
          </View>
          <Pressable onPress={onCancelReply} accessibilityRole="button" accessibilityLabel={t('chat.actions.replyCancel')} style={styles.close}>
            <Icon name="close" size={24} color="textSecondary" />
          </Pressable>
        </View>
      ) : null}
      <View style={styles.bar}>
        <Pressable
          onPress={attaching ? closePanel : openPanel}
          accessibilityRole="button"
          accessibilityLabel={t(attaching ? 'common.close' : 'chat.files.attach')}
          accessibilityState={{ expanded: attaching }}
          style={[styles.send, styles.off]}>
          <Icon name={attaching ? 'close' : 'add'} size={28} color="primary" />
        </Pressable>
        <TextInput
          ref={ref}
          value={text}
          onChangeText={setText}
          onFocus={closePanel}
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
      </View>
      {attaching ? (
        <AttachPanel
          onClose={closePanel}
          onChoose={(from) => {
            closePanel();
            if (from === 'MEDICINE' || from === 'TASK' || from === 'NOTE' || from === 'VISIT') setSharing(from);
            else files.current?.choose(from);
          }}
        />
      ) : null}
      <FileSheets ref={files} to={to} onSend={onSendFile} onBack={openPanel} />
      <SharePicker kind={sharing} circleId={circleId} to={to} onSend={onShare} onClose={() => setSharing(null)} />
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  flex: {
    flex: 1,
  },
  reply: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  close: {
    width: TouchTarget.min,
    height: TouchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
  },
  area: {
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
