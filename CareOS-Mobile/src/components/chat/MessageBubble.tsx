import { router } from 'expo-router';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { Pressable } from '@/components/ui/Pressable';
import { Radius, Spacing, TouchTarget } from '@/constants/theme';
import type { Bubble } from '@/features/chat/bubbles';
import { makeStyles } from '@/hooks/use-theme';
import { dayLabel } from '@/utils/date-labels';
import { formatTimeOfDay } from '@/utils/time';

/** One message: mine on the right in teal, others on the left. */
export const MessageBubble = memo(function MessageBubble({ message }: { message: Bubble }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const { mine, state, name } = message;
  const color = mine ? 'onPrimarySoft' : 'textSecondary';
  const time = formatTimeOfDay(message.at) ?? '';
  const status = state === 'failed' ? t('chat.failed') : state ? t('chat.waiting') : null;

  return (
    <View>
      {message.firstOfDay ? (
        <AppText variant="small" color="textSecondary" align="center" style={styles.day}>
          {dayLabel(t, new Date(message.at))}
        </AppText>
      ) : null}
      <View
        accessible
        accessibilityLabel={[mine ? t('chat.me') : name, message.text, time, status].filter(Boolean).join(', ')}
        style={[styles.bubble, mine ? styles.mine : styles.theirs]}>
        {name ? (
          <AppText variant="labelSm" color="primary">
            {name}
          </AppText>
        ) : null}
        <AppText color={mine ? 'onPrimarySoft' : 'text'}>{message.text}</AppText>
        <View style={styles.foot}>
          <AppText variant="small" color={color}>
            {time}
          </AppText>
          {mine && state !== 'failed' ? <Icon name={state ? 'time' : 'check'} size={14} color={color} /> : null}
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
