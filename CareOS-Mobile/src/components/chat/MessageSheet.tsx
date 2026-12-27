import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import type { ChatSummary, MessageReader } from '@/api/chat.api';
import { getErrorMessageKey } from '@/api/errors';
import { AppText, BottomSheet, Button, ErrorState, Icon, LoadingState, type IconName } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Spacing, TouchTarget, type ColorName } from '@/constants/theme';
import { toQuote, type Bubble } from '@/features/chat/bubbles';
import { useMessageInfo, type MessageChange } from '@/features/chat/use-chat';
import { makeStyles } from '@/hooks/use-theme';
import { useSessionStore } from '@/store/session-store';
import { dayTime } from '@/utils/date-labels';

import { ChatPicture } from './ChatPicture';
import { Quote } from './Quote';
import { ReactionList, ReactionPicker } from './Reactions';

export type SheetStep = 'reactions' | 'menu' | 'delete' | 'forward' | 'info';
export type OpenMessage = { message: Bubble; step: SheetStep };

type Props = {
  open: OpenMessage | null;
  circleId: string;
  chatWith: string;
  /** Where a message can be forwarded to. */
  chats: ChatSummary[];
  canReply: boolean;
  onStep: (step: SheetStep) => void;
  onReply: (message: Bubble) => void;
  onForward: (message: Bubble, to: string[]) => void;
  onChange: (message: Bubble, change: MessageChange) => void;
  onClose: () => void;
};

const TITLES = { reactions: 'chat.reactions.title', menu: 'chat.actions.title', delete: 'chat.actions.deleteTitle', forward: 'chat.actions.forwardTitle', info: 'chat.info.title' } as const;

/** Holding a message opens this: what can be done with it, big and in words. */
export function MessageSheet({ open, circleId, chatWith, chats, canReply, onStep, onReply, onForward, onChange, onClose }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const message = open?.message;

  const myId = useSessionStore((s) => s.user?.id);
  let body = null;
  if (message && open.step === 'reactions') {
    body = <ReactionList reactions={message.reactions ?? []} onRemove={() => onChange(message, { reaction: null })} />;
  } else if (message && open.step === 'menu') {
    body = message.deleted ? null : (
      <>
        <ReactionPicker mine={message.reactions?.find((r) => r.id === myId)?.emoji} onPick={(reaction) => onChange(message, { reaction })} />
        {canReply ? <Row icon="reply" label={t('chat.actions.reply')} onPress={() => onReply(message)} /> : null}
        <Row icon="forwardMessage" label={t('chat.actions.forward')} onPress={() => onStep('forward')} />
        <Row icon="star" label={t(message.starred ? 'chat.actions.unstar' : 'chat.actions.star')} onPress={() => onChange(message, { starred: !message.starred })} />
        <Row icon="pin" label={t(message.pinned ? 'chat.actions.unpin' : 'chat.actions.pin')} onPress={() => onChange(message, { pinned: !message.pinned })} />
        <Row icon="info" label={t('chat.actions.info')} onPress={() => onStep('info')} />
      </>
    );
    body = (
      <View>
        {body}
        <Row icon="delete" color="danger" label={t('chat.actions.delete')} onPress={() => onStep('delete')} />
      </View>
    );
  } else if (message && open.step === 'delete') {
    body = (
      <>
        {message.mine && !message.deleted ? (
          <View style={styles.choice}>
            <Button title={t('chat.actions.deleteAll')} icon="delete" variant="danger" onPress={() => onChange(message, { deleteFor: 'everyone' })} />
            <AppText variant="small" color="textSecondary">
              {t('chat.actions.deleteAllHint')}
            </AppText>
          </View>
        ) : null}
        <View style={styles.choice}>
          <Button title={t('chat.actions.deleteMe')} icon="delete" variant="dangerSoft" onPress={() => onChange(message, { deleteFor: 'me' })} />
          <AppText variant="small" color="textSecondary">
            {t('chat.actions.deleteMeHint')}
          </AppText>
        </View>
        <Button title={t('common.cancel')} variant="secondary" onPress={onClose} />
      </>
    );
  } else if (message && open.step === 'forward') {
    body = <Forward chats={chats} onSend={(to) => onForward(message, to)} />;
  } else if (message) {
    body = <Info circleId={circleId} chatWith={chatWith} message={message} />;
  }

  return (
    <BottomSheet visible={!!open} title={t(TITLES[open?.step ?? 'menu'])} onClose={onClose}>
      {message ? <Quote message={toQuote(message)} /> : null}
      {body}
    </BottomSheet>
  );
}

