import { router } from 'expo-router';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Icon, type IconName } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import type { Bubble } from '@/features/chat/bubbles';
import { useUploadProgress } from '@/features/chat/send-file';
import { makeStyles } from '@/hooks/use-theme';
import { dayLabel } from '@/utils/date-labels';
import { formatTimeOfDay } from '@/utils/time';

import { ChatFile } from './ChatFile';
import { Quote } from './Quote';
import { ReactionChip } from './Reactions';
import { SharedCard } from './SharedCard';
import { SwipeToReply } from './SwipeToReply';

/** Clock: still on this phone. One tick: sent. Two: on their phone. Two in orange-yellow: seen. */
const TICKS = {
  SENT: { icon: 'tick', color: 'onPrimarySoft', label: 'chat.sent' },
  DELIVERED: { icon: 'doneAll', color: 'onPrimarySoft', label: 'chat.delivered' },
  SEEN: { icon: 'doneAll', color: 'warning', label: 'chat.seen' },
} as const satisfies Record<string, { icon: IconName; color: string; label: string }>;

type Props = {
  message: Bubble;
  circleId: string;
  chatWith: string;
  /** Somebody just jumped here from an answer, a pin or a star. */
  lit: boolean;
  canReply: boolean;
  onHold: (message: Bubble) => void;
  onReply: (message: Bubble) => void;
  onReactions: (message: Bubble) => void;
  onOpenQuote: (id: string) => void;
};

/** One message: mine on the right in teal, others on the left. Holding it opens the menu. */
export const MessageBubble = memo(function MessageBubble({ message, circleId, chatWith, lit, canReply, onHold, onReply, onReactions, onOpenQuote }: Props) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { mine, state, name, file, shared, deleted, replyTo, fileFrom } = message;
  // Nothing can be done yet with a message that is still on this phone.
  const hold = state ? undefined : () => onHold(message);
  const reactions = deleted ? [] : (message.reactions ?? []);
  const marks = [message.forwarded && t('chat.forwarded'), message.pinned && t('chat.pinned'), message.starred && t('chat.starred')];
  const sent = useUploadProgress((all) => all[message.id]);
  const color = mine ? 'onPrimarySoft' : 'textSecondary';
  const time = formatTimeOfDay(message.at) ?? '';
  const tick = TICKS[message.status ?? 'SENT'];
  const status = !mine || deleted ? null : state === 'failed' ? t('chat.failed') : state ? t('chat.waiting') : t(tick.label);

  return (
    <View>
      {message.firstOfDay ? (
        <AppText variant="small" color="textSecondary" align="center" style={styles.day}>
          {dayLabel(t, new Date(message.at))}
        </AppText>
      ) : null}
      <SwipeToReply id={message.id} enabled={canReply && !state && !deleted} onReply={() => onReply(message)}>
        <Pressable
          quiet
          onLongPress={hold}
          // A file, a shared card and an answered message have their own button, which must stay reachable.
          accessible={!file && !shared && !replyTo}
          accessibilityLabel={[mine ? t('chat.me') : name, deleted ? t('chat.deleted') : message.text, time, status, ...marks].filter(Boolean).join(', ')}
          accessibilityHint={hold && t('chat.hold')}
          style={[styles.bubble, mine ? styles.mine : styles.theirs, lit && styles.lit]}>
          {name ? (
            <AppText variant="labelSm" color="primary">
              {name}
            </AppText>
          ) : null}
          {message.forwarded ? (
            <View style={styles.forwarded}>
              <Icon name="forwardMessage" size={16} color={color} />
              <AppText variant="small" color={color}>
                {t('chat.forwarded')}
              </AppText>
            </View>
          ) : null}
          {replyTo ? <Quote message={replyTo} onPress={() => onOpenQuote(replyTo.id)} onLongPress={hold} /> : null}
          {deleted ? (
            <View style={styles.forwarded}>
              <Icon name="blocked" size={18} color={color} />
              <AppText color={color}>{t('chat.deleted')}</AppText>
            </View>
          ) : file ? (
            <ChatFile circleId={circleId} chatWith={fileFrom?.chatWith ?? chatWith} id={fileFrom?.id ?? message.id} file={file} onLongPress={hold} />
          ) : shared ? (
            <SharedCard shared={shared} onLongPress={hold} />
          ) : (
            <AppText color={mine ? 'onPrimarySoft' : 'text'}>{message.text}</AppText>
          )}
          <View style={styles.foot} accessible={!!(file || shared)} accessibilityLabel={file || shared ? [time, status].filter(Boolean).join(', ') : undefined}>
            {message.pinned ? <Icon name="pin" size={16} color={color} /> : null}
            {message.starred ? <Icon name="star" size={16} color="warning" /> : null}
            <AppText variant="small" color={color}>
              {sent === undefined ? time : `${Math.round(sent * 100)}%`}
            </AppText>
            {mine && !deleted && state !== 'failed' ? <Icon name={state ? 'time' : tick.icon} size={18} color={state ? color : tick.color} /> : null}
          </View>
        </Pressable>
        {reactions.length ? (
          <View style={mine ? styles.right : styles.left}>
            <ReactionChip reactions={reactions} onPress={() => onReactions(message)} />
          </View>
        ) : null}
      </SwipeToReply>
      {state === 'failed' ? (
        <Pressable onPress={() => router.push('/waiting')} accessibilityRole="button" style={styles.failed}>
          <Icon name="error" size={18} color="danger" />
          <AppText variant="small" color="danger">
            {t('chat.failed')}
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
});

const useStyles = makeStyles((colors) => ({
  day: {
    paddingVertical: Spacing.md,
  },
  bubble: {
    maxWidth: '84%',
    minWidth: 88,
    marginBottom: Spacing.sm,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: Radius.lg,
    borderWidth: 1,
  },
  mine: {
    alignSelf: 'flex-end',
    borderBottomRightRadius: 4,
    backgroundColor: colors.primarySoft,
    borderColor: colors.primaryBorder,
  },
  theirs: {
    alignSelf: 'flex-start',
    borderBottomLeftRadius: 4,
    backgroundColor: colors.surface,
    borderColor: colors.border,
  },
  right: { alignSelf: 'flex-end' },
  left: { alignSelf: 'flex-start' },
  lit: {
    borderColor: colors.warning,
    backgroundColor: colors.warningSoft,
  },
  forwarded: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xs,
  },
  foot: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: Spacing.xs,
  },
  failed: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: Spacing.xs,
    minHeight: TouchTarget.min,
  },
}));
