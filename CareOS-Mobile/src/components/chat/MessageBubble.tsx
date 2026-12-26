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

/** Clock: still on this phone. One tick: sent. Two: on their phone. Two in orange-yellow: seen. */
const TICKS = {
  SENT: { icon: 'tick', color: 'onPrimarySoft', label: 'chat.sent' },
  DELIVERED: { icon: 'doneAll', color: 'onPrimarySoft', label: 'chat.delivered' },
  SEEN: { icon: 'doneAll', color: 'warning', label: 'chat.seen' },
} as const satisfies Record<string, { icon: IconName; color: string; label: string }>;

/** One message: mine on the right in teal, others on the left. */
export const MessageBubble = memo(function MessageBubble({ message, circleId, chatWith }: { message: Bubble; circleId: string; chatWith: string }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { mine, state, name, file } = message;
  const sent = useUploadProgress((all) => all[message.id]);
  const color = mine ? 'onPrimarySoft' : 'textSecondary';
  const time = formatTimeOfDay(message.at) ?? '';
  const tick = TICKS[message.status ?? 'SENT'];
  const status = !mine ? null : state === 'failed' ? t('chat.failed') : state ? t('chat.waiting') : t(tick.label);

  return (
    <View>
      {message.firstOfDay ? (
        <AppText variant="small" color="textSecondary" align="center" style={styles.day}>
          {dayLabel(t, new Date(message.at))}
        </AppText>
      ) : null}
      <View
        // A file has its own button, which must stay reachable.
        accessible={!file}
        accessibilityLabel={file ? undefined : [mine ? t('chat.me') : name, message.text, time, status].filter(Boolean).join(', ')}
        style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
        {name ? (
          <AppText variant="labelSm" color="primary">
            {name}
          </AppText>
        ) : null}
        {file ? (
          <ChatFile circleId={circleId} chatWith={chatWith} id={message.id} file={file} />
        ) : (
          <AppText color={mine ? 'onPrimarySoft' : 'text'}>{message.text}</AppText>
        )}
        <View style={styles.foot} accessible={!!file} accessibilityLabel={file ? [time, status].filter(Boolean).join(', ') : undefined}>
          <AppText variant="small" color={color}>
            {sent === undefined ? time : `${Math.round(sent * 100)}%`}
          </AppText>
          {mine && state !== 'failed' ? <Icon name={state ? 'time' : tick.icon} size={18} color={state ? color : tick.color} /> : null}
        </View>
      </View>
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