function Row({ icon, label, color = 'primary', onPress }: { icon: IconName; label: string; color?: ColorName; onPress: () => void }) {
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Icon name={icon} size={26} color={color} />
      <AppText variant="label" color={color === 'danger' ? 'danger' : 'text'} style={styles.flex}>
        {label}
      </AppText>
    </Pressable>
  );
}

function Forward({ chats, onSend }: { chats: ChatSummary[]; onSend: (to: string[]) => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [to, setTo] = useState<string[]>([]);
  return (
    <>
      <View>
        {chats.map((c) => {
          const checked = to.includes(c.with);
          const name = c.name ?? t('chat.everyone');
          return (
            <Pressable
              key={c.with}
              onPress={() => setTo(checked ? to.filter((x) => x !== c.with) : [...to, c.with])}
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
      <Button title={t('chat.actions.forwardSend', { n: to.length })} icon="send" disabled={!to.length} onPress={() => onSend(to)} />
    </>
  );
}

const ORDER = { SEEN: 0, DELIVERED: 1, SENT: 2 };

function Info({ circleId, chatWith, message }: { circleId: string; chatWith: string; message: Bubble }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const info = useMessageInfo(circleId, chatWith, message.id);
  if (!info.data) {
    return info.isError ? (
      <ErrorState message={t(getErrorMessageKey(info.error))} onRetry={() => info.refetch()} retrying={info.isFetching} />
    ) : (
      <LoadingState />
    );
  }
  const people = [...info.data.people].sort((a, b) => ORDER[a.status] - ORDER[b.status]);
  return (
    <View>
      <Time icon="tick" label={t('chat.info.sent')} at={info.data.sentAt} />
      {people.map((p) => (
        <Reader key={p.id} person={p} name={message.mine ? p.name : t('chat.me')} />
      ))}
      {people.length ? null : <View style={styles.pad} />}
    </View>
  );
}

/** "Seen: Today, 10:05 AM"; without the time when the server did not keep it yet. */
function Time({ icon, label, at, color = 'textSecondary' }: { icon: IconName; label: string; at?: string | null; color?: ColorName }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const text = at ? `${label}: ${dayTime(t, at)}` : label;
  return (
    <View style={styles.time} accessible accessibilityLabel={text}>
      <Icon name={icon} size={20} color={color} />
      <AppText style={styles.flex}>{text}</AppText>
    </View>
  );
}

function Reader({ person, name }: { person: MessageReader; name: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { status, seenAt, deliveredAt } = person;
  return (
    <View style={styles.reader}>
      <ChatPicture name={person.name} photo={person.profilePhoto} everyone={false} size={40} />
      <View style={styles.flex}>
        <AppText variant="label">{name}</AppText>
        {status === 'SEEN' ? <Time icon="doneAll" color="warning" label={t('chat.info.seen')} at={seenAt} /> : null}
        {status === 'SENT' ? <Time icon="time" label={t('chat.info.not')} /> : <Time icon="doneAll" label={t('chat.info.delivered')} at={deliveredAt} />}
      </View>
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
  pressed: { backgroundColor: colors.surfaceMuted },
  choice: { gap: Spacing.xs },
  reader: { flexDirection: 'row', gap: Spacing.md, paddingVertical: Spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  time: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingVertical: Spacing.xs },
  pad: { height: Spacing.sm },
}));
